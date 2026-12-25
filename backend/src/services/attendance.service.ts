import { randomBytes } from "crypto";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { AttendanceCode, AttendanceRecord } from "../types/attendance.types";
import { canEdit, getProject } from "./project.service";
import * as attendanceRepo from "../repositories/attendance.repository";

// A shift can end after midnight: the code of the day it started still works for checking out.
const LONGEST_SHIFT_HOURS = 16;

// The date on the server's clock, YYYY-MM-DD.
function today(): string {
    const now = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

// ----- For the engineer and the company admin -----

async function getManagedProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    if (!canEdit(user, project)) throw new AppError("You do not have permission to manage the attendance of this project", 403);
}

/** Who came on a day, and today's QR code if there is one. */
export async function getDay(user: TokenPayload, projectId: string, day = today()) {
    await getManagedProject(user, projectId);
    const [code, records] = await Promise.all([
        attendanceRepo.findDayCode(projectId, today()),
        attendanceRepo.findDayRecords(projectId, day),
    ]);
    return { today: today(), day, code, records };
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
    return attendanceRepo.findWorkerRecords(projectId, user.userId);
}

function isAtWork(record: AttendanceRecord | null): boolean {
    return !!record && !record.check_out && Date.now() - record.check_in.getTime() < LONGEST_SHIFT_HOURS * 3_600_000;
}

async function readCode(user: TokenPayload, code: string): Promise<{ found: AttendanceCode; record: AttendanceRecord | null }> {
    const found = await attendanceRepo.findCode(code);
    // A code of another company looks the same as one that doesn't exist.
    if (!found || found.company_id !== user.companyId) {
        throw new AppError("This QR code is not valid. Scan the code of today again.", 404);
    }
    const record = await attendanceRepo.findRecord(found.project_id, user.userId, found.day);
    if (found.day !== today() && !isAtWork(record)) {
        throw new AppError("This QR code is from another day. Scan the code of today.", 410);
    }
    return { found, record };
}

const answer = (found: AttendanceCode, record: AttendanceRecord | null) => ({
    projectId: found.project_id, projectName: found.project_name, record,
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
