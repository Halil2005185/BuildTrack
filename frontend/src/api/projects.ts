import { api } from "./client";
import type {
    ArchivedProject, Project, CreateProjectInput, UpdateProjectInput, Alert, Forecast,
} from "../types/project";

// GET /projects
export async function getProjects(): Promise<Project[]> {
    const res = await api.get<{ projects: Project[] }>("/projects");
    return res.data.projects;
}

// GET /projects/:id
export async function getProject(id: string): Promise<Project> {
    const res = await api.get<{ project: Project }>(`/projects/${id}`);
    return res.data.project;
}

// POST /projects
export async function createProject(data: CreateProjectInput): Promise<Project> {
    const res = await api.post<{ project: Project }>("/projects", data);
    return res.data.project;
}

// PATCH /projects/:id
export async function updateProject(id: string, data: UpdateProjectInput): Promise<Project> {
    const res = await api.patch<{ project: Project }>(`/projects/${id}`, data);
    return res.data.project;
}

// DELETE /projects/:id
export async function getArchivedProjects(): Promise<ArchivedProject[]> {
    const res = await api.get<{ projects: ArchivedProject[] }>("/projects/archived");
    return res.data.projects;
}

export async function restoreProject(id: string): Promise<void> {
    await api.post(`/projects/${id}/restore`);
}

// Moves it to the archive: nothing is lost
export async function archiveProject(id: string): Promise<void> {
    await api.delete(`/projects/${id}`);
}

// GET /projects/:id/health: =
export async function getProjectHealth(id: string): Promise<{ forecast: Forecast; alerts: Alert[] }> {
    const res = await api.get<{ forecast: Forecast; alerts: Alert[] }>(`/projects/${id}/health`);
    return res.data;
}