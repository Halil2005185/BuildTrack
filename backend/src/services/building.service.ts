import pg from "pg";
import { withTransaction } from "../config/db";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { getProject, canEdit } from "./project.service";
import { STAGES } from "../constants/stages";
import { NewStage, Project } from "../types/project.types";
import * as buildingRepo from "../repositories/building.repository";
import * as stageRepo from "../repositories/stage.repository";
import { CreateBuildingInput, UpdateBuildingInput } from "../validators/building.validator";

// Buildings of a site: add, edit (name, floors, basements) and delete.
// Each building has its own stages (the standard ones are added with it),
// and each of its stages has a row for every floor of the building.

function toDays(date: string): number {
    const [y, m, d] = date.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
}

function fromDays(days: number): string {
    return new Date(days * 86400000).toISOString().slice(0, 10);
}

// The standard stages, spread over the project's dates.
function buildStages(startDate: string, endDate: string): NewStage[] {
    const start = toDays(startDate);
    const span = toDays(endDate) - start;

    return STAGES.map((s, i) => ({
        type: s.type,
        nameEn: s.en,
        nameAr: s.ar,
        isMain: s.main ?? false,
        order: i + 1,
        weight: s.weight,
        startDate: fromDays(start + Math.round(span * s.from)),
        endDate: fromDays(start + Math.round(span * s.to)),
    }));
}

async function getEditableProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    if (!canEdit(user, project)) {
        throw new AppError("You do not have permission to edit this project", 403);
    }
    return project;
}

async function getBuildingOrFail(projectId: string, buildingId: string) {
    const building = await buildingRepo.findBuilding(projectId, buildingId);
    if (!building) throw new AppError("Building not found", 404);
    return building;
}

async function assertNameFree(projectId: string, name: string, exceptBuildingId?: string) {
    if (await buildingRepo.nameTaken(projectId, name, exceptBuildingId)) {
        throw new AppError(`This site already has a building called "${name}"`, 409);
    }
}

// A new building with its standard stages and a row for each floor.
export async function insertBuilding(client: pg.PoolClient, project: Project, data: CreateBuildingInput): Promise<string> {
    const id = await buildingRepo.insertBuilding(client, project.id, data);
    await buildingRepo.insertDefaultStages(client, project.id, id, buildStages(project.start_date, project.end_date));
    await buildingRepo.syncBuildingFloors(client, id);
    return id;
}

export async function createBuilding(user: TokenPayload, projectId: string, data: CreateBuildingInput) {
    const project = await getEditableProject(user, projectId);
    await assertNameFree(projectId, data.name);

    const buildingId = await withTransaction((client) => insertBuilding(client, project, data));
    return getBuildingOrFail(projectId, buildingId);
}

export async function updateBuilding(
    user: TokenPayload, projectId: string, buildingId: string, data: UpdateBuildingInput
) {
    await getEditableProject(user, projectId);
    const building = await getBuildingOrFail(projectId, buildingId);
    if (data.name !== undefined) await assertNameFree(projectId, data.name, buildingId);

    const changed = {
        name: data.name ?? building.name,
        floors: data.floors ?? building.floors,
        basements: data.basements ?? building.basements,
    };

    await withTransaction(async (client) => {
        await stageRepo.lockProjectStages(client, projectId);
        await buildingRepo.updateBuilding(client, buildingId, changed);
        // Adds the new floors; removed floors lose their ticks.
        await buildingRepo.syncBuildingFloors(client, buildingId);
    });
    return getBuildingOrFail(projectId, buildingId);
}

export async function deleteBuilding(user: TokenPayload, projectId: string, buildingId: string) {
    await getEditableProject(user, projectId);
    await getBuildingOrFail(projectId, buildingId);
    if (!(await buildingRepo.deleteBuilding(projectId, buildingId))) {
        throw new AppError("This building has recorded costs, so it can't be deleted. Delete the costs on its stages first.", 409);
    }
}
