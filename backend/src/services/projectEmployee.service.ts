import * as projectEmployeeRepo from "../repositories/projectEmployee.repository";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { Page } from "../validators/page.validator";
import { canEdit, getProject } from "./project.service";

async function getManagedProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    if (!canEdit(user, project)) throw new AppError("You do not have permission to choose the employees of this project", 403);
}

export async function listEmployees(user: TokenPayload, projectId: string, page: Page) {
    await getManagedProject(user, projectId);
    return projectEmployeeRepo.findCandidates(projectId, page);
}

export async function listEmployeeIds(user: TokenPayload, projectId: string, search: string, onlyChosen: boolean) {
    await getManagedProject(user, projectId);
    return projectEmployeeRepo.findCandidateIds(projectId, search, onlyChosen);
}

export async function setEmployees(user: TokenPayload, projectId: string, employeeIds: string[]) {
    await getManagedProject(user, projectId);
    await projectEmployeeRepo.setEmployeesOfProject(projectId, employeeIds);
}
