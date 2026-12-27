import type pg from "pg";
import { pool, withTransaction } from "../config/db";
import { limitOf } from "../utils/page";
import { contains, found } from "../utils/search";
import { Period } from "../utils/periods";
import { AttendanceCode, AttendanceRow, WorkHours } from "../types/attendance.types";

const RECORD = `id, user_id, worker_name, day::text AS day, check_in, check_out,
    to_char(work_start, 'HH24:MI') AS work_start, to_char(work_end, 'HH24:MI') AS work_end, by_hand,
    (SELECT p.time_zone FROM projects p WHERE p.id = attendance.project_id) AS time_zone`;

// ----- QR codes -----

export async function findDayCode(projectId: string, day: string): Promise<string | null> {
    const { rows } = await pool.query<{ code: string }>(
        `SELECT code FROM attendance_codes WHERE project_id = $1 AND day = $2`,
        [projectId, day]
    );
    return rows[0]?.code ?? null;
}

// One code per project and day: a new one replaces it.
export async function saveDayCode(projectId: string, day: string, code: string, userId: string) {
    await pool.query(
        `INSERT INTO attendance_codes (project_id, day, code, created_by)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (project_id, day) DO UPDATE
        SET code = EXCLUDED.code, created_by = EXCLUDED.created_by, created_at = NOW()`,
        [projectId, day, code, userId]
    );
}

export async function findCode(code: string): Promise<AttendanceCode | null> {
    const { rows } = await pool.query<AttendanceCode>(
        `SELECT c.project_id, p.name AS project_name, p.company_id, p.time_zone, c.day::text AS day, (p.archived_at IS NOT NULL) AS archived,
            to_char(p.work_start, 'HH24:MI') AS "workStart", to_char(p.work_end, 'HH24:MI') AS "workEnd"
        FROM attendance_codes c
        JOIN projects p ON p.id = c.project_id
        WHERE c.code = $1`,
        [code]
    );
    return rows[0] ?? null;
}

// ----- Work hours -----

export async function findWorkHours(projectId: string): Promise<WorkHours> {
    const { rows } = await pool.query<WorkHours>(
        `SELECT to_char(work_start, 'HH24:MI') AS "workStart", to_char(work_end, 'HH24:MI') AS "workEnd"
        FROM projects WHERE id = $1`,
        [projectId]
    );
    return rows[0];
}

// Also used for the people who already came on this day.
export async function saveWorkHours(projectId: string, day: string, hours: WorkHours) {
    await withTransaction(async (client) => {
        const params = [projectId, hours.workStart, hours.workEnd];
        await client.query(`UPDATE projects SET work_start = $2, work_end = $3 WHERE id = $1`, params);
        await client.query(`UPDATE attendance SET work_start = $2, work_end = $3 WHERE project_id = $1 AND day = $4`, [...params, day]);
    });
}

// ----- One page of a day -----

// $1 project, $2 day, $3 time zone, $4 search. Everyone who came, and the employees of the project who did not.
const PEOPLE_OF_DAY = `
    WITH people AS (
        SELECT came.id, came.user_id, came.name, came.check_in,
            COALESCE(date_trunc('minute', came.check_in AT TIME ZONE $3) > $2::date + came.work_start, FALSE) AS late
        FROM (
            -- the first time they came: who left and came back is one person
            SELECT DISTINCT ON (user_id, CASE WHEN user_id IS NULL THEN worker_name END) id, user_id, worker_name AS name, check_in, work_start
            FROM attendance WHERE project_id = $1 AND day = $2
            ORDER BY user_id, CASE WHEN user_id IS NULL THEN worker_name END, check_in
        ) came
        UNION ALL
        SELECT NULL, u.id, u.name, NULL, FALSE
        FROM project_employees pe
        JOIN users u ON u.id = pe.user_id AND u.role = 'EMPLOYEE' AND u.is_active
        WHERE pe.project_id = $1 AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.project_id = $1 AND a.day = $2 AND a.user_id = u.id)
    )`;
