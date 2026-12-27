import pg from "pg";
import { pool } from "../config/db";
import { Project } from "../types/project.types";
import { TokenPayload } from "../utils/jwt";

type Db = pg.Pool | pg.PoolClient;

const PROJECT_SELECT = `
    SELECT
    p.id, p.name, p.location, p.client,
    COALESCE(bl.floors, 0)::int AS floors,
    COALESCE(bl.buildings, 0)::int AS buildings,
    p.start_date::text AS start_date,
    p.end_date::text   AS end_date,
    p.contingency::float8 AS contingency, p.time_zone, p.archived_at,
    (SELECT c.currency FROM companies c WHERE c.id = p.company_id) AS currency,
    p.company_id, p.owner_id, p.created_by, p.created_at, p.updated_at,
    COALESCE(ci.estimated, 0)::float8 AS estimated_cost,
    ROUND(COALESCE(ci.estimated, 0) * (1 + p.contingency / 100), 2)::float8 AS budget,
    COALESCE(sc.spent, 0)::float8 AS spent,
    COALESCE(ROUND(fl.done * 100.0 / NULLIF(fl.total, 0), 1), 0)::float8 AS progress
    FROM projects p
    LEFT JOIN LATERAL (
    SELECT SUM(total) AS estimated FROM cost_items WHERE project_id = p.id
    ) ci ON TRUE
    LEFT JOIN LATERAL (
    SELECT SUM(c.amount) AS spent
    FROM stage_costs c JOIN stages s ON s.id = c.stage_id
    WHERE s.project_id = p.id
    ) sc ON TRUE
    LEFT JOIN LATERAL (
    SELECT COUNT(*) FILTER (WHERE f.is_done) AS done, COUNT(*) AS total
    FROM stage_floors f JOIN stages s ON s.id = f.stage_id
    WHERE s.project_id = p.id
    ) fl ON TRUE
    LEFT JOIN LATERAL (
    SELECT COUNT(*) AS buildings, SUM(b.floors + b.basements) AS floors
    FROM buildings b WHERE b.project_id = p.id
    ) bl ON TRUE
`;


// The projects this user can see: all of their company's projects,
// for an owner (client) only the projects they own, for an employee only those they are on.
export async function findProjectsForUser(user: TokenPayload): Promise<Project[]> {
    let where = "WHERE p.company_id = $1 AND p.archived_at IS NULL";
    const params: unknown[] = [user.companyId];

    if (user.role === "OWNER") {
        where += " AND p.owner_id = $2";
        params.push(user.userId);
    } else if (user.role === "EMPLOYEE") {
        where += " AND EXISTS (SELECT 1 FROM project_employees pe WHERE pe.project_id = p.id AND pe.user_id = $2)";
        params.push(user.userId);
    }

    const { rows } = await pool.query<Project>(
        `${PROJECT_SELECT} ${where} ORDER BY p.created_at DESC`,
        params
    );
    return rows;
}

export async function findProjectById(id: string, db: Db = pool): Promise<Project | null> {
    const { rows } = await db.query<Project>(`${PROJECT_SELECT} WHERE p.id = $1`, [id]);
    return rows[0] ?? null;
}


export async function insertProject(
    db: Db,
    data: {
        name: string; location: string; client: string;
        startDate: string; endDate: string; contingency: number; timeZone: string;
        ownerId: string | null; createdBy: string; companyId: string;
    }
): Promise<string> {
    const { rows } = await db.query<{ id: string }>(
        `INSERT INTO projects (name, location, client, start_date, end_date, contingency, owner_id, created_by, company_id, time_zone)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id`,
        [data.name, data.location, data.client, data.startDate,
        data.endDate, data.contingency, data.ownerId, data.createdBy, data.companyId, data.timeZone]
    );
    return rows[0].id;
}

const UPDATABLE: Record<string, string> = {
    name: "name",
    location: "location",
    client: "client",
    startDate: "start_date",
    endDate: "end_date",
    contingency: "contingency",
    ownerId: "owner_id",
    timeZone: "time_zone",
};

export async function updateProject(db: Db, id: string, fields: Record<string, unknown>) {
    const sets: string[] = [];
    const params: unknown[] = [];

    for (const [key, value] of Object.entries(fields)) {
        const column = UPDATABLE[key];
        if (!column || value === undefined) continue;
        params.push(value);
        sets.push(`${column} = $${params.length}`);
    }

    if (sets.length === 0) return;

    params.push(id);
    await db.query(`UPDATE projects SET ${sets.join(", ")} WHERE id = $${params.length}`, params);
}


// Archived instead of deleted: the payroll still needs its attendance.
export async function archiveProject(id: string) {
    await pool.query(`UPDATE projects SET archived_at = NOW() WHERE id = $1`, [id]);
}

export async function restoreProject(companyId: string, id: string): Promise<boolean> {
    const { rowCount } = await pool.query(
        `UPDATE projects SET archived_at = NULL WHERE id = $1 AND company_id = $2 AND archived_at IS NOT NULL`,
        [id, companyId]
    );
    return !!rowCount;
}

export async function findArchivedProjects(companyId: string) {
    const { rows } = await pool.query<{ id: string; name: string; location: string; archived_at: Date }>(
        `SELECT id, name, location, archived_at FROM projects WHERE company_id = $1 AND archived_at IS NOT NULL ORDER BY archived_at DESC`,
        [companyId]
    );
    return rows;
}
