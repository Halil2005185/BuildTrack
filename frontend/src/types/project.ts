export type ProjectStatus = 'active' | 'completed' | 'on-hold';

export interface Project {
  id: string;
  name: string;
  location: string;
  client: string;
  floorCount: number;
  startDate: string;
  plannedFinishDate: string;
  forecastFinishDate?: string;
  status: ProjectStatus;
}

export type CreateProjectInput = Omit<Project, 'id' | 'status' | 'forecastFinishDate'>;
export type UpdateProjectInput = Partial<Omit<Project, 'id'>>;
