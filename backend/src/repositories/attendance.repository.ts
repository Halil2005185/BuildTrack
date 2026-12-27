import type pg from "pg";
import { pool, withTransaction } from "../config/db";
import { contains, limitOf } from "../utils/page";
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
        `SELECT c.project_id, p.name AS project_name, p.company_id, p.time_zone, c.day::text AS day
        FROM attendance_codes c
        JOIN projects p ON p.id = c.project_id
        WHERE c.code = $1 AND p.archived_at IS NULL`,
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
        SELECT a.id, a.user_id, a.worker_name AS name, a.check_in,
            COALESCE(clock.day = a.day AND clock.minute > a.work_start, FALSE) AS late
        FROM attendance a
        CROSS JOIN LATERAL (
            SELECT (a.check_in AT TIME ZONE $3)::date AS day, date_trunc('minute', a.check_in AT TIME ZONE $3)::time AS minute
        ) clock
        WHERE a.project_id = $1 AND a.day = $2
        UNION ALL
        SELECT NULL, u.id, u.name, NULL, FALSE
        FROM project_employees pe
        JOIN users u ON u.id = pe.user_id AND u.role = 'EMPLOYEE' AND u.is_active
        WHERE pe.project_id = $1 AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.project_id = $1 AND a.day = $2 AND a.user_id = u.id)
    )`;
// $5 show
const MATCHES = `name ILIKE $4 AND ($5 = 'all' OR ($5 = 'came' AND id IS NOT NULL) OR ($5 = 'late' AND late) OR ($5 = 'absent' AND id IS NULL))`;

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

export async function findRecordsById(ids: string[]): Promise<AttendanceRow[]> {
    const { rows } = await pool.query<AttendanceRow>(`SELECT ${RECORD} FROM attendance WHERE id = ANY($1::uuid[])`, [ids]);
    return rows;
}

/** The newest check-in or check-out with the QR code. */
export async function findLastScan(projectId: string, day: string): Promise<AttendanceRow | null> {
    const { rows } = await pool.query<AttendanceRow>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND day = $2 AND NOT by_hand ORDER BY GREATEST(check_in, check_out) DESC LIMIT 1`, [projectId, day]);
    return rows[0] ?? null;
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
 * Written by the engineer. Replaces the times that are already there.
 * Saves nobody when one of them worked somewhere else at this time: that would be paid twice.
 */
export async function saveByHand(
    projectId: string, day: string, workerIds: string[], checkIn: Date, checkOut: Date | null, longestShiftHours: number
): Promise<number | OtherWork> {
    return withTransaction(async (client) => {
        await lockPeople(client, workerIds);
        const { rows: [other] } = await client.query<OtherWork>(
            `SELECT u.name AS worker_name, p.name AS project_name, p.time_zone, a.check_in, a.check_out
            FROM attendance a
            JOIN projects p ON p.id = a.project_id
            JOIN users u ON u.id = a.user_id
            WHERE a.user_id = ANY($1::uuid[]) AND p.archived_at IS NULL AND NOT (a.project_id = $2 AND a.day = $3)
                AND a.check_in < COALESCE($5::timestamptz, LEAST(NOW(), $4::timestamptz + make_interval(hours => $6)))
                AND COALESCE(a.check_out, a.check_in + make_interval(hours => $6)) > $4
            ORDER BY u.name LIMIT 1`,
            [workerIds, projectId, day, checkIn, checkOut, longestShiftHours]
        );
        if (other) return other;

        const { rowCount } = await client.query(
            `INSERT INTO attendance (project_id, user_id, worker_name, day, check_in, check_out, work_start, work_end, by_hand)
            SELECT p.id, u.id, u.name, $2, $4, $5, p.work_start, p.work_end, TRUE
            FROM users u
            JOIN projects p ON p.company_id = u.company_id
            WHERE p.id = $1 AND u.id = ANY($3::uuid[]) AND u.role = 'EMPLOYEE'
                -- on the project, or already recorded on this day (to correct someone who left it)
                AND (EXISTS (SELECT 1 FROM project_employees pe WHERE pe.project_id = p.id AND pe.user_id = u.id)
                    OR EXISTS (SELECT 1 FROM attendance a WHERE a.project_id = p.id AND a.user_id = u.id AND a.day = $2))
            ON CONFLICT (project_id, user_id, day) DO UPDATE
            SET check_in = EXCLUDED.check_in, check_out = EXCLUDED.check_out, by_hand = TRUE`,
            [projectId, day, workerIds, checkIn, checkOut]
        );
        return rowCount ?? 0;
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

export async function findWorkerRecords(projectId: string, userId: string, page: { page: number; size: number }): Promise<{ records: AttendanceRow[]; total: number }> {
    const { limit, offset } = limitOf(page);
    const [{ rows: records }, { rows: [{ total }] }] = await Promise.all([
        pool.query<AttendanceRow>(
            `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND user_id = $2 ORDER BY day DESC LIMIT $3 OFFSET $4`, [projectId, userId, limit, offset]),
        pool.query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM attendance WHERE project_id = $1 AND user_id = $2`, [projectId, userId]),
    ]);
    return { records, total };
}

export async function findRecord(projectId: string, userId: string, day: string): Promise<AttendanceRow | null> {
    const { rows } = await pool.query<AttendanceRow>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND user_id = $2 AND day = $3`,
        [projectId, userId, day]
    );
    return rows[0] ?? null;
}

/** Pressing twice keeps the first time. Gives back the name of another site where this person is still at work, and saves nothing then. */
export async function checkIn(projectId: string, userId: string, day: string, longestShiftHours: number): Promise<string | null> {
    return withTransaction(async (client) => {
        await lockPeople(client, [userId]);
        const { rows: [other] } = await client.query<{ name: string }>(
            `SELECT p.name FROM attendance a JOIN projects p ON p.id = a.project_id
            WHERE a.user_id = $1 AND a.project_id <> $2 AND a.check_out IS NULL AND p.archived_at IS NULL
                AND a.check_in > NOW() - make_interval(hours => $4)
                AND NOT EXISTS (SELECT 1 FROM attendance mine WHERE mine.project_id = $2 AND mine.user_id = $1 AND mine.day = $3)
            LIMIT 1`,
            [userId, projectId, day, longestShiftHours]
        );
        if (other) return other.name;
        await client.query(
            `INSERT INTO attendance (project_id, user_id, worker_name, day, work_start, work_end)
            SELECT p.id, u.id, u.name, $3, p.work_start, p.work_end
            FROM users u, projects p WHERE u.id = $2 AND p.id = $1
            ON CONFLICT (project_id, user_id, day) DO NOTHING`,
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

export async function deleteRecord(projectId: string, recordId: string): Promise<boolean> {
    const { rowCount } = await pool.query(`DELETE FROM attendance WHERE id = $1 AND project_id = $2`, [recordId, projectId]);
    return !!rowCount;
}
