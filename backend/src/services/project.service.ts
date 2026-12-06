import { withTransaction } from "../config/db";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { STAGES } from "../constants/stages";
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

async function resolveOwnerId(ownerEmail?: string): Promise<string | null | undefined> {
    if (ownerEmail === undefined) return undefined;   // لم يُرسل: لا نغيّره
    const owner = await findUserByEmail(ownerEmail);
    if (!owner) throw new AppError("No user found with this owner email", 404);
    if (owner.role !== "OWNER") throw new AppError("This user is not an owner account", 400);
    return owner.id;
}

function canView(user: TokenPayload, project: Project): boolean {
    if (user.role === "ADMIN") return true;
    if (user.role === "ENGINEER") return project.created_by === user.userId;
    if (user.role === "OWNER") return project.owner_id === user.userId;
    if (user.role === "EMPLOYEE") return project.created_by === user.managerId;
    return false;
}

// Manage the project: edit or delete it, add / edit / delete / reorder stages.
export function canEdit(user: TokenPayload, project: Project): boolean {
    return user.role === "ADMIN" || (user.role === "ENGINEER" && project.created_by === user.userId);
}

// Record site work: tick floors, add costs, write reports.
// The project's engineer, or one of the engineer's employees.
export function canRecordWork(user: TokenPayload, project: Project): boolean {
    if (canEdit(user, project)) return true;
    return user.role === "EMPLOYEE" && project.created_by === user.managerId;
}


export async function listProjects(user: TokenPayload) {
    return projectRepo.findProjectsForUser(user.userId, user.role, user.managerId ?? null);
}

export async function getProject(user: TokenPayload, id: string) {
    const project = await projectRepo.findProjectById(id);
    if (!project || !canView(user, project)) {
        throw new AppError("Project not found", 404);
    }
    return project;
}

export async function createProject(user: TokenPayload, data: CreateProjectInput) {
    const ownerId = (await resolveOwnerId(data.ownerEmail)) ?? null;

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

    const ownerId = await resolveOwnerId(data.ownerEmail);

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