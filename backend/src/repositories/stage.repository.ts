import pg from "pg";
import { pool } from "../config/db";
import { StageRow, StageCost } from "../types/stage.types";

type Db = pg.Pool | pg.PoolClient;

const STAGE_SELECT = `
    SELECT
    s.id, s.type, s.name_en, s.name_ar, s.is_main, s.is_site, s.stage_order,
    s.start_date::text AS start_date,
    s.end_date::text   AS end_date,
    COALESCE((SELECT SUM(c.amount) FROM stage_costs c WHERE c.stage_id = s.id), 0)::float8 AS spent,
    COALESCE((
    SELECT json_agg(
        json_build_object('buildingId', f.building_id, 'floor', f.floor_number, 'isDone', f.is_done, 'doneAt', f.done_at)
        ORDER BY f.floor_number
    )
    FROM stage_floors f WHERE f.stage_id = s.id
    ), '[]'::json) AS floors
    FROM stages s
`;


export async function findStagesByProject(projectId: string, db: Db = pool): Promise<StageRow[]> {
    const { rows } = await db.query<StageRow>(
        `${STAGE_SELECT} WHERE s.project_id = $1 ORDER BY s.stage_order`,
        [projectId]
    );
    return rows;
}

export async function findStage(projectId: string, stageId: string): Promise<StageRow | null> {
    const { rows } = await pool.query<StageRow>(
        `${STAGE_SELECT} WHERE s.id = $1 AND s.project_id = $2`,
        [stageId, projectId]
    );
    return rows[0] ?? null;
}

export async function updateStage(
    stageId: string,
    data: { nameEn: string; nameAr: string; isMain: boolean; startDate: string; endDate: string }
) {
    await pool.query(
        `UPDATE stages SET name_en = $1, name_ar = $2, is_main = $3, start_date = $4, end_date = $5 WHERE id = $6`,
        [data.nameEn, data.nameAr, data.isMain, data.startDate, data.endDate, stageId]
    );
}

// Locks the project's stages so two people ticking floors at once can't break the floor-order rules.
export async function lockProjectStages(db: Db, projectId: string) {
    await db.query(`SELECT id FROM stages WHERE project_id = $1 FOR UPDATE`, [projectId]);
}

// Is another stage in this project already using this name? (case-insensitive)
export async function nameTaken(projectId: string, nameEn: string, exceptStageId?: string): Promise<boolean> {
    const { rows } = await pool.query(
        `SELECT 1 FROM stages
        WHERE project_id = $1 AND lower(name_en) = lower($2) AND ($3::uuid IS NULL OR id <> $3::uuid)
        LIMIT 1`,
        [projectId, nameEn, exceptStageId ?? null]
    );
    return rows.length > 0;
}

// Adds a custom stage at the end of the list, with its unfinished rows:
// one per floor of every building, or a single row (no building, level 0) for a site stage.
export async function insertStage(
    db: Db,
    projectId: string,
    data: { nameEn: string; nameAr: string; isMain: boolean; isSite: boolean; startDate: string; endDate: string }
): Promise<string> {
    const { rows } = await db.query<{ id: string }>(
        `INSERT INTO stages (project_id, type, name_en, name_ar, is_main, is_site, stage_order, start_date, end_date)
        VALUES (
            $1, NULL, $2, $3, $4, $5,
            (SELECT COALESCE(MAX(stage_order), 0) + 1 FROM stages WHERE project_id = $1),
            $6, $7
        )
        RETURNING id`,
        [projectId, data.nameEn, data.nameAr, data.isMain, data.isSite, data.startDate, data.endDate]
    );
    const stageId = rows[0].id;

    if (data.isSite) {
        await db.query(`INSERT INTO stage_floors (stage_id, building_id, floor_number) VALUES ($1, NULL, 0)`, [stageId]);
    } else {
        await db.query(
            `INSERT INTO stage_floors (stage_id, building_id, floor_number)
            SELECT $1, b.id, g.n
            FROM buildings b
            CROSS JOIN generate_series(-b.basements, b.floors - 1) AS g(n)
            WHERE b.project_id = $2`,
            [stageId, projectId]
        );
    }
    return stageId;
}

