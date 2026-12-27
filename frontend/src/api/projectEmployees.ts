import { api } from "./client";
import type { PageQuery } from "../types/page";

export interface ProjectEmployee {
    id: string;
    name: string;
    on_project: boolean;
}

// GET /projects/:projectId/employees: one page of the employees of the company, and who is on this project
export async function getProjectEmployees(projectId: string, query: PageQuery) {
    const res = await api.get<{ employees: ProjectEmployee[]; total: number }>(`/projects/${projectId}/employees`, { params: query });
    return res.data;
}

// GET /projects/:projectId/employees/ids: everyone who matches the search, or only those on the project
export async function getProjectEmployeeIds(projectId: string, query: { search?: string; chosen?: true }) {
    const res = await api.get<{ ids: string[] }>(`/projects/${projectId}/employees/ids`, { params: query });
    return res.data.ids;
}

// PUT /projects/:projectId/employees
export async function setProjectEmployees(projectId: string, employeeIds: string[]) {
    await api.put(`/projects/${projectId}/employees`, { employeeIds });
}
