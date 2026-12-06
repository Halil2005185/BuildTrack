import { api } from "./client";
import type {
    Stage, StagesSummary, Building, BuildingInput, StageCost, CreateStageInput, UpdateStageInput, CreateCostInput,
} from "../types/stage";

const base = (projectId: string) => `/projects/${projectId}/stages`;

// GET /stages
export async function getStages(projectId: string) {
    const res = await api.get<{ stages: Stage[]; buildings: Building[]; summary: StagesSummary }>(base(projectId));
    return res.data;
}

// POST /stages: إضافة مرحلة جديدة في آخر القائمة
export async function createStage(projectId: string, data: CreateStageInput) {
    const res = await api.post<{ stage: Stage }>(base(projectId), data);
    return res.data.stage;
}

// DELETE /stages/:stageId
export async function deleteStage(projectId: string, stageId: string) {
    await api.delete(`${base(projectId)}/${stageId}`);
}

// PATCH /stages/order: حفظ الترتيب الجديد بعد السحب والإفلات
export async function reorderStages(projectId: string, stageIds: string[]) {
    await api.patch(`${base(projectId)}/order`, { stageIds });
}

// PATCH /stages/:stageId: تعديل الاسم والتواريخ
export async function updateStage(projectId: string, stageId: string, data: UpdateStageInput) {
    const res = await api.patch<{ stage: Stage }>(`${base(projectId)}/${stageId}`, data);
    return res.data.stage;
}

// PATCH /stages/:stageId/floors/:floorNumber: one floor of one building
// (a site stage has no building: buildingId null, floor 0)
export async function setFloor(
    projectId: string, stageId: string, buildingId: string | null, floorNumber: number, isDone: boolean
) {
    const res = await api.patch<{ stage: Stage }>(
        `${base(projectId)}/${stageId}/floors/${floorNumber}`, { isDone, buildingId: buildingId ?? undefined }
    );
    return res.data.stage;
}

// PATCH /stages/:stageId/floors: every floor of the building that the floor-order rules allow
export async function setAllFloors(projectId: string, stageId: string, buildingId: string | null, isDone: boolean) {
    const res = await api.patch<{ stage: Stage; changed: number; skipped: number }>(
        `${base(projectId)}/${stageId}/floors`, { isDone, buildingId: buildingId ?? undefined }
    );
    return res.data;
}

// Buildings of the site
const buildingsBase = (projectId: string) => `/projects/${projectId}/buildings`;

export async function createBuilding(projectId: string, data: BuildingInput) {
    const res = await api.post<{ building: Building }>(buildingsBase(projectId), data);
    return res.data.building;
}

export async function updateBuilding(projectId: string, buildingId: string, data: BuildingInput) {
    const res = await api.patch<{ building: Building }>(`${buildingsBase(projectId)}/${buildingId}`, data);
    return res.data.building;
}

export async function deleteBuilding(projectId: string, buildingId: string) {
    await api.delete(`${buildingsBase(projectId)}/${buildingId}`);
}

// GET /stages/:stageId/costs
export async function getStageCosts(projectId: string, stageId: string) {
    const res = await api.get<{ costs: StageCost[]; total: number }>(`${base(projectId)}/${stageId}/costs`);
    return res.data;
}

// POST /stages/:stageId/costs
export async function addCost(projectId: string, stageId: string, data: CreateCostInput) {
    const res = await api.post<{ cost: StageCost; stageSpent: number }>(
        `${base(projectId)}/${stageId}/costs`, data
    );
    return res.data;
}

// DELETE /stages/:stageId/costs/:costId
export async function deleteCost(projectId: string, stageId: string, costId: string) {
    const res = await api.delete<{ stageSpent: number }>(`${base(projectId)}/${stageId}/costs/${costId}`);
    return res.data;
}