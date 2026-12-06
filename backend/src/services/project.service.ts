import { withTransaction } from "../config/db";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { STAGES } from "../constants/stages";
import { MANAGERS, WORKERS } from "../constants/roles";
import { NewStage, Project } from "../types/project.types";
import { findUserByEmail } from "../repositories/user.repository";
import * as projectRepo from "../repositories/project.repository";
import { CreateProjectInput, UpdateProjectInput } from "../validators/project.validator";


function toDays(date: string): number {
    const [y, m, d] = date.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
}

function fromDays(days: number): string {
    return new Date(days * 86400000).toISOString().slice(0, 10);
}

function buildStages(startDate: string, endDate: string): NewStage[] {
    const start = toDays(startDate);
    const span = toDays(endDate) - start;

    return STAGES.map((s, i) => ({
        type: s.type,
        nameEn: s.en,
        nameAr: s.ar,
        isMain: s.main ?? false,
        order: i + 1,
        startDate: fromDays(start + Math.round(span * s.from)),
        endDate: fromDays(start + Math.round(span * s.to)),
    }));
}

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
// Owners (clients) only see the projects they own.
function canView(user: TokenPayload, project: Project): boolean {
    if (project.company_id !== user.companyId) return false;
    if (user.role === "OWNER") return project.owner_id === user.userId;
    return true;
}

// Manage the project: edit or delete it, add / edit / delete / reorder stages, the estimation.
export function canEdit(user: TokenPayload, project: Project): boolean {
    if (project.company_id !== user.companyId) return false;
    return MANAGERS.includes(user.role);
}

// Record site work: tick floors, add costs, write reports.
export function canRecordWork(user: TokenPayload, project: Project): boolean {
    if (project.company_id !== user.companyId) return false;
    return WORKERS.includes(user.role);
}


export async function listProjects(user: TokenPayload) {
    return projectRepo.findProjectsForUser(user);
}

export async function getProject(user: TokenPayload, id: string) {
    const project = await projectRepo.findProjectById(id);
    if (!project || !canView(user, project)) {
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
            floors: data.floors,
            startDate: data.startDate,
            endDate: data.endDate,
            contingency: data.contingency,
            ownerId,
            createdBy: user.userId,
            companyId: user.companyId!,
        });

        await projectRepo.insertStages(client, id, buildStages(data.startDate, data.endDate));
        await projectRepo.insertFloorsForProject(client, id, 1, data.floors);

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

    await withTransaction(async (client) => {
        const { ownerEmail, ...fields } = data;
        await projectRepo.updateProject(client, id, { ...fields, ownerId });

        if (data.floors !== undefined && data.floors !== project.floors) {
            if (data.floors > project.floors) {
                await projectRepo.insertFloorsForProject(client, id, project.floors + 1, data.floors);
            } else {
                await projectRepo.deleteFloorsAbove(client, id, data.floors);
            }
        }
    });

    return projectRepo.findProjectById(id);
}

export async function deleteProject(user: TokenPayload, id: string) {
    const project = await getProject(user, id);
    if (!canEdit(user, project)) {
        throw new AppError("You do not have permission to delete this project", 403);
    }
    await projectRepo.deleteProject(id);
}