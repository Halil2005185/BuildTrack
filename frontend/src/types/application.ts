import type { AlertRules } from './alert';
import type { Estimate } from './estimate';
import type { Material } from './material';
import type { LegacyProject as Project } from './legacy';
import type { LegacyReport as Report } from './legacy';
import type { LegacyStage as Stage } from './legacy';

export interface ApplicationSnapshot {
  projects: Project[];
  materials: Material[];
  estimates: Estimate[];
  stages: Stage[];
  reports: Report[];
  alertRules: AlertRules;
}
