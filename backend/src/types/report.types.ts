export interface Report {
    id: string;
    project_id: string;
    stage_id: string | null;
    stage_type: string | null;
    author_id: string | null;
    author_name: string | null;
    title: string;
    content: string;
    report_date: string;
    created_at: Date;
    updated_at: Date;
}