// $5 show
const MATCHES = `${found("name", "$4")} AND ($5 = 'all' OR ($5 = 'came' AND id IS NOT NULL) OR ($5 = 'late' AND late) OR ($5 = 'absent' AND id IS NULL))`;

export interface DayFilter {
    projectId: string;
    day: string;
    timeZone: string;
    search: string;
    show: string;
}

const filterParams = ({ projectId, day, timeZone, search, show }: DayFilter) => [projectId, day, timeZone, contains(search), show];

/** Who came first is on top, then the others by name. */
export async function findDayPeople(filter: DayFilter, page: { page: number; size: number }) {
    const { limit, offset } = limitOf(page);
    const { rows } = await pool.query<{ id: string | null; user_id: string | null; name: string }>(
        `${PEOPLE_OF_DAY} SELECT id, user_id, name FROM people WHERE ${MATCHES} ORDER BY check_in NULLS LAST, name, user_id LIMIT $6 OFFSET $7`,
        [...filterParams(filter), limit, offset]
    );
    return rows;
}

/** The numbers of the whole day; matching = with the search and the filter, choosable = those of them who still have an account. */
export async function countDayPeople(filter: DayFilter) {
    const { rows } = await pool.query<{ all: number; came: number; late: number; matching: number; choosable: number }>(
        `${PEOPLE_OF_DAY} SELECT COUNT(*)::int AS all, COUNT(id)::int AS came, COUNT(*) FILTER (WHERE late)::int AS late,
            COUNT(*) FILTER (WHERE ${MATCHES})::int AS matching, COUNT(user_id) FILTER (WHERE ${MATCHES})::int AS choosable
        FROM people`, filterParams(filter));
    return rows[0];
}

export async function findDayPeopleIds(filter: DayFilter): Promise<string[]> {
    const { rows } = await pool.query<{ user_id: string }>(`${PEOPLE_OF_DAY} SELECT user_id FROM people WHERE user_id IS NOT NULL AND ${MATCHES}`, filterParams(filter));
    return rows.map((row) => row.user_id);
}

// All rows of the same person on the same day at the same site as `one`.
const SAME_DAY = `attendance.project_id = one.project_id AND attendance.day = one.day
    AND (attendance.user_id = one.user_id OR (attendance.user_id IS NULL AND one.user_id IS NULL AND attendance.worker_name = one.worker_name))`;

/** The whole day of these people: also the other times they came. */
export async function findDaysOf(ids: string[]): Promise<AttendanceRow[]> {
    const { rows } = await pool.query<AttendanceRow>(
        `SELECT ${RECORD} FROM attendance WHERE EXISTS (SELECT 1 FROM attendance one WHERE one.id = ANY($1::uuid[]) AND ${SAME_DAY}) ORDER BY check_in`, [ids]);
    return rows;
}

/** Whose check-in or check-out with the QR code is the newest. */
export async function findLastScan(projectId: string, day: string): Promise<string | null> {
    const { rows } = await pool.query<{ id: string }>(
        `SELECT id FROM attendance WHERE project_id = $1 AND day = $2 AND NOT by_hand ORDER BY GREATEST(check_in, check_out) DESC LIMIT 1`, [projectId, day]);
    return rows[0]?.id ?? null;
}

// ----- Records -----

/** The employees of the project who can log in. */
export async function findWorkers(projectId: string): Promise<{ id: string; name: string }[]> {
    const { rows } = await pool.query<{ id: string; name: string }>(
        `SELECT u.id, u.name
        FROM users u
        JOIN project_employees pe ON pe.user_id = u.id
        WHERE pe.project_id = $1 AND u.role = 'EMPLOYEE' AND u.is_active
        ORDER BY u.name`,
        [projectId]
    );
    return rows;
}

/** Work somewhere else at the same time. */
export interface OtherWork {
    worker_name: string;
    project_name: string;
    time_zone: string;
    check_in: Date;
    check_out: Date | null;
}

