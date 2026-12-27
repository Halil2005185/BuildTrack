import { pool } from "../config/db";
import { Report } from "../types/report.types";
import { limitOf } from "../utils/page";
import { contains, found } from "../utils/search";
import { ReportsQuery } from "../validators/report.validator";

const REPORT_SELECT = `
  SELECT
    r.id, r.project_id, r.stage_id, s.type AS stage_type,
    s.name_en AS stage_name_en, s.name_ar AS stage_name_ar,
    CASE WHEN s.id IS NULL THEN NULL ELSE COALESCE(b.name, 'Site') END AS stage_building,
    r.author_id, u.name AS author_name,
    r.title, r.content,
    r.report_date::text AS report_date,
    r.created_at, r.updated_at,
    ARRAY(SELECT ph.id::text FROM report_photos ph WHERE ph.report_id = r.id ORDER BY ph.created_at) AS photo_ids
    FROM reports r
    LEFT JOIN users  u ON u.id = r.author_id
    LEFT JOIN stages s ON s.id = r.stage_id
    LEFT JOIN buildings b ON b.id = s.building_id
`;

const NEWEST_FIRST = "ORDER BY r.report_date DESC, r.created_at DESC, r.id";

export async function findReports(projectId: string, query: ReportsQuery): Promise<{ reports: Report[]; total: number }> {
    const where = `WHERE r.project_id = $1
        AND (${found("r.title", "$2")} OR ${found("r.content", "$2")})
        AND ($3::date IS NULL OR r.report_date >= $3) AND ($4::date IS NULL OR r.report_date <= $4)
        AND ($5::boolean IS NOT TRUE OR r.stage_id IS NULL) AND ($6::uuid IS NULL OR r.stage_id = $6)
        AND ($7::uuid IS NULL OR r.author_id = $7)`;
    const general = query.stage === "general";
    const params = [projectId, contains(query.search), query.from ?? null, query.to ?? null, general, general ? null : query.stage ?? null, query.author ?? null];
    const { limit, offset } = limitOf(query);
    const [{ rows: reports }, { rows: [{ total }] }] = await Promise.all([
        pool.query<Report>(`${REPORT_SELECT} ${where} ${NEWEST_FIRST} LIMIT $8 OFFSET $9`, [...params, limit, offset]),
        pool.query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM reports r ${where}`, params),
    ]);
    return { reports, total };
}

export async function findReportsBetween(projectId: string, from: string, to: string): Promise<Report[]> {
    const { rows } = await pool.query<Report>(
        `${REPORT_SELECT} WHERE r.project_id = $1 AND r.report_date BETWEEN $2 AND $3 ${NEWEST_FIRST}`, [projectId, from, to]);
    return rows;
}

/** What the reports can be filtered by: only who wrote one, and the stages that have one. */
export async function findReportFilters(projectId: string) {
    const [authors, stages] = await Promise.all([
        pool.query<{ id: string; name: string }>(
            `SELECT u.id, u.name FROM users u WHERE u.id IN (SELECT author_id FROM reports WHERE project_id = $1) ORDER BY u.name`, [projectId]),
        pool.query<{ id: string; building: string; name_en: string; name_ar: string }>(
            `SELECT s.id, COALESCE(b.name, 'Site') AS building, s.name_en, s.name_ar
            FROM stages s LEFT JOIN buildings b ON b.id = s.building_id
            WHERE s.id IN (SELECT stage_id FROM reports WHERE project_id = $1)
            ORDER BY b.name NULLS LAST, s.stage_order`, [projectId]),
    ]);
    return { authors: authors.rows, stages: stages.rows };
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

// ----- Photos -----

/** Adds the photo, or returns null when the report already has the most it can have. */
export async function insertPhoto(reportId: string, data: Buffer, most: number): Promise<string | null> {
    const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO report_photos (report_id, data)
        SELECT $1, $2 WHERE (SELECT COUNT(*) FROM report_photos WHERE report_id = $1) < $3
        RETURNING id`,
        [reportId, data, most]
    );
    return rows[0]?.id ?? null;
}

export async function findPhoto(projectId: string, reportId: string, photoId: string): Promise<Buffer | null> {
    const { rows } = await pool.query<{ data: Buffer }>(
        `SELECT ph.data FROM report_photos ph JOIN reports r ON r.id = ph.report_id
        WHERE ph.id = $1 AND r.id = $2 AND r.project_id = $3`,
        [photoId, reportId, projectId]
    );
    return rows[0]?.data ?? null;
}

export async function deletePhoto(reportId: string, photoId: string): Promise<boolean> {
    const { rowCount } = await pool.query(`DELETE FROM report_photos WHERE id = $1 AND report_id = $2`, [photoId, reportId]);
    return !!rowCount;
}
