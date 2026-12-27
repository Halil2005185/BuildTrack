import { pool } from "../config/db";
import { PayRateInput } from "../validators/payroll.validator";
import { Payroll, PayrollRules } from "../types/payroll.types";

export interface WorkRecord {
    user_id: string | null;      // null = the account was deleted, before deleted accounts were kept
    name: string;
    day: string;
    check_in: Date;
    check_out: Date | null;
    forgotten: boolean;          // no check-out, and too long ago to be still at work
}

const inMonth = (column: string, month: string) => `${column} >= ${month}::date AND ${column} < ${month}::date + INTERVAL '1 month'`;

/** Also of archived projects. The oldest first. */
export async function findWork(companyId: string, month: string, longestShiftHours: number): Promise<WorkRecord[]> {
    const { rows } = await pool.query<WorkRecord>(
        `SELECT a.user_id, COALESCE(u.name, a.worker_name) AS name, a.day::text AS day, a.check_in, a.check_out,
            (a.check_out IS NULL AND a.check_in < NOW() - make_interval(hours => $3)) AS forgotten
        FROM attendance a
        JOIN projects p ON p.id = a.project_id
        LEFT JOIN users u ON u.id = a.user_id
        WHERE p.company_id = $1 AND ${inMonth("a.day", "$2")}
        ORDER BY a.check_in`,
        [companyId, `${month}-01`, longestShiftHours]
    );
    return rows;
}

/** Everyone of the company, with the pay that counts in this month. */
export async function findPeople(companyId: string, month: string) {
    const { rows } = await pool.query<{ id: string; name: string; is_worker: boolean; pay_type: "HOUR" | "DAY" | null; rate: number | null }>(
        `SELECT u.id, u.name, (u.role = 'EMPLOYEE' AND u.is_active) AS is_worker, r.pay_type, r.rate::float AS rate
        FROM users u
        LEFT JOIN LATERAL (
            SELECT pay_type, rate FROM pay_rates WHERE user_id = u.id AND month <= $2::date ORDER BY month DESC LIMIT 1
        ) r ON TRUE
        WHERE u.company_id = $1`,
        [companyId, `${month}-01`]
    );
    return rows;
}

/** People of another company are left out by the query. */
export async function saveRates(companyId: string, { month, userIds, payType, rate }: PayRateInput): Promise<number> {
    const { rowCount } = await pool.query(
        `INSERT INTO pay_rates (user_id, month, pay_type, rate)
        SELECT id, $3, $4, $5 FROM users WHERE company_id = $1 AND id = ANY($2::uuid[])
        ON CONFLICT (user_id, month) DO UPDATE SET pay_type = EXCLUDED.pay_type, rate = EXCLUDED.rate`,
        [companyId, userIds, `${month}-01`, payType, rate]
    );
    return rowCount ?? 0;
}

// ----- Rules -----

export async function findRules(companyId: string): Promise<PayrollRules> {
    const { rows } = await pool.query<PayrollRules>(
        `SELECT half_day_below AS "halfDayBelow", no_pay_below AS "noPayBelow" FROM companies WHERE id = $1`,
        [companyId]
    );
    return rows[0];
}

export async function saveRules(companyId: string, { halfDayBelow, noPayBelow }: PayrollRules) {
    await pool.query(`UPDATE companies SET half_day_below = $2, no_pay_below = $3 WHERE id = $1`, [companyId, halfDayBelow, noPayBelow]);
}

// ----- Closed months -----

export async function findClosing(companyId: string, month: string) {
    const { rows } = await pool.query<{ payroll: Payroll; closed_by_name: string; closed_at: Date }>(
        `SELECT payroll, closed_by_name, closed_at FROM payroll_closings WHERE company_id = $1 AND month = $2`,
        [companyId, `${month}-01`]
    );
    return rows[0] ?? null;
}

export async function insertClosing(companyId: string, month: string, payroll: Payroll, userId: string): Promise<boolean> {
    const { rowCount } = await pool.query(
        `INSERT INTO payroll_closings (company_id, month, payroll, closed_by_name)
        SELECT $1, $2, $3, name FROM users WHERE id = $4
        ON CONFLICT DO NOTHING`,
        [companyId, `${month}-01`, JSON.stringify(payroll), userId]
    );
    return !!rowCount;
}

export async function deleteClosing(companyId: string, month: string): Promise<boolean> {
    const { rowCount } = await pool.query(`DELETE FROM payroll_closings WHERE company_id = $1 AND month = $2`, [companyId, `${month}-01`]);
    return !!rowCount;
}
