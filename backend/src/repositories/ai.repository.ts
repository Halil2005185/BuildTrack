import { pool, withTransaction } from "../config/db";

export interface AiBalance {
    bought: number;
    used: number;
    left: number;
    /** 20% or less of the last package is left. */
    low: boolean;
    paid: number;    // USD
    cost: number;    // USD, estimated
}

export interface AiPackage {
    id: string;
    messages: number;
    price: number;
    created_at: Date;
}

const LOW_SHARE = 0.2;

/** The balances of these companies, or of all of them. */
export async function findBalances(companyId?: string): Promise<Map<string, AiBalance>> {
    const { rows } = await pool.query<{ id: string; bought: number; used: number; last: number | null; paid: number; cost: number }>(
        `SELECT c.id, p.bought, p.paid, u.used, u.cost,
            (SELECT messages FROM ai_packages WHERE company_id = c.id ORDER BY created_at DESC LIMIT 1) AS last
        FROM companies c
        CROSS JOIN LATERAL (
            SELECT COALESCE(SUM(messages), 0)::int AS bought, COALESCE(SUM(price), 0)::float AS paid
            FROM ai_packages WHERE company_id = c.id
        ) p
        CROSS JOIN LATERAL (
            SELECT COUNT(*)::int AS used, COALESCE(SUM(cost), 0)::float AS cost
            FROM ai_usage WHERE company_id = c.id
        ) u
        WHERE $1::uuid IS NULL OR c.id = $1`,
        [companyId ?? null]
    );
    return new Map(rows.map(({ id, bought, used, last, paid, cost }) => {
        const left = Math.max(0, bought - used);
        return [id, { bought, used, left, low: last !== null && left <= last * LOW_SHARE, paid, cost }];
    }));
}

export async function findPackages(companyId: string): Promise<AiPackage[]> {
    const { rows } = await pool.query<AiPackage>(
        `SELECT id, messages, price::float AS price, created_at FROM ai_packages WHERE company_id = $1 ORDER BY created_at DESC`,
        [companyId]
    );
    return rows;
}

export async function addPackage(companyId: string, messages: number, price: number, userId: string) {
    await pool.query(
        `INSERT INTO ai_packages (company_id, messages, price, created_by) VALUES ($1, $2, $3, $4)`,
        [companyId, messages, price, userId]
    );
}

// ----- Limits of the people -----

// Since the start of the month, or since the company admin started the count again (GREATEST skips an empty date).
const USED_THIS_MONTH = `(SELECT COUNT(*)::int FROM ai_usage a WHERE a.user_id = u.id AND a.created_at >= GREATEST(date_trunc('month', NOW()), u.ai_reset_at))`;

export async function findPersonLimits(where: { companyId: string } | { userId: string }) {
    const [column, value] = "userId" in where ? ["id", where.userId] : ["company_id", where.companyId];
    const { rows } = await pool.query<{ id: string; ai_monthly_messages: number; ai_used: number }>(
        `SELECT u.id, u.ai_monthly_messages, ${USED_THIS_MONTH} AS ai_used FROM users u WHERE u.${column} = $1`,
        [value]
    );
    return rows;
}

export async function setPersonLimit(userId: string, messages: number) {
    await pool.query(`UPDATE users SET ai_monthly_messages = $1 WHERE id = $2`, [messages, userId]);
}

export async function resetPersonUsage(userId: string) {
    await pool.query(`UPDATE users SET ai_reset_at = NOW() WHERE id = $1`, [userId]);
}

// ----- Using messages -----

/**
 * Takes one message before the AI is asked, or says which limit is reached.
 * The company row is locked meanwhile, so many questions at the same time can't go below zero.
 */
export async function takeMessage(companyId: string, userId: string, model: string): Promise<{ id: string } | "company" | "person"> {
    return withTransaction(async (client) => {
        await client.query(`SELECT 1 FROM companies WHERE id = $1 FOR UPDATE`, [companyId]);
        const { rows: [now] } = await client.query<{ left: number; person_left: number }>(
            `SELECT
                (SELECT COALESCE(SUM(messages), 0) FROM ai_packages WHERE company_id = $1)::int
                    - (SELECT COUNT(*) FROM ai_usage WHERE company_id = $1)::int AS left,
                (SELECT u.ai_monthly_messages - ${USED_THIS_MONTH} FROM users u WHERE u.id = $2) AS person_left`,
            [companyId, userId]
        );
        if (now.left <= 0) return "company";
        if (now.person_left <= 0) return "person";
        const { rows } = await client.query<{ id: string }>(
            `INSERT INTO ai_usage (company_id, user_id, model) VALUES ($1, $2, $3) RETURNING id`,
            [companyId, userId, model]
        );
        return rows[0];
    });
}

export async function saveTokens(id: string, inputTokens: number, outputTokens: number, cost: number) {
    await pool.query(`UPDATE ai_usage SET input_tokens = $2, output_tokens = $3, cost = $4 WHERE id = $1`, [id, inputTokens, outputTokens, cost]);
}

/** The AI didn't answer: the message is not counted. */
export async function giveBackMessage(id: string) {
    await pool.query(`DELETE FROM ai_usage WHERE id = $1`, [id]);
}
