export interface Report {
  id: string;
  projectId: string;
  date: string;
  writtenBy: string;
  stageId: string | null;
  title: string;
  body: string;
  publishedAt: string;
}

export type CreateReportInput = Omit<Report, 'id' | 'publishedAt'>;
