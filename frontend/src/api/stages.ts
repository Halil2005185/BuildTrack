import { api } from "./client";
import type {
    Stage, StagesSummary, StageCost, UpdateStageInput, CreateCostInput,
} from "../types/stage";

const base = (projectId: string) => `/projects/${projectId}/stages`;

// GET /stages
export async function getStages(projectId: string) {
    const res = await api.get<{ stages: Stage[]; summary: StagesSummary }>(base(projectId));
    return res.data;
}

// PATCH /stages/:stageId: تعديل التواريخ
export async function updateStage(projectId: string, stageId: string, data: UpdateStageInput) {
    const res = await api.patch<{ stage: Stage }>(`${base(projectId)}/${stageId}`, data);
    return res.data.stage;
}

// PATCH /stages/:stageId/floors/:floorNumber: طابق واحد
export async function setFloor(projectId: string, stageId: string, floorNumber: number, isDone: boolean) {
    const res = await api.patch<{ stage: Stage }>(
        `${base(projectId)}/${stageId}/floors/${floorNumber}`, { isDone }
    );
    return res.data.stage;
}

// PATCH /stages/:stageId/floors: كل الطوابق
export async function setAllFloors(projectId: string, stageId: string, isDone: boolean) {
    const res = await api.patch<{ stage: Stage }>(`${base(projectId)}/${stageId}/floors`, { isDone });
    return res.data.stage;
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