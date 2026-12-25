import pg from "pg";
import { pool } from "../config/db";
import { BuildingModelRow, ModelSummary } from "../types/model.types";

export async function findModels(projectId: string): Promise<BuildingModelRow[]> {
    const { rows } = await pool.query<BuildingModelRow>(
        `SELECT m.building_id, m.file_name, m.summary, m.created_at
        FROM building_models m
        JOIN buildings b ON b.id = m.building_id
        WHERE b.project_id = $1`,
        [projectId]
    );
    return rows;
}

export async function findModelData(projectId: string, buildingId: string): Promise<Buffer | null> {
    const { rows } = await pool.query<{ data: Buffer }>(
        `SELECT m.data
        FROM building_models m
        JOIN buildings b ON b.id = m.building_id
        WHERE m.building_id = $1 AND b.project_id = $2`,
        [buildingId, projectId]
    );
    return rows[0]?.data ?? null;
}

// A building has one model: a new file replaces the old one.
export async function saveModel(
    buildingId: string, model: { fileName: string; data: Buffer; summary: ModelSummary; userId: string },
    db: pg.Pool | pg.PoolClient = pool
): Promise<BuildingModelRow> {
    const { rows } = await db.query<BuildingModelRow>(
        `INSERT INTO building_models (building_id, file_name, data, summary, uploaded_by)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (building_id) DO UPDATE
        SET file_name = EXCLUDED.file_name, data = EXCLUDED.data, summary = EXCLUDED.summary,
            uploaded_by = EXCLUDED.uploaded_by, created_at = NOW()
        RETURNING building_id, file_name, summary, created_at`,
        [buildingId, model.fileName, model.data, JSON.stringify(model.summary), model.userId]
    );
    return rows[0];
}

export async function deleteModel(buildingId: string) {
    await pool.query(`DELETE FROM building_models WHERE building_id = $1`, [buildingId]);
}
