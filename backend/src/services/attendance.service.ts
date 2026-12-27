import { randomBytes } from "crypto";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { periodsOf } from "../utils/periods";
import { Project } from "../types/project.types";
import { clockIn, dateIn, dayAfter, isNight, momentIn, shiftDay } from "../utils/time";
import { AttendanceCode, AttendanceRecord, AttendanceRow, WorkHours } from "../types/attendance.types";
import { canEdit, getProject } from "./project.service";
import { AttendanceQuery, ByHandInput } from "../validators/attendance.validator";
import { isOnProject } from "../repositories/projectEmployee.repository";
import * as attendanceRepo from "../repositories/attendance.repository";

// A shift can end after midnight: the code of the day it started still works for checking out.
export const LONGEST_SHIFT_HOURS = 16;

const minutesBetween = (from: Date, to: Date) => Math.max(0, Math.floor(to.getTime() / 60_000) - Math.floor(from.getTime() / 60_000));

/** Puts the periods of each person and day together, and adds how late they came and how early they left. */
function toDays(rows: AttendanceRow[]): AttendanceRecord[] {
    const days = new Map<string, AttendanceRow[]>();
    for (const row of rows) {
        const key = `${row.day} ${row.user_id ?? row.worker_name}`;
        days.set(key, [...(days.get(key) ?? []), row]);
    }
    return [...days.values()].map((periods) => {
        const first = periods[0];
        const last = periods[periods.length - 1];
        const { day, time_zone, work_start, work_end } = first;
        // Work hours like 20:00 to 04:00 end on the next day.
        const endDay = isNight({ workStart: work_start, workEnd: work_end }) ? dayAfter(day) : day;
        return {
            ...first,
            check_out: last.check_out,
            by_hand: periods.some((period) => period.by_hand),
            periods: periods.map(({ check_in, check_out, by_hand }) => ({ check_in, check_out, by_hand })),
            minutes: periods.reduce((sum, { check_in, check_out }) => sum + (check_out ? Math.floor((check_out.getTime() - check_in.getTime()) / 60_000) : 0), 0),
            at_work: !last.check_out && Date.now() - last.check_in.getTime() < LONGEST_SHIFT_HOURS * 3_600_000,
            late_minutes: work_start ? minutesBetween(momentIn(time_zone, day, work_start), first.check_in) : 0,
            early_minutes: work_end && last.check_out ? minutesBetween(last.check_out, momentIn(time_zone, endDay, work_end)) : 0,
        };
    });
}

// ----- For the engineer and the company admin -----

async function getManagedProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    if (!canEdit(user, project)) throw new AppError("You do not have permission to manage the attendance of this project", 403);
    return project;
}

/** The day of the shift that is going on: after midnight it can still be the one of yesterday. */
const getToday = async (project: Project) => shiftDay(project.time_zone, await attendanceRepo.findWorkHours(project.id));

/** One page of a day: who came and who did not, the numbers of the whole day, and today's QR code if there is one. */
export async function getDay(user: TokenPayload, projectId: string, { day: wantedDay, search, show, page, size }: AttendanceQuery) {
    const project = await getManagedProject(user, projectId);
    const hours = await attendanceRepo.findWorkHours(projectId);
    const today = shiftDay(project.time_zone, hours);
    const day = wantedDay ?? today;
    const filter = { projectId, day, timeZone: project.time_zone, search, show };
    const [code, people, { matching: total, choosable, ...counts }, lastScan] = await Promise.all([
        attendanceRepo.findDayCode(projectId, today),
        attendanceRepo.findDayPeople(filter, { page, size }),
        attendanceRepo.countDayPeople(filter),
        attendanceRepo.findLastScan(projectId, today),
    ]);
    const days = toDays(await attendanceRepo.findDaysOf(people.flatMap(({ id }) => id ?? [])));
    const dayOf = (person: { user_id: string | null; name: string }) => days.find((record) => (person.user_id ? record.user_id === person.user_id : !record.user_id && record.worker_name === person.name));
    return {
        today, timeZone: project.time_zone, day, code, ...hours, counts, total, choosable,
        rows: people.map(({ id, user_id, name }) => ({ userId: user_id, name, record: (id && dayOf({ user_id, name })) || null })),
        lastScan: newestScan(toDays(lastScan ? await attendanceRepo.findDaysOf([lastScan]) : [])[0]),
    };
}

/** "Khalil checked in at 08:05", in big letters at the entrance. */
function newestScan(record: AttendanceRecord | undefined) {
    if (!record) return null;
    const scans = record.periods.filter((period) => !period.by_hand).flatMap(({ check_in, check_out }) => [{ action: "in", time: check_in }, ...(check_out ? [{ action: "out", time: check_out }] : [])]);
    const last = scans.reduce((newest, scan) => (scan.time > newest.time ? scan : newest));
    return {
        ...last, name: record.worker_name, time_zone: record.time_zone,
        // Late counts for the first time they came, early for the last time they left.
        late_minutes: last.action === "in" && last.time === record.check_in ? record.late_minutes : 0,
        early_minutes: last.action === "out" ? record.early_minutes : 0,
    };
}

/** For "select everyone": all who match, not only the page. */
export async function getDayIds(user: TokenPayload, projectId: string, { day, search, show }: AttendanceQuery) {
    const project = await getManagedProject(user, projectId);
    return attendanceRepo.findDayPeopleIds({ projectId, day: day ?? await getToday(project), timeZone: project.time_zone, search, show });
}

