import type { LegacyCreateProjectInput as CreateProjectInput, LegacyProject as Project, LegacyUpdateProjectInput as UpdateProjectInput } from '../../types/legacy';

export interface ProjectRepository {
  listProjects(): Promise<Project[]>;
  createProject(input: CreateProjectInput): Promise<Project>;
  updateProject(projectId: string, input: UpdateProjectInput): Promise<void>;
  deleteProject(projectId: string): Promise<void>;
}
