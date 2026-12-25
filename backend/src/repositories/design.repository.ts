import { pool } from "../config/db";
import { BuildingDesignRow } from "../types/design.types";

export async function findDesigns(projectId: string): Promise<BuildingDesignRow[]> {
    const { rows } = await pool.query<BuildingDesignRow>(
        `SELECT d.building_id, d.file_name, d.size, d.created_at
        FROM building_designs d
        JOIN buildings b ON b.id = d.building_id
        WHERE b.project_id = $1`,
        [projectId]
    );
    return rows;
}

export async function findDesignData(projectId: string, buildingId: string): Promise<Buffer | null> {
    const { rows } = await pool.query<{ data: Buffer }>(
        `SELECT d.data
        FROM building_designs d
        JOIN buildings b ON b.id = d.building_id
        WHERE d.building_id = $1 AND b.project_id = $2`,
        [buildingId, projectId]
    );
    return rows[0]?.data ?? null;
}

// A building has one design: a new file replaces the old one.
export async function saveDesign(
    buildingId: string, design: { fileName: string; data: Buffer; userId: string }
): Promise<BuildingDesignRow> {
    const { rows } = await pool.query<BuildingDesignRow>(
        `INSERT INTO building_designs (building_id, file_name, data, size, uploaded_by)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (building_id) DO UPDATE
        SET file_name = EXCLUDED.file_name, data = EXCLUDED.data, size = EXCLUDED.size,
            uploaded_by = EXCLUDED.uploaded_by, created_at = NOW()
        RETURNING building_id, file_name, size, created_at`,
        [buildingId, design.fileName, design.data, design.data.length, design.userId]
    );
    return rows[0];
}

export async function deleteDesign(buildingId: string) {
    await pool.query(`DELETE FROM building_designs WHERE building_id = $1`, [buildingId]);
}