/**
 * Written by the engineer. Replaces all times of that day.
 * Saves nobody when one of them worked somewhere else at this time: that would be paid twice.
 */
export async function saveByHand(projectId: string, day: string, workerIds: string[], periods: Period[], longestShiftHours: number): Promise<number | OtherWork> {
    const starts = periods.map((period) => period.checkIn);
    const ends = periods.map((period) => period.checkOut);
    return withTransaction(async (client) => {
        await lockPeople(client, workerIds);
        const { rows: [other] } = await client.query<OtherWork>(
            `SELECT u.name AS worker_name, p.name AS project_name, p.time_zone, a.check_in, a.check_out
            FROM attendance a
            JOIN projects p ON p.id = a.project_id
            JOIN users u ON u.id = a.user_id
            JOIN unnest($4::timestamptz[], $5::timestamptz[]) AS w(check_in, check_out)
                ON a.check_in < COALESCE(w.check_out, LEAST(NOW(), w.check_in + make_interval(hours => $6)))
                AND COALESCE(a.check_out, a.check_in + make_interval(hours => $6)) > w.check_in
            WHERE a.user_id = ANY($1::uuid[]) AND p.archived_at IS NULL AND NOT (a.project_id = $2 AND a.day = $3)
            ORDER BY u.name LIMIT 1`,
            [workerIds, projectId, day, starts, ends, longestShiftHours]
        );
        if (other) return other;

        // Who may be written: on the project, or already recorded on this day (to correct someone who left it).
        // The work hours of a recorded day stay as they were.
        const { rows: people } = await client.query<{ id: string; work_start: string | null; work_end: string | null }>(
            `SELECT u.id, CASE WHEN a.id IS NULL THEN p.work_start ELSE a.work_start END AS work_start,
                CASE WHEN a.id IS NULL THEN p.work_end ELSE a.work_end END AS work_end
            FROM projects p
            JOIN users u ON u.company_id = p.company_id AND u.role = 'EMPLOYEE'
            LEFT JOIN LATERAL (
                SELECT id, work_start, work_end FROM attendance WHERE project_id = p.id AND user_id = u.id AND day = $2 ORDER BY check_in LIMIT 1
            ) a ON TRUE
            WHERE p.id = $1 AND u.id = ANY($3::uuid[])
                AND (a.id IS NOT NULL OR EXISTS (SELECT 1 FROM project_employees pe WHERE pe.project_id = p.id AND pe.user_id = u.id))`,
            [projectId, day, workerIds]
        );
        const ids = people.map((person) => person.id);
        await client.query(`DELETE FROM attendance WHERE project_id = $1 AND day = $2 AND user_id = ANY($3::uuid[])`, [projectId, day, ids]);
        await client.query(
            `INSERT INTO attendance (project_id, user_id, worker_name, day, check_in, check_out, work_start, work_end, by_hand)
            SELECT $1, u.id, u.name, $2, w.check_in, w.check_out, person.work_start, person.work_end, TRUE
            FROM unnest($3::uuid[], $4::time[], $5::time[]) AS person(id, work_start, work_end)
            JOIN users u ON u.id = person.id
            CROSS JOIN unnest($6::timestamptz[], $7::timestamptz[]) AS w(check_in, check_out)`,
            [projectId, day, ids, people.map((person) => person.work_start), people.map((person) => person.work_end), starts, ends]
        );
        return people.length;
    });
}

// Two scans at the same moment wait for each other, so both can't be the first.
async function lockPeople(client: pg.PoolClient, userIds: string[]) {
    await client.query(`SELECT 1 FROM users WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE`, [userIds]);
}

