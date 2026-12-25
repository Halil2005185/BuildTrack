import { pool } from "../config/db";
import { AttendanceCode, AttendanceRecord } from "../types/attendance.types";

const RECORD = "id, worker_name, day::text AS day, check_in, check_out";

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

// ----- Records -----

export async function findDayRecords(projectId: string, day: string): Promise<AttendanceRecord[]> {
    const { rows } = await pool.query<AttendanceRecord>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND day = $2 ORDER BY check_in`,
        [projectId, day]
    );
    return rows;
}

export async function findWorkerRecords(projectId: string, userId: string): Promise<AttendanceRecord[]> {
    const { rows } = await pool.query<AttendanceRecord>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND user_id = $2 ORDER BY day DESC LIMIT 60`,
        [projectId, userId]
    );
    return rows;
}

export async function findRecord(projectId: string, userId: string, day: string): Promise<AttendanceRecord | null> {
    const { rows } = await pool.query<AttendanceRecord>(
        `SELECT ${RECORD} FROM attendance WHERE project_id = $1 AND user_id = $2 AND day = $3`,
        [projectId, userId, day]
    );
    return rows[0] ?? null;
}

// Pressing twice keeps the first time.
export async function checkIn(projectId: string, userId: string, day: string) {
    await pool.query(
        `INSERT INTO attendance (project_id, user_id, worker_name, day)
        SELECT $1, id, name, $3 FROM users WHERE id = $2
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
