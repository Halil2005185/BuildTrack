import { pool } from "../config/db";

export interface Plan {
    id: string;
    name: string;
    size: number;
    uploaded_by_name: string | null;
    created_at: Date;
}

const PLAN_SELECT = `SELECT p.id, p.name, p.size, u.name AS uploaded_by_name, p.created_at
    FROM project_plans p LEFT JOIN users u ON u.id = p.uploaded_by`;

export async function findPlans(projectId: string): Promise<Plan[]> {
    const { rows } = await pool.query<Plan>(`${PLAN_SELECT} WHERE p.project_id = $1 ORDER BY p.name, p.created_at`, [projectId]);
    return rows;
}

export async function findPlan(projectId: string, planId: string): Promise<Plan | null> {
    const { rows } = await pool.query<Plan>(`${PLAN_SELECT} WHERE p.project_id = $1 AND p.id = $2`, [projectId, planId]);
    return rows[0] ?? null;
}

export async function findPlanFile(planId: string): Promise<{ name: string; data: Buffer } | null> {
    const { rows } = await pool.query<{ name: string; data: Buffer }>(`SELECT name, data FROM project_plans WHERE id = $1`, [planId]);
    return rows[0] ?? null;
}

export async function insertPlan(projectId: string, name: string, data: Buffer, userId: string): Promise<string> {
    const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO project_plans (project_id, name, data, size, uploaded_by) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [projectId, name, data, data.length, userId]
    );
    return rows[0].id;
}

export async function deletePlan(projectId: string, planId: string): Promise<boolean> {
    const { rowCount } = await pool.query(`DELETE FROM project_plans WHERE project_id = $1 AND id = $2`, [projectId, planId]);
    return !!rowCount;
}
