import { withTransaction } from "../config/db";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { MANAGERS, REPORT_WRITERS } from "../constants/roles";
import { Project } from "../types/project.types";
import { findUserByEmail } from "../repositories/user.repository";
import * as projectRepo from "../repositories/project.repository";
import * as stageRepo from "../repositories/stage.repository";
import { isOnProject } from "../repositories/projectEmployee.repository";
import { CreateProjectInput, UpdateProjectInput } from "../validators/project.validator";


// The owner (client) must be an OWNER account of the same company.
async function resolveOwnerId(user: TokenPayload, ownerEmail?: string): Promise<string | null | undefined> {
    if (ownerEmail === undefined) return undefined;   // لم يُرسل: لا نغيّره
    const owner = await findUserByEmail(ownerEmail);
    if (!owner || owner.company_id !== user.companyId) {
        throw new AppError("No owner account with this email in your company", 404);
    }
    if (owner.role !== "OWNER") throw new AppError("This user is not an owner account", 400);
    return owner.id;
}

// Everyone only sees projects of their own company.
// Owners (clients) only see the projects they own; employees only those they are on (see getProject).
function canView(user: TokenPayload, project: Project): boolean {
    if (project.company_id !== user.companyId) return false;
    if (user.role === "OWNER") return project.owner_id === user.userId;
    return true;
}

// Manage the project: edit or delete it, tick floors, add costs, add / edit / delete / reorder stages, the estimation.
export function canEdit(user: TokenPayload, project: Project): boolean {
    if (project.company_id !== user.companyId) return false;
    return MANAGERS.includes(user.role);
}

// Write reports, and change or delete your own. Owners only on the projects they own.
export function canWriteReports(user: TokenPayload, project: Project): boolean {
    return canView(user, project) && REPORT_WRITERS.includes(user.role);
}


// What the page gets. Employees don't see the money.
export function visibleProject(user: TokenPayload, project: Project): Partial<Project> {
    if (user.role !== "EMPLOYEE") return project;
    const { estimated_cost, budget, spent, contingency, ...rest } = project;
    return rest;
}

export async function listProjects(user: TokenPayload) {
    return projectRepo.findProjectsForUser(user);
}

export async function getProject(user: TokenPayload, id: string) {
    const project = await projectRepo.findProjectById(id);
    if (!project || project.archived_at || !canView(user, project) || (user.role === "EMPLOYEE" && !(await isOnProject(id, user.userId)))) {
        throw new AppError("Project not found", 404);
    }
    return project;
}

export async function createProject(user: TokenPayload, data: CreateProjectInput) {
    const ownerId = (await resolveOwnerId(user, data.ownerEmail)) ?? null;

    const projectId = await withTransaction(async (client) => {
        const id = await projectRepo.insertProject(client, {
            name: data.name,
            location: data.location,
            client: data.client,
            startDate: data.startDate,
            endDate: data.endDate,
            contingency: data.contingency,
            timeZone: data.timeZone,
            ownerId,
            createdBy: user.userId,
            companyId: user.companyId!,
        });

        // Stages come with each building (Buildings page).

        return id;
    });

    return projectRepo.findProjectById(projectId);
}

export async function updateProject(user: TokenPayload, id: string, data: UpdateProjectInput) {
    const project = await getProject(user, id);
    if (!canEdit(user, project)) {
        throw new AppError("You do not have permission to edit this project", 403);
    }

    const start = data.startDate ?? project.start_date;
    const end = data.endDate ?? project.end_date;
    if (end <= start) throw new AppError("End date must be after start date", 400);

    const ownerId = await resolveOwnerId(user, data.ownerEmail);

    // Floors are changed per building (see building.service.ts).
    const { ownerEmail, fitStages, ...fields } = data;
    await withTransaction(async (client) => {
        await projectRepo.updateProject(client, id, { ...fields, ownerId });
        if (fitStages && (start !== project.start_date || end !== project.end_date)) {
            await stageRepo.fitUnstartedStages(client, id, { start: project.start_date, end: project.end_date }, { start, end });
        }
    });

    return projectRepo.findProjectById(id);
}

export async function deleteProject(user: TokenPayload, id: string) {
    const project = await getProject(user, id);
    if (!canEdit(user, project)) {
        throw new AppError("You do not have permission to delete this project", 403);
    }
    await projectRepo.archiveProject(id);
}

export async function listArchivedProjects(user: TokenPayload) {
    return projectRepo.findArchivedProjects(user.companyId!);
}

export async function restoreProject(user: TokenPayload, id: string) {
    if (!(await projectRepo.restoreProject(user.companyId!, id))) throw new AppError("Project not found", 404);
}
