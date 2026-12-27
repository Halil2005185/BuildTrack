import pg from "pg";
import { pool } from "../config/db";
import { Building } from "../types/building.types";
import { NewStage } from "../types/project.types";

type Db = pg.Pool | pg.PoolClient;

// A building's floor levels go from -basements (lowest basement) to floors - 1 (top floor).
// Example: 2 basements and 4 floors = B2, B1, Ground, 1, 2, 3.

export async function findBuildings(projectId: string, db: Db = pool): Promise<Building[]> {
    const { rows } = await db.query<Building>(
        `SELECT id, name, floors, basements FROM buildings WHERE project_id = $1 ORDER BY created_at, name`,
        [projectId]
    );
    return rows;
}

export async function findBuilding(projectId: string, buildingId: string): Promise<Building | null> {
    const { rows } = await pool.query<Building>(
        `SELECT id, name, floors, basements FROM buildings WHERE id = $1 AND project_id = $2`,
        [buildingId, projectId]
    );
    return rows[0] ?? null;
}

export async function nameTaken(projectId: string, name: string, exceptBuildingId?: string): Promise<boolean> {
    const { rows } = await pool.query(
        `SELECT 1 FROM buildings
        WHERE project_id = $1 AND lower(name) = lower($2) AND ($3::uuid IS NULL OR id <> $3::uuid)
        LIMIT 1`,
        [projectId, name, exceptBuildingId ?? null]
    );
    return rows.length > 0;
}

export async function insertBuilding(
    db: Db, projectId: string, data: { name: string; floors: number; basements: number }
): Promise<string> {
    const { rows } = await db.query<{ id: string }>(
        `INSERT INTO buildings (project_id, name, floors, basements) VALUES ($1, $2, $3, $4) RETURNING id`,
        [projectId, data.name, data.floors, data.basements]
    );
    return rows[0].id;
}

export async function updateBuilding(
    db: Db, buildingId: string, data: { name: string; floors: number; basements: number }
) {
    await db.query(
        `UPDATE buildings SET name = $1, floors = $2, basements = $3 WHERE id = $4`,
        [data.name, data.floors, data.basements, buildingId]
    );
}

// Makes the building's floor rows match its floors and basements, for every stage of the building:
// adds the missing floors, removes floors that no longer exist.
export async function syncBuildingFloors(db: Db, buildingId: string) {
    await db.query(
        `INSERT INTO stage_floors (stage_id, building_id, floor_number)
        SELECT s.id, b.id, g.n
        FROM buildings b
        JOIN stages s ON s.building_id = b.id
        CROSS JOIN generate_series(-b.basements, b.floors - 1) AS g(n)
        WHERE b.id = $1
        ON CONFLICT ON CONSTRAINT unique_floor_per_stage DO NOTHING`,
        [buildingId]
    );
    await db.query(
        `DELETE FROM stage_floors f
        USING buildings b
        WHERE f.building_id = b.id AND b.id = $1
        AND (f.floor_number < -b.basements OR f.floor_number > b.floors - 1)`,
        [buildingId]
    );
}

// Adds the standard stages to a new building.
export async function insertDefaultStages(db: Db, projectId: string, buildingId: string, stages: NewStage[]) {
    for (const s of stages) {
        await db.query(
            `INSERT INTO stages (project_id, building_id, type, name_en, name_ar, is_main, stage_order, start_date, end_date, weight)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [projectId, buildingId, s.type, s.nameEn, s.nameAr, s.isMain, s.order, s.startDate, s.endDate, s.weight]
        );
    }
}

// Deletes the building; its stages and floors go with it. A building with costs stays: false.
export async function deleteBuilding(projectId: string, buildingId: string): Promise<boolean> {
    const { rowCount } = await pool.query(
        `DELETE FROM buildings b WHERE id = $1 AND project_id = $2
        AND NOT EXISTS (SELECT 1 FROM stages s JOIN stage_costs c ON c.stage_id = s.id WHERE s.building_id = b.id)`,
        [buildingId, projectId]
    );
    return (rowCount ?? 0) > 0;
}
