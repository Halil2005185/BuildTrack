import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { withTransaction } from "../config/db";
import { StageRow } from "../types/stage.types";
import { RuleStage, levelName, lockReason, planSetAll, whyCannotCheck, whyCannotUncheck } from "./floorRules";
import { getProject, canEdit, canRecordWork } from "./project.service";
import * as stageRepo from "../repositories/stage.repository";
import * as buildingRepo from "../repositories/building.repository";
import { CreateStageInput, UpdateStageInput, CreateCostInput } from "../validators/stage.validator";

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

function toRule(stage: StageRow): RuleStage {
    return {
        id: stage.id,
        name: stage.name_en,
        isMain: stage.is_main,
        isSite: stage.is_site,
        stageOrder: stage.stage_order,
        floors: stage.floors,
    };
}

// `all` = every stage of the project, needed to work out which floors are locked.
function enrichStage(stage: StageRow, all: StageRow[]) {
    const rules = all.map(toRule);
    const rule = rules.find((r) => r.id === stage.id)!;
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
        floors: stage.floors.map((f) => ({ ...f, lockedReason: lockReason(rules, rule, f.buildingId, f.floor) })),
        nameEn: stage.name_en,
        nameAr: stage.name_ar,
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

// One stage, with lock info (which needs the project's other stages).
async function loadStage(projectId: string, stageId: string) {
    const rows = await stageRepo.findStagesByProject(projectId);
    const stage = rows.find((r) => r.id === stageId);
    if (!stage) throw new AppError("Stage not found", 404);
    return enrichStage(stage, rows);
}

// For ticking floors and adding costs: the engineer or one of their employees.
async function getWorkableProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    if (!canRecordWork(user, project)) {
        throw new AppError("You do not have permission to record work on this project", 403);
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
    const rows = await stageRepo.findStagesByProject(projectId);
    const stages = rows.map((row) => enrichStage(row, rows));
    const buildings = await buildingRepo.findBuildings(projectId);

    const avg = (key: "progress" | "planned") =>
        stages.length ? +(stages.reduce((sum, s) => sum + s[key], 0) / stages.length).toFixed(1) : 0;

    return {
        stages,
        buildings,
        summary: {
            floors: project.floors,
            buildings: project.buildings,
            overallProgress: avg("progress"),
            plannedProgress: avg("planned"),
            spent: project.spent,
            budget: project.budget,
        },
    };
}

async function assertNameFree(projectId: string, nameEn: string, exceptStageId?: string) {
    if (await stageRepo.nameTaken(projectId, nameEn, exceptStageId)) {
        throw new AppError(`This project already has a stage called "${nameEn}"`, 409);
    }
}

export async function createStage(user: TokenPayload, projectId: string, data: CreateStageInput) {
    await getEditableProject(user, projectId);
    await assertNameFree(projectId, data.nameEn);

    const stageId = await withTransaction((client) => stageRepo.insertStage(client, projectId, data));
    return loadStage(projectId, stageId);
}

export async function updateStage(user: TokenPayload, projectId: string, stageId: string, data: UpdateStageInput) {
    await getEditableProject(user, projectId);
    const stage = await getStageOrFail(projectId, stageId);

    const startDate = data.startDate ?? stage.start_date;
    const endDate = data.endDate ?? stage.end_date;
    if (endDate < startDate) throw new AppError("End date must be after start date", 400);

    if (stage.is_site && data.isMain) throw new AppError("A site stage can't be a main stage", 400);

    const nameEn = data.nameEn ?? stage.name_en;
    if (data.nameEn !== undefined) await assertNameFree(projectId, nameEn, stageId);

    await stageRepo.updateStage(stageId, {
        nameEn,
        nameAr: data.nameAr ?? stage.name_ar,
        isMain: data.isMain ?? stage.is_main,
        startDate,
        endDate,
    });
    return loadStage(projectId, stageId);
}

// Drag and drop: saves the new order of all the project's stages.
export async function reorderStages(user: TokenPayload, projectId: string, stageIds: string[]) {
    await getEditableProject(user, projectId);

    // The list must contain every stage of the project exactly once.
    const stages = await stageRepo.findStagesByProject(projectId);
    const sameStages =
        stageIds.length === stages.length &&
        new Set(stageIds).size === stageIds.length &&
        stages.every((s) => stageIds.includes(s.id));
    if (!sameStages) {
        throw new AppError("The list must contain every stage of this project exactly once", 400);
    }

    await withTransaction((client) => stageRepo.setStageOrder(client, projectId, stageIds));
}

export async function deleteStage(user: TokenPayload, projectId: string, stageId: string) {
    await getEditableProject(user, projectId);
    await getStageOrFail(projectId, stageId);
    const deleted = await withTransaction((client) => stageRepo.deleteStage(client, projectId, stageId));
    if (!deleted) throw new AppError("Stage not found", 404);
}


// Ticks / unticks one floor of one building. A site stage has one row: no building, level 0.
export async function setFloor(
    user: TokenPayload, projectId: string, stageId: string,
    buildingId: string | null, floorNumber: number, isDone: boolean
) {
    await getWorkableProject(user, projectId);

    await withTransaction(async (client) => {
        await stageRepo.lockProjectStages(client, projectId);
        const rules = (await stageRepo.findStagesByProject(projectId, client)).map(toRule);
        const stage = rules.find((r) => r.id === stageId);
        if (!stage) throw new AppError("Stage not found", 404);

        if (stage.isSite) {
            buildingId = null;
            floorNumber = 0;
        } else if (!buildingId) {
            throw new AppError("Choose the building (buildingId)", 400);
        }

        const current = stage.floors.find((f) => f.buildingId === buildingId && f.floor === floorNumber);
        if (!current) throw new AppError("This building has no such floor", 404);
        if (current.isDone === isDone) return;   // nothing to change

        const reason = isDone
            ? whyCannotCheck(rules, stage, buildingId, floorNumber)
            : whyCannotUncheck(rules, stage, buildingId, floorNumber);
        if (reason) throw new AppError(`${stage.name}, ${levelName(floorNumber)}: ${reason}`, 409);

        await stageRepo.setFloorsStatus(client, stageId, [{ buildingId, floor: floorNumber }], isDone, user.userId);
    });
    return loadStage(projectId, stageId);
}

// Mark all finished / Clear: changes every floor the rules allow, and reports how many were skipped.
// buildingId: only that building, or undefined for every building.
export async function setAllFloors(
    user: TokenPayload, projectId: string, stageId: string, isDone: boolean, buildingId?: string
) {
    await getWorkableProject(user, projectId);

    const result = await withTransaction(async (client) => {
        await stageRepo.lockProjectStages(client, projectId);
        const rules = (await stageRepo.findStagesByProject(projectId, client)).map(toRule);
        if (!rules.some((r) => r.id === stageId)) throw new AppError("Stage not found", 404);

        const plan = planSetAll(rules, stageId, isDone, buildingId);
        await stageRepo.setFloorsStatus(client, stageId, plan.floors, isDone, user.userId);
        return { changed: plan.floors.length, skipped: plan.skipped };
    });
    return { stage: await loadStage(projectId, stageId), ...result };
}


export async function listCosts(user: TokenPayload, projectId: string, stageId: string) {
    await getProject(user, projectId);
    const stage = await getStageOrFail(projectId, stageId);
    const costs = await stageRepo.findCostsByStage(stageId);
    return { costs, total: stage.spent };
}

export async function addCost(user: TokenPayload, projectId: string, stageId: string, data: CreateCostInput) {
    await getWorkableProject(user, projectId);
    await getStageOrFail(projectId, stageId);
    const cost = await stageRepo.insertCost(stageId, data, user.userId);
    const stage = (await stageRepo.findStage(projectId, stageId))!;
    return { cost, stageSpent: stage.spent };
}

export async function removeCost(user: TokenPayload, projectId: string, stageId: string, costId: string) {
    await getWorkableProject(user, projectId);
    await getStageOrFail(projectId, stageId);
    const deleted = await stageRepo.deleteCost(stageId, costId);
    if (!deleted) throw new AppError("Cost not found", 404);
    const stage = (await stageRepo.findStage(projectId, stageId))!;
    return { stageSpent: stage.spent };
}