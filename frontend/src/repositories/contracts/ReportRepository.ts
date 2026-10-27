import type { CreateReportInput } from '../../types/report';

export interface ReportRepository {
  createReport(input: CreateReportInput): Promise<void>;
}
