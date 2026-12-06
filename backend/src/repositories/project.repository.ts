import pg from "pg";
import { pool } from "../config/db";
import { Project, NewStage } from "../types/project.types";
import { TokenPayload } from "../utils/jwt";

type Db = pg.Pool | pg.PoolClient;

const PROJECT_SELECT = `
    SELECT
    p.id, p.name, p.location, p.client, p.floors,
    p.start_date::text AS start_date,
    p.end_date::text   AS end_date,
    p.contingency::float8 AS contingency,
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
`;


// The projects this user can see: all of their company's projects,
// or for an owner (client) only the projects they own.
export async function findProjectsForUser(user: TokenPayload): Promise<Project[]> {
    let where = "WHERE p.company_id = $1";
    const params: unknown[] = [user.companyId];

    if (user.role === "OWNER") {
        where += " AND p.owner_id = $2";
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
        name: string; location: string; client: string; floors: number;
        startDate: string; endDate: string; contingency: number;
        ownerId: string | null; createdBy: string; companyId: string;
    }
): Promise<string> {
    const { rows } = await db.query<{ id: string }>(
        `INSERT INTO projects (name, location, client, floors, start_date, end_date, contingency, owner_id, created_by, company_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id`,
        [data.name, data.location, data.client, data.floors, data.startDate,
        data.endDate, data.contingency, data.ownerId, data.createdBy, data.companyId]
    );
    return rows[0].id;
}

export async function insertStages(db: Db, projectId: string, stages: NewStage[]) {
    const values: string[] = [];
    const params: unknown[] = [projectId];

    stages.forEach((s, i) => {
        const n = i * 7;
        values.push(`($1, $${n + 2}, $${n + 3}, $${n + 4}, $${n + 5}, $${n + 6}, $${n + 7}, $${n + 8})`);
        params.push(s.type, s.nameEn, s.nameAr, s.isMain, s.order, s.startDate, s.endDate);
    });

    await db.query(
        `INSERT INTO stages (project_id, type, name_en, name_ar, is_main, stage_order, start_date, end_date)
        VALUES ${values.join(", ")}`,
        params
    );
}

export async function insertFloorsForProject(db: Db, projectId: string, fromFloor: number, toFloor: number) {
    await db.query(
        `INSERT INTO stage_floors (stage_id, floor_number)
        SELECT s.id, g.n
        FROM stages s
        CROSS JOIN generate_series($2::int, $3::int) AS g(n)
        WHERE s.project_id = $1
        ON CONFLICT (stage_id, floor_number) DO NOTHING`,
        [projectId, fromFloor, toFloor]
    );
}

export async function deleteFloorsAbove(db: Db, projectId: string, floors: number) {
    await db.query(
        `DELETE FROM stage_floors f
        USING stages s
        WHERE f.stage_id = s.id AND s.project_id = $1 AND f.floor_number > $2`,
        [projectId, floors]
    );
}


const UPDATABLE: Record<string, string> = {
    name: "name",
    location: "location",
    client: "client",
    floors: "floors",
    startDate: "start_date",
    endDate: "end_date",
    contingency: "contingency",
    ownerId: "owner_id",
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


export async function deleteProject(id: string): Promise<boolean> {
    const { rowCount } = await pool.query(`DELETE FROM projects WHERE id = $1`, [id]);
    return (rowCount ?? 0) > 0;
}