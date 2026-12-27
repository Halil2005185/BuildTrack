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
  created_at: string;
  updated_at: string;
  stageNameEn: string;  
  stageNameAr: string;  
  photo_ids: string[];
}

/** One page of the reports, and what they can be filtered by. */
export interface ReportsPage {
  reports: Report[];
  total: number;
  authors: { id: string; name: string }[];
  stages: { id: string; building: string; name_en: string; name_ar: string }[];
}

/** A photo that is not sent yet. */
export interface NewPhoto {
  file: Blob;
  url: string;   // to show it
}

export interface CreateReportInput {
  title: string;
  content: string;
  reportDate?: string;      
  stageId?: string | null; 
}

export type UpdateReportInput = Partial<CreateReportInput>;