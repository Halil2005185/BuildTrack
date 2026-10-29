import { pool } from "../config/db";
import { CostItem } from "../types/costItem.types";

const ITEM_COLUMNS = `
  id, project_id, name,
  quantity::float8   AS quantity,
  unit,
  unit_price::float8 AS unit_price,
  total::float8      AS total,
  created_at, updated_at
`;

export async function findItemsByProject(projectId: string): Promise<CostItem[]> {
    const { rows } = await pool.query<CostItem>(
        `SELECT ${ITEM_COLUMNS} FROM cost_items WHERE project_id = $1 ORDER BY created_at`,
        [projectId]
    );
    return rows;
}

export async function findItem(projectId: string, itemId: string): Promise<CostItem | null> {
    const { rows } = await pool.query<CostItem>(
        `SELECT ${ITEM_COLUMNS} FROM cost_items WHERE id = $1 AND project_id = $2`,
        [itemId, projectId]
    );
    return rows[0] ?? null;
}

export async function insertItem(
    projectId: string,
    data: { name: string; quantity: number; unit: string; unitPrice: number }
): Promise<CostItem> {
    const { rows } = await pool.query<CostItem>(
        `INSERT INTO cost_items (project_id, name, quantity, unit, unit_price)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${ITEM_COLUMNS}`,
        [projectId, data.name, data.quantity, data.unit, data.unitPrice]
    );
    return rows[0];
}

const UPDATABLE: Record<string, string> = {
    name: "name",
    quantity: "quantity",
    unit: "unit",
    unitPrice: "unit_price",
};

export async function updateItem(
    projectId: string,
    itemId: string,
    fields: Record<string, unknown>
): Promise<CostItem | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    for (const [key, value] of Object.entries(fields)) {
        const column = UPDATABLE[key];
        if (!column || value === undefined) continue;
        params.push(value);
        sets.push(`${column} = $${params.length}`);
    }

    if (sets.length === 0) return findItem(projectId, itemId);

    params.push(itemId, projectId);
    const { rows } = await pool.query<CostItem>(
        `UPDATE cost_items SET ${sets.join(", ")}
     WHERE id = $${params.length - 1} AND project_id = $${params.length}
     RETURNING ${ITEM_COLUMNS}`,
        params
    );
    return rows[0] ?? null;
}

export async function deleteItem(projectId: string, itemId: string): Promise<boolean> {
    const { rowCount } = await pool.query(
        `DELETE FROM cost_items WHERE id = $1 AND project_id = $2`,
        [itemId, projectId]
    );
    return (rowCount ?? 0) > 0;
}