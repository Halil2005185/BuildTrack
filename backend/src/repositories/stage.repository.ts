import { pool } from "../config/db";
import { StageRow, StageCost } from "../types/stage.types";

const STAGE_SELECT = `
    SELECT
    s.id, s.type, s.stage_order,
    s.start_date::text AS start_date,
    s.end_date::text   AS end_date,
    COALESCE((SELECT SUM(c.amount) FROM stage_costs c WHERE c.stage_id = s.id), 0)::float8 AS spent,
    COALESCE((
    SELECT json_agg(
        json_build_object('floor', f.floor_number, 'isDone', f.is_done, 'doneAt', f.done_at)
        ORDER BY f.floor_number
    )
    FROM stage_floors f WHERE f.stage_id = s.id
    ), '[]'::json) AS floors
    FROM stages s
`;


export async function findStagesByProject(projectId: string): Promise<StageRow[]> {
    const { rows } = await pool.query<StageRow>(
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

export async function updateStageDates(stageId: string, startDate: string, endDate: string) {
    await pool.query(
        `UPDATE stages SET start_date = $1, end_date = $2 WHERE id = $3`,
        [startDate, endDate, stageId]
    );
}


export async function setFloorStatus(
    stageId: string, floorNumber: number, isDone: boolean, userId: string
): Promise<boolean> {
    const { rowCount } = await pool.query(
        `UPDATE stage_floors
        SET is_done = $1,
        done_at = CASE WHEN $1 THEN NOW() ELSE NULL END,
        done_by = CASE WHEN $1 THEN $2::uuid ELSE NULL END
        WHERE stage_id = $3 AND floor_number = $4`,
        [isDone, userId, stageId, floorNumber]
    );
    return (rowCount ?? 0) > 0;
}

export async function setAllFloorsStatus(stageId: string, isDone: boolean, userId: string) {
    await pool.query(
        `UPDATE stage_floors
            SET is_done = $1,
        done_at = CASE WHEN $1 THEN COALESCE(done_at, NOW()) ELSE NULL END,
        done_by = CASE WHEN $1 THEN COALESCE(done_by, $2::uuid) ELSE NULL END
        WHERE stage_id = $3`,
        [isDone, userId, stageId]
    );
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