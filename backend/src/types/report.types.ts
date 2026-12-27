export interface Report {
    id: string;
    project_id: string;
    stage_id: string | null;
    stage_type: string | null;
    stage_name_en: string | null;
    stage_name_ar: string | null;
    stage_building: string | null;   // the stage's building name, or "Site"
    author_id: string | null;
    author_name: string | null;
    title: string;
    content: string;
    report_date: string;
    created_at: Date;
    updated_at: Date;
    photo_ids: string[];
}