/** For the AI: everyone who can come, and who came on a day. */
export async function getWholeDay(user: TokenPayload, projectId: string, wantedDay?: string) {
    const project = await getManagedProject(user, projectId);
    const hours = await attendanceRepo.findWorkHours(projectId);
    const today = shiftDay(project.time_zone, hours);
    const day = wantedDay ?? today;
    const [code, workers, rows] = await Promise.all([
        attendanceRepo.findDayCode(projectId, today),
        attendanceRepo.findWorkers(projectId),
        attendanceRepo.findDayRecords(projectId, day),
    ]);
    return { today, timeZone: project.time_zone, day, code, ...hours, workers, records: toDays(rows) };
}

export async function setWorkHours(user: TokenPayload, projectId: string, hours: WorkHours) {
    const project = await getManagedProject(user, projectId);
    await attendanceRepo.saveWorkHours(projectId, await getToday(project), hours);
}

/** When the QR code was forgotten, or a time is wrong: the engineer writes the times. */
export async function saveByHand(user: TokenPayload, projectId: string, { day, workerIds, periods: written }: ByHandInput) {
    const project = await getManagedProject(user, projectId);
    const periods = periodsOf(project.time_zone, day, written, await attendanceRepo.findWorkHours(projectId), LONGEST_SHIFT_HOURS);
    const last = periods[periods.length - 1];
    if ((last.checkOut ?? last.checkIn) > new Date()) throw new AppError("This time is still in the future", 400);
    const saved = await attendanceRepo.saveByHand(projectId, day, [...new Set(workerIds)], periods, LONGEST_SHIFT_HOURS);
    if (typeof saved !== "number") {
        const { worker_name, project_name, time_zone, check_in, check_out } = saved;
        throw new AppError(
            check_out
                ? `${worker_name} already worked at ${project_name} at this time (${clockIn(time_zone, check_in)} to ${clockIn(time_zone, check_out)}). Nothing was saved.`
                : `${worker_name} checked in at ${project_name} at ${clockIn(time_zone, check_in)} and never checked out. Write the check-out there first. Nothing was saved.`, 409);
    }
    if (saved === 0) throw new AppError("Employees not found", 404);
}

/** Makes today's QR code. An older code of today stops working. */
export async function createCode(user: TokenPayload, projectId: string) {
    const project = await getManagedProject(user, projectId);
    const code = randomBytes(16).toString("base64url");
    await attendanceRepo.saveDayCode(projectId, await getToday(project), code, user.userId);
    return code;
}

/** How many are at work now: asked before a project is archived. */
export async function countAtWork(user: TokenPayload, projectId: string) {
    await getManagedProject(user, projectId);
    return attendanceRepo.countAtWork(projectId, LONGEST_SHIFT_HOURS);
}

/** For a scan that was not made by the worker themselves. Deletes the whole day of that person. */
export async function deleteRecord(user: TokenPayload, projectId: string, recordId: string) {
    await getManagedProject(user, projectId);
    if (!(await attendanceRepo.deleteDay(projectId, recordId))) throw new AppError("Attendance record not found", 404);
}

// ----- For the workers -----

export async function listMyRecords(user: TokenPayload, projectId: string, page: { page: number; size: number }) {
    await getProject(user, projectId);
    const { rows, total } = await attendanceRepo.findWorkerRecords(projectId, user.userId, page);
    return { records: toDays(rows), total };
}

/** day: the day this scan is for. It is yesterday for someone who leaves after a night shift. */
async function readCode(user: TokenPayload, code: string) {
    const found = await attendanceRepo.findCode(code);
    const openDay = found && found.company_id === user.companyId ? await attendanceRepo.findOpenDay(found.project_id, user.userId, LONGEST_SHIFT_HOURS) : null;
    // A code of another company looks the same as one that doesn't exist. On an archived project one can only leave.
    if (!found || found.company_id !== user.companyId || (found.archived && !openDay)) {
        throw new AppError("This QR code is not valid. Scan the code of today again.", 404);
    }
    const today = shiftDay(found.time_zone, found);
    // After midnight there can be two: the code of the shift, and one that was made for the new day.
    const isToday = found.day === today || found.day === dateIn(found.time_zone);
    if (!isToday && found.day !== openDay) throw new AppError("This QR code is from another day. Scan the code of today.", 410);
    // Someone taken off the project can still check out of the work they started.
    if (!openDay && !(await isOnProject(found.project_id, user.userId))) {
        throw new AppError(`You are not on the project ${found.project_name}. Ask your company admin to add you.`, 403);
    }
    return { found, day: openDay ?? today };
}

const answer = async (user: TokenPayload, found: AttendanceCode, day: string) => ({
    projectId: found.project_id, projectName: found.project_name,
    record: toDays(await attendanceRepo.findDayOfWorker(found.project_id, user.userId, day))[0] ?? null,
});

/** What the worker sees after scanning: which project, and if they are at work. */
export async function openCode(user: TokenPayload, code: string) {
    const { found, day } = await readCode(user, code);
    return answer(user, found, day);
}

export async function scan(user: TokenPayload, code: string, action: "in" | "out") {
    const { found, day } = await readCode(user, code);
    if (action === "in") {
        const elsewhere = await attendanceRepo.checkIn(found.project_id, user.userId, day, LONGEST_SHIFT_HOURS);
        if (elsewhere) throw new AppError(`You are still checked in at ${elsewhere}. Check out there first. If you forgot, ask the engineer to write the time.`, 409);
    } else {
        await attendanceRepo.checkOut(found.project_id, user.userId, day);
    }
    const saved = await answer(user, found, day);
    if (!saved.record) throw new AppError("Check in first", 400);
    return saved;
}
