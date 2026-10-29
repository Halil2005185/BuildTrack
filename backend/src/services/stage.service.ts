import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { STAGES } from "../constants/stages";
import { StageRow } from "../types/stage.types";
import { getProject, canEdit } from "./project.service";
import * as stageRepo from "../repositories/stage.repository";
import { UpdateStageInput, CreateCostInput } from "../validators/stage.validator";

const BEHIND_BY = 8;


function toDays(date: string): number {
    const [y, m, d] = date.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
}

function todayDays(): number {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
}

function plannedPercent(startDate: string, endDate: string): number {
    const start = toDays(startDate);
    const end = toDays(endDate);
    const today = todayDays();
    if (today <= start) return 0;
    if (today >= end) return 100;
    return Math.round(((today - start) / (end - start)) * 100);
}

function enrichStage(stage: StageRow) {
    const info = STAGES.find((s) => s.type === stage.type);
    const totalFloors = stage.floors.length;
    const doneFloors = stage.floors.filter((f) => f.isDone).length;
    const progress = totalFloors ? Math.round((doneFloors / totalFloors) * 100) : 0;
    const planned = plannedPercent(stage.start_date, stage.end_date);

    let status: "COMPLETE" | "BEHIND" | "ON_TRACK" | "NOT_STARTED";
    if (progress === 100) status = "COMPLETE";
    else if (planned - progress >= BEHIND_BY) status = "BEHIND";
    else if (progress === 0 && planned === 0) status = "NOT_STARTED";
    else status = "ON_TRACK";

    return {
        ...stage,
        nameEn: info?.en ?? stage.type,
        nameAr: info?.ar ?? "",
        doneFloors,
        totalFloors,
        progress,
        planned,
        status,
    };
}

async function getEditableProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    if (!canEdit(user, project)) {
        throw new AppError("You do not have permission to edit this project", 403);
    }
    return project;
}

async function getStageOrFail(projectId: string, stageId: string) {
    const stage = await stageRepo.findStage(projectId, stageId);
    if (!stage) throw new AppError("Stage not found", 404);
    return stage;
}


export async function listStages(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    const stages = (await stageRepo.findStagesByProject(projectId)).map(enrichStage);

    const avg = (key: "progress" | "planned") =>
        stages.length ? +(stages.reduce((sum, s) => sum + s[key], 0) / stages.length).toFixed(1) : 0;

    return {
        stages,
        summary: {
            floors: project.floors,
            overallProgress: avg("progress"),
            plannedProgress: avg("planned"),
            spent: project.spent,
            budget: project.budget,
        },
    };
}

export async function updateStage(user: TokenPayload, projectId: string, stageId: string, data: UpdateStageInput) {
    await getEditableProject(user, projectId);
    const stage = await getStageOrFail(projectId, stageId);

    const startDate = data.startDate ?? stage.start_date;
    const endDate = data.endDate ?? stage.end_date;
    if (endDate < startDate) throw new AppError("End date must be after start date", 400);

    await stageRepo.updateStageDates(stageId, startDate, endDate);
    return enrichStage((await stageRepo.findStage(projectId, stageId))!);
}


export async function setFloor(
    user: TokenPayload, projectId: string, stageId: string, floorNumber: number, isDone: boolean
) {
    const project = await getEditableProject(user, projectId);
    await getStageOrFail(projectId, stageId);

    if (floorNumber > project.floors) {
        throw new AppError(`This project has only ${project.floors} floors`, 404);
    }

    await stageRepo.setFloorStatus(stageId, floorNumber, isDone, user.userId);
    return enrichStage((await stageRepo.findStage(projectId, stageId))!);
}

export async function setAllFloors(user: TokenPayload, projectId: string, stageId: string, isDone: boolean) {
    await getEditableProject(user, projectId);
    await getStageOrFail(projectId, stageId);
    await stageRepo.setAllFloorsStatus(stageId, isDone, user.userId);
    return enrichStage((await stageRepo.findStage(projectId, stageId))!);
}


export async function listCosts(user: TokenPayload, projectId: string, stageId: string) {
    await getProject(user, projectId);
    const stage = await getStageOrFail(projectId, stageId);
    const costs = await stageRepo.findCostsByStage(stageId);
    return { costs, total: stage.spent };
}

export async function addCost(user: TokenPayload, projectId: string, stageId: string, data: CreateCostInput) {
    await getEditableProject(user, projectId);
    await getStageOrFail(projectId, stageId);
    const cost = await stageRepo.insertCost(stageId, data, user.userId);
    const stage = (await stageRepo.findStage(projectId, stageId))!;
    return { cost, stageSpent: stage.spent };
}

export async function removeCost(user: TokenPayload, projectId: string, stageId: string, costId: string) {
    await getEditableProject(user, projectId);
    await getStageOrFail(projectId, stageId);
    const deleted = await stageRepo.deleteCost(stageId, costId);
    if (!deleted) throw new AppError("Cost not found", 404);
    const stage = (await stageRepo.findStage(projectId, stageId))!;
    return { stageSpent: stage.spent };
}