import { api } from "./client";

export interface ProjectEmployee {
    id: string;
    name: string;
    on_project: boolean;
}

// GET /projects/:projectId/employees: all employees of the company, and who is on this project
export async function getProjectEmployees(projectId: string) {
    const res = await api.get<{ employees: ProjectEmployee[] }>(`/projects/${projectId}/employees`);
    return res.data.employees;
}

// PUT /projects/:projectId/employees
export async function setProjectEmployees(projectId: string, employeeIds: string[]) {
    await api.put(`/projects/${projectId}/employees`, { employeeIds });
}
