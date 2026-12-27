import { pool } from "../config/db";
import { PayRateInput } from "../validators/payroll.validator";

export interface WorkedRow {
    user_id: string | null;      // null = the account was deleted
    name: string;
    days: number;
    minutes: number;             // only of the days with a check-out
    no_check_out: number;        // days where the check-out is missing (today is not over yet)
    pay_type: "HOUR" | "DAY" | null;
    rate: number | null;
}

/** All employees of the company, and everyone else who worked in this month. Someone on two sites on one day worked one day. */
export async function findWorked(companyId: string, month: string): Promise<WorkedRow[]> {
    const { rows } = await pool.query<WorkedRow>(
        `WITH worked AS (
            SELECT a.user_id, CASE WHEN a.user_id IS NULL THEN a.worker_name END AS deleted_name,
                COUNT(DISTINCT a.day)::int AS days,
                COALESCE(SUM(FLOOR(EXTRACT(EPOCH FROM a.check_out - a.check_in) / 60)), 0)::int AS minutes,
                COUNT(DISTINCT a.day) FILTER (WHERE a.check_out IS NULL AND a.day < CURRENT_DATE)::int AS no_check_out
            FROM attendance a JOIN projects p ON p.id = a.project_id
            WHERE p.company_id = $1 AND a.day >= $2::date AND a.day < $2::date + INTERVAL '1 month'
            GROUP BY 1, 2
        ), people AS (
            SELECT id, name FROM users WHERE company_id = $1 AND role = 'EMPLOYEE' AND is_active
            UNION
            SELECT u.id, u.name FROM users u JOIN worked w ON w.user_id = u.id
        )
        SELECT p.id AS user_id, p.name, COALESCE(w.days, 0) AS days, COALESCE(w.minutes, 0) AS minutes,
            COALESCE(w.no_check_out, 0) AS no_check_out, r.pay_type, r.rate::float AS rate
        FROM people p
        LEFT JOIN worked w ON w.user_id = p.id
        LEFT JOIN LATERAL (
            SELECT pay_type, rate FROM pay_rates WHERE user_id = p.id AND month <= $2::date ORDER BY month DESC LIMIT 1
        ) r ON TRUE
        UNION ALL
        SELECT NULL, deleted_name, days, minutes, no_check_out, NULL, NULL FROM worked WHERE user_id IS NULL
        ORDER BY name`,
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
