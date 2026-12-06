import { withTransaction } from "../config/db";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { getProject, canEdit } from "./project.service";
import * as buildingRepo from "../repositories/building.repository";
import * as stageRepo from "../repositories/stage.repository";
import { CreateBuildingInput, UpdateBuildingInput } from "../validators/building.validator";

// Buildings of a site: add, edit (name, floors, basements) and delete.
// Every building gets a row for each floor in every stage (site stages excluded).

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

export async function createBuilding(user: TokenPayload, projectId: string, data: CreateBuildingInput) {
    await getEditableProject(user, projectId);
    await assertNameFree(projectId, data.name);

    const buildingId = await withTransaction(async (client) => {
        await stageRepo.lockProjectStages(client, projectId);
        const id = await buildingRepo.insertBuilding(client, projectId, data);
        await buildingRepo.syncBuildingFloors(client, id);
        return id;
    });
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

    const buildings = await buildingRepo.findBuildings(projectId);
    if (buildings.length === 1) {
        throw new AppError("A site needs at least one building", 400);
    }
    await buildingRepo.deleteBuilding(projectId, buildingId);
}
