import type { CreateProjectInput, Project, UpdateProjectInput } from '../../types/project';

export interface ProjectRepository {
  listProjects(): Promise<Project[]>;
  createProject(input: CreateProjectInput): Promise<Project>;
  updateProject(projectId: string, input: UpdateProjectInput): Promise<void>;
  deleteProject(projectId: string): Promise<void>;
}
