import type { AlertRules } from './alert';
import type { Estimate } from './estimate';
import type { Material } from './material';
import type { Project } from './project';
import type { Report } from './report';
import type { Stage } from './stage';

export interface ApplicationSnapshot {
  projects: Project[];
  materials: Material[];
  estimates: Estimate[];
  stages: Stage[];
  reports: Report[];
  alertRules: AlertRules;
}
