import { randomBytes } from "crypto";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { AttendanceCode, AttendanceRecord, AttendanceRow, WorkHours } from "../types/attendance.types";
import { canEdit, getProject } from "./project.service";
import { ByHandInput } from "../validators/attendance.validator";
import { isOnProject } from "../repositories/projectEmployee.repository";
import * as attendanceRepo from "../repositories/attendance.repository";

// A shift can end after midnight: the code of the day it started still works for checking out.
const LONGEST_SHIFT_HOURS = 16;

// The date on the server's clock, YYYY-MM-DD.
function dateOf(now: Date): string {
    const two = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

const today = () => dateOf(new Date());

// "08:30" → 510
function minutesOf(time: string): number {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

/** Adds how late the worker came and how early they left. */
function withDelays(row: AttendanceRow): AttendanceRecord {
    const clock = (time: Date) => time.getHours() * 60 + time.getMinutes();
    const onTheDay = (time: Date | null): time is Date => !!time && dateOf(time) === row.day;   // a shift can end after midnight
    return {
        ...row,
        late_minutes: row.work_start && onTheDay(row.check_in) ? Math.max(0, clock(row.check_in) - minutesOf(row.work_start)) : 0,
        early_minutes: row.work_end && onTheDay(row.check_out) ? Math.max(0, minutesOf(row.work_end) - clock(row.check_out)) : 0,
    };
}

// ----- For the engineer and the company admin -----

async function getManagedProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    if (!canEdit(user, project)) throw new AppError("You do not have permission to manage the attendance of this project", 403);
}

/** Everyone who can come, who came on a day, and today's QR code if there is one. */
export async function getDay(user: TokenPayload, projectId: string, day = today()) {
    await getManagedProject(user, projectId);
    const [code, hours, workers, rows] = await Promise.all([
        attendanceRepo.findDayCode(projectId, today()),
        attendanceRepo.findWorkHours(projectId),
        attendanceRepo.findWorkers(projectId),
        attendanceRepo.findDayRecords(projectId, day),
    ]);
    return { today: today(), day, code, ...hours, workers, records: rows.map(withDelays) };
}

export async function setWorkHours(user: TokenPayload, projectId: string, hours: WorkHours) {
    await getManagedProject(user, projectId);
    await attendanceRepo.saveWorkHours(projectId, today(), hours);
}

/** When the QR code was forgotten, or a time is wrong: the engineer writes the times. */
export async function saveByHand(user: TokenPayload, projectId: string, { day, workerIds, checkIn, checkOut }: ByHandInput) {
    await getManagedProject(user, projectId);
    const at = (time: string) => new Date(`${day}T${time}:00`);   // on the server's clock
    if (at(checkOut ?? checkIn) > new Date()) throw new AppError("This time is still in the future", 400);
    const saved = await attendanceRepo.saveByHand(projectId, day, [...new Set(workerIds)], at(checkIn), checkOut ? at(checkOut) : null);
    if (saved === 0) throw new AppError("Employees not found", 404);
}

/** Makes today's QR code. An older code of today stops working. */
export async function createCode(user: TokenPayload, projectId: string) {
    await getManagedProject(user, projectId);
    const code = randomBytes(16).toString("base64url");
    await attendanceRepo.saveDayCode(projectId, today(), code, user.userId);
    return code;
}

/** For a scan that was not made by the worker themselves. */
export async function deleteRecord(user: TokenPayload, projectId: string, recordId: string) {
    await getManagedProject(user, projectId);
    if (!(await attendanceRepo.deleteRecord(projectId, recordId))) throw new AppError("Attendance record not found", 404);
}

// ----- For the workers -----

export async function listMyRecords(user: TokenPayload, projectId: string) {
    await getProject(user, projectId);
    return (await attendanceRepo.findWorkerRecords(projectId, user.userId)).map(withDelays);
}

function isAtWork(record: AttendanceRow | null): boolean {
    return !!record && !record.check_out && Date.now() - record.check_in.getTime() < LONGEST_SHIFT_HOURS * 3_600_000;
}

async function readCode(user: TokenPayload, code: string): Promise<{ found: AttendanceCode; record: AttendanceRow | null }> {
    const found = await attendanceRepo.findCode(code);
    // A code of another company looks the same as one that doesn't exist.
    if (!found || found.company_id !== user.companyId) {
        throw new AppError("This QR code is not valid. Scan the code of today again.", 404);
    }
    const record = await attendanceRepo.findRecord(found.project_id, user.userId, found.day);
    if (found.day !== today() && !isAtWork(record)) {
        throw new AppError("This QR code is from another day. Scan the code of today.", 410);
    }
    // Someone taken off the project can still check out of the work they started.
    if (!isAtWork(record) && !(await isOnProject(found.project_id, user.userId))) {
        throw new AppError(`You are not on the project ${found.project_name}. Ask your company admin to add you.`, 403);
    }
    return { found, record };
}

const answer = (found: AttendanceCode, record: AttendanceRow | null) => ({
    projectId: found.project_id, projectName: found.project_name, record: record && withDelays(record),
});

/** What the worker sees after scanning: which project, and if they already checked in. */
export async function openCode(user: TokenPayload, code: string) {
    const { found, record } = await readCode(user, code);
    return answer(found, record);
}

export async function scan(user: TokenPayload, code: string, action: "in" | "out") {
    const { found, record } = await readCode(user, code);
    if (action === "in") {
        await attendanceRepo.checkIn(found.project_id, user.userId, found.day);
    } else {
        if (!record) throw new AppError("Check in first", 400);
        await attendanceRepo.checkOut(found.project_id, user.userId, found.day);
    }
    return answer(found, await attendanceRepo.findRecord(found.project_id, user.userId, found.day));
}
