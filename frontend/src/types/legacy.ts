// Old in-memory (mock) shapes, used only by AppDataProvider and the mock layer
// (repositories/, services/, data/mock/, domain/calculations.ts).
// Delete this file together with AppDataProvider once every page uses the real API.

export type LegacyProjectStatus = 'active' | 'completed' | 'on-hold';

export interface LegacyProject {
  id: string;
  name: string;
  location: string;
  client: string;
  floorCount: number;
  startDate: string;
  plannedFinishDate: string;
  forecastFinishDate?: string;
  status: LegacyProjectStatus;
}

export type LegacyCreateProjectInput = Omit<LegacyProject, 'id' | 'status' | 'forecastFinishDate'>;
export type LegacyUpdateProjectInput = Partial<Omit<LegacyProject, 'id'>>;

export interface LegacyStage {
  id: string;
  projectId: string;
  order: number;
  name: string;
  nameAr: string;
  startDate: string;
  finishDate: string;
  completedFloors: number[];
  spent: number;
}

export type StageUpdate = Partial<Pick<LegacyStage, 'startDate' | 'finishDate' | 'spent'>>;

export interface LegacyReport {
  id: string;
  projectId: string;
  date: string;
  writtenBy: string;
  stageId: string | null;
  title: string;
  body: string;
  publishedAt: string;
}

export type LegacyCreateReportInput = Omit<LegacyReport, 'id' | 'publishedAt'>;
