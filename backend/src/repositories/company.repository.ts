import { pool, withTransaction } from "../config/db";

export interface Company {
    id: string;
    name: string;
    is_active: boolean;
    created_at: Date;
    account_count: number;
    project_count: number;
}

const COMPANY_SELECT = `
    SELECT c.id, c.name, c.is_active, c.created_at,
        (SELECT COUNT(*)::int FROM users u WHERE u.company_id = c.id AND u.deleted_at IS NULL) AS account_count,
        (SELECT COUNT(*)::int FROM projects p WHERE p.company_id = c.id AND p.archived_at IS NULL) AS project_count
    FROM companies c
`;

export async function findCompanies(): Promise<Company[]> {
    const { rows } = await pool.query<Company>(`${COMPANY_SELECT} ORDER BY c.created_at DESC`);
    return rows;
}

export async function findCompany(id: string): Promise<Company | null> {
    const { rows } = await pool.query<Company>(`${COMPANY_SELECT} WHERE c.id = $1`, [id]);
    return rows[0] ?? null;
}

// Creates the company and its first company admin together (both or neither).
export async function createCompanyWithAdmin(data: {
    name: string;
    adminName: string;
    adminEmail: string;
    adminPasswordHash: string;
}): Promise<string> {
    return withTransaction(async (client) => {
        const { rows } = await client.query<{ id: string }>(
            `INSERT INTO companies (name) VALUES ($1) RETURNING id`,
            [data.name]
        );
        const companyId = rows[0].id;
        await client.query(
            `INSERT INTO users (name, email, password_hash, role, company_id)
            VALUES ($1, $2, $3, 'COMPANY_ADMIN', $4)`,
            [data.adminName, data.adminEmail, data.adminPasswordHash, companyId]
        );
        return companyId;
    });
}

export async function updateCompany(id: string, data: { name: string; isActive: boolean }) {
    await pool.query(`UPDATE companies SET name = $1, is_active = $2 WHERE id = $3`, [data.name, data.isActive, id]);
}

export async function setCurrency(id: string, currency: string) {
    await pool.query(`UPDATE companies SET currency = $1 WHERE id = $2`, [currency, id]);
}

// Deletes the company with all its accounts, projects and their data.
export async function deleteCompany(id: string) {
    await pool.query(`DELETE FROM companies WHERE id = $1`, [id]);
}
