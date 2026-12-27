import { query } from "../config/db";
import { User, UserRole, UserWithPassword } from "../types/user.types";

// Every user query joins the company, to know its name and if it is stopped.
const USER_SELECT = `
    SELECT u.id, u.name, u.email, u.role, u.company_id, c.name AS company_name, c.currency AS company_currency,
           u.is_active, u.created_at
    FROM users u
    LEFT JOIN companies c ON c.id = u.company_id
`;

export async function findUserByEmail(email: string): Promise<UserWithPassword | null> {
    const { rows } = await query<UserWithPassword>(
        `SELECT u.id, u.name, u.email, u.role, u.company_id, c.name AS company_name, c.currency AS company_currency,
                u.is_active, u.created_at, u.password_hash, c.is_active AS company_is_active
        FROM users u
        LEFT JOIN companies c ON c.id = u.company_id
        WHERE u.email = $1`,
        [email]
    );
    return rows[0] ?? null;
}

export async function findUserById(id: string): Promise<User | null> {
    const { rows } = await query<User>(`${USER_SELECT} WHERE u.id = $1`, [id]);
    return rows[0] ?? null;
}

// Used on every request: is this account (and its company) still allowed in?
export async function findSessionUser(id: string) {
    const { rows } = await query<{ role: UserRole; company_id: string | null; is_active: boolean; company_is_active: boolean | null }>(
        `SELECT u.role, u.company_id, u.is_active, c.is_active AS company_is_active
        FROM users u
        LEFT JOIN companies c ON c.id = u.company_id
        WHERE u.id = $1`,
        [id]
    );
    return rows[0] ?? null;
}


// ----- Accounts of a company -----

export async function findCompanyAccounts(companyId: string): Promise<User[]> {
    const { rows } = await query<User>(
        `${USER_SELECT} WHERE u.company_id = $1 AND u.deleted_at IS NULL ORDER BY u.created_at`,
        [companyId]
    );
    return rows;
}

export async function findCompanyAccount(companyId: string, accountId: string): Promise<User | null> {
    const { rows } = await query<User>(
        `${USER_SELECT} WHERE u.company_id = $1 AND u.id = $2 AND u.deleted_at IS NULL`,
        [companyId, accountId]
    );
    return rows[0] ?? null;
}

export async function createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    companyId: string | null;
}): Promise<User> {
    const { rows } = await query<{ id: string }>(
        `INSERT INTO users (name, email, password_hash, role, company_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id`,
        [data.name, data.email, data.passwordHash, data.role, data.companyId]
    );
    return (await findUserById(rows[0].id))!;
}

export async function updateAccount(
    accountId: string,
    data: { name: string; role: UserRole; isActive: boolean }
) {
    await query(
        `UPDATE users SET name = $1, role = $2, is_active = $3 WHERE id = $4`,
        [data.name, data.role, data.isActive, accountId]
    );
}

export async function updatePassword(accountId: string, passwordHash: string) {
    await query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [passwordHash, accountId]);
}

// They can't log in and are not in any list, but their name stays on what they did, and their pay in the payroll.
export async function deleteUser(accountId: string) {
    await query(
        `UPDATE users SET deleted_at = NOW(), is_active = FALSE, password_hash = '', email = 'deleted-' || id || '@deleted.invalid' WHERE id = $1`,
        [accountId]
    );
    await query(`DELETE FROM project_employees WHERE user_id = $1`, [accountId]);
}

// How many active company admins a company has (so the last one can't be removed).
export async function countActiveCompanyAdmins(companyId: string): Promise<number> {
    const { rows } = await query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM users
        WHERE company_id = $1 AND role = 'COMPANY_ADMIN' AND is_active`,
        [companyId]
    );
    return rows[0].count;
}
