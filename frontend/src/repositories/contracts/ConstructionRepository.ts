import type { ApplicationSnapshot } from '../../types/application';
import type { AlertRepository } from './AlertRepository';
import type { EstimateRepository } from './EstimateRepository';
import type { MaterialRepository } from './MaterialRepository';
import type { ProjectRepository } from './ProjectRepository';
import type { ReportRepository } from './ReportRepository';
import type { StageRepository } from './StageRepository';

export interface ConstructionRepository extends
  ProjectRepository,
  MaterialRepository,
  EstimateRepository,
  StageRepository,
  ReportRepository,
  AlertRepository {
  getSnapshot(): ApplicationSnapshot;
  subscribe(listener: () => void): () => void;
  clearAllData(): Promise<void>;
}
