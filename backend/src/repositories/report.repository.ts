import { pool } from "../config/db";
import { Report } from "../types/report.types";

const REPORT_SELECT = `
  SELECT
    r.id, r.project_id, r.stage_id, s.type AS stage_type,
    s.name_en AS stage_name_en, s.name_ar AS stage_name_ar,
    CASE WHEN s.id IS NULL THEN NULL ELSE COALESCE(b.name, 'Site') END AS stage_building,
    r.author_id, u.name AS author_name,
    r.title, r.content,
    r.report_date::text AS report_date,
    r.created_at, r.updated_at
    FROM reports r
    LEFT JOIN users  u ON u.id = r.author_id
    LEFT JOIN stages s ON s.id = r.stage_id
    LEFT JOIN buildings b ON b.id = s.building_id
`;

export async function findReportsByProject(projectId: string): Promise<Report[]> {
    const { rows } = await pool.query<Report>(
        `${REPORT_SELECT}
        WHERE r.project_id = $1
        ORDER BY r.report_date DESC, r.created_at DESC`,
        [projectId]
    );
    return rows;
}

export async function findReport(projectId: string, reportId: string): Promise<Report | null> {
    const { rows } = await pool.query<Report>(
        `${REPORT_SELECT} WHERE r.id = $1 AND r.project_id = $2`,
        [reportId, projectId]
    );
    return rows[0] ?? null;
}

export async function stageBelongsToProject(projectId: string, stageId: string): Promise<boolean> {
    const { rowCount } = await pool.query(
        `SELECT 1 FROM stages WHERE id = $1 AND project_id = $2`,
        [stageId, projectId]
    );
    return (rowCount ?? 0) > 0;
}

export async function insertReport(
    projectId: string,
    authorId: string,
    data: { title: string; content: string; reportDate?: string; stageId?: string | null }
): Promise<string> {
    const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO reports (project_id, author_id, stage_id, title, content, report_date)
        VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE))
        RETURNING id`,
        [projectId, authorId, data.stageId ?? null, data.title, data.content, data.reportDate ?? null]
    );
    return rows[0].id;
}

const UPDATABLE: Record<string, string> = {
    title: "title",
    content: "content",
    reportDate: "report_date",
    stageId: "stage_id",
};

export async function updateReport(reportId: string, fields: Record<string, unknown>) {
    const sets: string[] = [];
    const params: unknown[] = [];

    for (const [key, value] of Object.entries(fields)) {
        const column = UPDATABLE[key];
        if (!column || value === undefined) continue;  
        params.push(value);
        sets.push(`${column} = $${params.length}`);
    }

    if (sets.length === 0) return;

    params.push(reportId);
    await pool.query(`UPDATE reports SET ${sets.join(", ")} WHERE id = $${params.length}`, params);
}


export async function deleteReport(reportId: string): Promise<boolean> {
    const { rowCount } = await pool.query(`DELETE FROM reports WHERE id = $1`, [reportId]);
    return (rowCount ?? 0) > 0;
}