// Saves a new order for all stages of a project (used by drag and drop).
// stageIds is the full list of stage ids, in the new order.
export async function setStageOrder(db: Db, projectId: string, stageIds: string[]) {
    // Check "no two stages with the same number" only at the end,
    // because while we renumber, two stages can briefly share a number.
    await db.query(`SET CONSTRAINTS unique_stage_order DEFERRED`);

    for (let i = 0; i < stageIds.length; i++) {
        await db.query(
            `UPDATE stages SET stage_order = $1 WHERE id = $2 AND project_id = $3`,
            [i + 1, stageIds[i], projectId]
        );
    }
}

// Deletes a stage (its floors and costs go with it; reports keep existing as "General")
// and closes the gap in the numbering.
export async function deleteStage(db: Db, projectId: string, stageId: string): Promise<boolean> {
    const { rows } = await db.query<{ stage_order: number }>(
        `DELETE FROM stages WHERE id = $1 AND project_id = $2 RETURNING stage_order`,
        [stageId, projectId]
    );
    if (!rows[0]) return false;
    await db.query(
        `UPDATE stages SET stage_order = stage_order - 1 WHERE project_id = $1 AND stage_order > $2`,
        [projectId, rows[0].stage_order]
    );
    return true;
}


// Sets the given floors of a stage to finished / not finished.
// Each floor is a building id (null for a site stage) plus a floor level.
export async function setFloorsStatus(
    db: Db, stageId: string, floors: { buildingId: string | null; floor: number }[], isDone: boolean, userId: string
) {
    for (const f of floors) {
        await db.query(
            `UPDATE stage_floors
            SET is_done = $1,
            done_at = CASE WHEN $1 THEN COALESCE(done_at, NOW()) ELSE NULL END,
            done_by = CASE WHEN $1 THEN COALESCE(done_by, $2::uuid) ELSE NULL END
            WHERE stage_id = $3 AND building_id IS NOT DISTINCT FROM $4::uuid AND floor_number = $5`,
            [isDone, userId, stageId, f.buildingId, f.floor]
        );
    }
}


const COST_COLUMNS = `
  c.id, c.stage_id, c.amount::float8 AS amount, c.note,
  c.cost_date::text AS cost_date, c.created_by, u.name AS created_by_name, c.created_at
`;

export async function findCostsByStage(stageId: string): Promise<StageCost[]> {
    const { rows } = await pool.query<StageCost>(
        `SELECT ${COST_COLUMNS}
        FROM stage_costs c LEFT JOIN users u ON u.id = c.created_by
        WHERE c.stage_id = $1
        ORDER BY c.cost_date DESC, c.created_at DESC`,
        [stageId]
    );
    return rows;
}

export async function insertCost(
    stageId: string,
    data: { amount: number; note?: string; costDate?: string },
    userId: string
): Promise<StageCost> {
    const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO stage_costs (stage_id, amount, note, cost_date, created_by)
        VALUES ($1, $2, $3, COALESCE($4::date, CURRENT_DATE), $5)
        RETURNING id`,
        [stageId, data.amount, data.note ?? null, data.costDate ?? null, userId]
    );

    const { rows: full } = await pool.query<StageCost>(
        `SELECT ${COST_COLUMNS} FROM stage_costs c LEFT JOIN users u ON u.id = c.created_by WHERE c.id = $1`,
        [rows[0].id]
    );
    return full[0];
}

export async function deleteCost(stageId: string, costId: string): Promise<boolean> {
    const { rowCount } = await pool.query(
        `DELETE FROM stage_costs WHERE id = $1 AND stage_id = $2`,
        [costId, stageId]
    );
    return (rowCount ?? 0) > 0;
}