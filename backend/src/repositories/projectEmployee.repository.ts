import { pool, withTransaction } from "../config/db";

export async function isOnProject(projectId: string, userId: string): Promise<boolean> {
    const { rowCount } = await pool.query(`SELECT 1 FROM project_employees WHERE project_id = $1 AND user_id = $2`, [projectId, userId]);
    return !!rowCount;
}

/** All active employees of the project's company, and if they are on this project. */
export async function findCandidates(projectId: string) {
    const { rows } = await pool.query<{ id: string; name: string; on_project: boolean }>(
        `SELECT u.id, u.name, (pe.user_id IS NOT NULL) AS on_project
        FROM projects p
        JOIN users u ON u.company_id = p.company_id AND u.role = 'EMPLOYEE' AND u.is_active
        LEFT JOIN project_employees pe ON pe.project_id = p.id AND pe.user_id = u.id
        WHERE p.id = $1
        ORDER BY u.name`,
        [projectId]
    );
    return rows;
}

/** The projects of each employee of a company. */
export async function findProjectsOfEmployees(companyId: string): Promise<Map<string, string[]>> {
    const { rows } = await pool.query<{ user_id: string; project_ids: string[] }>(
        `SELECT pe.user_id, array_agg(pe.project_id) AS project_ids
        FROM project_employees pe JOIN users u ON u.id = pe.user_id
        WHERE u.company_id = $1
        GROUP BY pe.user_id`,
        [companyId]
    );
    return new Map(rows.map((row) => [row.user_id, row.project_ids]));
}

// In both functions, ids of another company are left out by the query.

/** Exactly these employees are on the project. Stopped accounts keep their place: they are not in the list the page shows. */
export async function setEmployeesOfProject(projectId: string, employeeIds: string[]) {
    await withTransaction(async (client) => {
        await client.query(
            `DELETE FROM project_employees pe USING users u
            WHERE pe.project_id = $1 AND u.id = pe.user_id AND u.is_active AND NOT (pe.user_id = ANY($2::uuid[]))`,
            [projectId, employeeIds]
        );
        await client.query(
            `INSERT INTO project_employees (project_id, user_id)
            SELECT p.id, u.id FROM projects p
            JOIN users u ON u.company_id = p.company_id AND u.role = 'EMPLOYEE'
            WHERE p.id = $1 AND u.id = ANY($2::uuid[])
            ON CONFLICT DO NOTHING`,
            [projectId, employeeIds]
        );
    });
}

/** The employee is on exactly these projects. */
export async function setProjectsOfEmployee(userId: string, projectIds: string[]) {
    await withTransaction(async (client) => {
        await client.query(`DELETE FROM project_employees WHERE user_id = $1`, [userId]);
        await client.query(
            `INSERT INTO project_employees (project_id, user_id)
            SELECT p.id, u.id FROM users u
            JOIN projects p ON p.company_id = u.company_id
            WHERE u.id = $1 AND u.role = 'EMPLOYEE' AND p.id = ANY($2::uuid[])`,
            [userId, projectIds]
        );
    });
}
