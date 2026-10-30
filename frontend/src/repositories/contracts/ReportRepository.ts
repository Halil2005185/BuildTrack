import type { LegacyCreateReportInput as CreateReportInput } from '../../types/legacy';

export interface ReportRepository {
  createReport(input: CreateReportInput): Promise<void>;
}