export async function findDayRecords(projectId: string, day: string): Promise<AttendanceRow[]> {
    const { rows } = await pool.query<AttendanceRow>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND day = $2 ORDER BY check_in`,
        [projectId, day]
    );
    return rows;
}

/** One page of days, the newest first. */
export async function findWorkerRecords(projectId: string, userId: string, page: { page: number; size: number }): Promise<{ rows: AttendanceRow[]; total: number }> {
    const { limit, offset } = limitOf(page);
    const [{ rows }, { rows: [{ total }] }] = await Promise.all([
        pool.query<AttendanceRow>(
            `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND user_id = $2
                AND day IN (SELECT DISTINCT day FROM attendance WHERE project_id = $1 AND user_id = $2 ORDER BY day DESC LIMIT $3 OFFSET $4)
            ORDER BY day DESC, check_in`, [projectId, userId, limit, offset]),
        pool.query<{ total: number }>(`SELECT COUNT(DISTINCT day)::int AS total FROM attendance WHERE project_id = $1 AND user_id = $2`, [projectId, userId]),
    ]);
    return { rows, total };
}

export async function findDayOfWorker(projectId: string, userId: string, day: string): Promise<AttendanceRow[]> {
    const { rows } = await pool.query<AttendanceRow>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND user_id = $2 AND day = $3 ORDER BY check_in`, [projectId, userId, day]);
    return rows;
}

/** The day of the shift this person is in now. It can be yesterday, for a night shift. */
export async function findOpenDay(projectId: string, userId: string, longestShiftHours: number): Promise<string | null> {
    const { rows } = await pool.query<{ day: string }>(
        `SELECT day::text AS day FROM attendance
        WHERE project_id = $1 AND user_id = $2 AND check_out IS NULL AND check_in > NOW() - make_interval(hours => $3)
        ORDER BY check_in DESC LIMIT 1`, [projectId, userId, longestShiftHours]);
    return rows[0]?.day ?? null;
}

export async function countAtWork(projectId: string, longestShiftHours: number): Promise<number> {
    const { rows } = await pool.query<{ count: number }>(
        `SELECT COUNT(DISTINCT user_id)::int AS count FROM attendance
        WHERE project_id = $1 AND check_out IS NULL AND check_in > NOW() - make_interval(hours => $2)`, [projectId, longestShiftHours]);
    return rows[0].count;
}

/**
 * Starts a period of work. Pressing twice keeps the first one.
 * Gives back the name of another site where this person is still at work, and saves nothing then.
 */
export async function checkIn(projectId: string, userId: string, day: string, longestShiftHours: number): Promise<string | null> {
    return withTransaction(async (client) => {
        await lockPeople(client, [userId]);
        const { rows: open } = await client.query<{ project_id: string; day: string; name: string }>(
            `SELECT a.project_id, a.day::text AS day, p.name FROM attendance a JOIN projects p ON p.id = a.project_id
            WHERE a.user_id = $1 AND a.check_out IS NULL AND p.archived_at IS NULL AND a.check_in > NOW() - make_interval(hours => $2)`,
            [userId, longestShiftHours]
        );
        if (open.some((period) => period.project_id === projectId)) return null;
        if (open.length > 0) return open[0].name;
        await client.query(
            `INSERT INTO attendance (project_id, user_id, worker_name, day, work_start, work_end)
            SELECT p.id, u.id, u.name, $3, p.work_start, p.work_end
            FROM users u, projects p WHERE u.id = $2 AND p.id = $1
            ON CONFLICT DO NOTHING`,
            [projectId, userId, day]
        );
        return null;
    });
}

export async function checkOut(projectId: string, userId: string, day: string) {
    await pool.query(
        `UPDATE attendance SET check_out = NOW()
        WHERE project_id = $1 AND user_id = $2 AND day = $3 AND check_out IS NULL`,
        [projectId, userId, day]
    );
}

/** The whole day of that person, also when they came more than once. */
export async function deleteDay(projectId: string, recordId: string): Promise<boolean> {
    const { rowCount } = await pool.query(`DELETE FROM attendance USING attendance one WHERE one.id = $1 AND one.project_id = $2 AND ${SAME_DAY}`, [recordId, projectId]);
    return !!rowCount;
}
