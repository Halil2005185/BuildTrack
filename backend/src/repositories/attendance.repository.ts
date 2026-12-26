import { pool, withTransaction } from "../config/db";
import { AttendanceCode, AttendanceRow, WorkHours } from "../types/attendance.types";

const RECORD = `id, user_id, worker_name, day::text AS day, check_in, check_out,
    to_char(work_start, 'HH24:MI') AS work_start, to_char(work_end, 'HH24:MI') AS work_end, by_hand`;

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
        `SELECT c.project_id, p.name AS project_name, p.company_id, c.day::text AS day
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

// Written by the engineer. Replaces the times that are already there.
export async function saveByHand(projectId: string, day: string, workerIds: string[], checkIn: Date, checkOut: Date | null): Promise<number> {
    const { rowCount } = await pool.query(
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
}

export async function findDayRecords(projectId: string, day: string): Promise<AttendanceRow[]> {
    const { rows } = await pool.query<AttendanceRow>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND day = $2 ORDER BY check_in`,
        [projectId, day]
    );
    return rows;
}

export async function findWorkerRecords(projectId: string, userId: string): Promise<AttendanceRow[]> {
    const { rows } = await pool.query<AttendanceRow>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND user_id = $2 ORDER BY day DESC LIMIT 60`,
        [projectId, userId]
    );
    return rows;
}

export async function findRecord(projectId: string, userId: string, day: string): Promise<AttendanceRow | null> {
    const { rows } = await pool.query<AttendanceRow>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND user_id = $2 AND day = $3`,
        [projectId, userId, day]
    );
    return rows[0] ?? null;
}

// Pressing twice keeps the first time.
export async function checkIn(projectId: string, userId: string, day: string) {
    await pool.query(
        `INSERT INTO attendance (project_id, user_id, worker_name, day, work_start, work_end)
        SELECT p.id, u.id, u.name, $3, p.work_start, p.work_end
        FROM users u, projects p WHERE u.id = $2 AND p.id = $1
        ON CONFLICT (project_id, user_id, day) DO NOTHING`,
        [projectId, userId, day]
    );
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
