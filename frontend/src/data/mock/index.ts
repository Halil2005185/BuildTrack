import type { ApplicationSnapshot } from '../../types/application';
import { mockAlertRules, mockAlerts } from './alerts';
import { mockEstimates } from './estimates';
import { mockMaterials } from './materials';
import { mockProjects } from './projects';
import { mockReports } from './reports';
import { createStagesForProject } from './stages';

const sampleProjectId = mockProjects[0].id;

export const mockApplicationData: ApplicationSnapshot = {
  projects: mockProjects,
  materials: mockMaterials,
  estimates: mockEstimates,
  stages: createStagesForProject(sampleProjectId, '2026-10-23'),
  reports: mockReports,
  alertRules: mockAlertRules,
};

export { mockAlerts };
