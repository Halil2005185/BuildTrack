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

// The floor-order rules only look at the stages of the same building.
function rulesFor(all: StageRow[], stage: StageRow): RuleStage[] {
    return all.filter((s) => s.building_id === stage.building_id).map(toRule);
}

// `all` = every stage of the project, needed to work out which floors are locked.
function enrichStage(stage: StageRow, all: StageRow[]) {
    const rules = rulesFor(all, stage);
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
        // "Tower A · Concrete" or "Site · Fence": used where stages of all buildings are listed together.
        fullName: `${stage.building_name ?? "Site"} · ${stage.name_en}`,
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

async function assertNameFree(projectId: string, buildingId: string | null, nameEn: string, exceptStageId?: string) {
    if (await stageRepo.nameTaken(projectId, buildingId, nameEn, exceptStageId)) {
        const place = buildingId ? "This building" : "The site stages";
        throw new AppError(`${place} already has a stage called "${nameEn}"`, 409);
    }
}

// A stage of a building (buildingId), or a site stage (no buildingId).
export async function createStage(user: TokenPayload, projectId: string, data: CreateStageInput) {
    await getEditableProject(user, projectId);
    const buildingId = data.buildingId ?? null;
    if (buildingId && !(await buildingRepo.findBuilding(projectId, buildingId))) {
        throw new AppError("Building not found", 404);
    }
    await assertNameFree(projectId, buildingId, data.nameEn);

    const stageId = await withTransaction((client) => stageRepo.insertStage(client, projectId, buildingId, data));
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
    if (data.nameEn !== undefined) await assertNameFree(projectId, stage.building_id, nameEn, stageId);

    await stageRepo.updateStage(stageId, {
        nameEn,
        nameAr: data.nameAr ?? stage.name_ar,
        isMain: data.isMain ?? stage.is_main,
        startDate,
        endDate,
    });
    return loadStage(projectId, stageId);
}

// Drag and drop: saves the new order of one building's stages (or of the site stages).
export async function reorderStages(user: TokenPayload, projectId: string, stageIds: string[]) {
    await getEditableProject(user, projectId);

    // The list must contain every stage of that building exactly once.
    const all = await stageRepo.findStagesByProject(projectId);
    const first = all.find((s) => s.id === stageIds[0]);
    if (!first) throw new AppError("Stage not found", 404);
    const stages = all.filter((s) => s.building_id === first.building_id);
    const sameStages =
        stageIds.length === stages.length &&
        new Set(stageIds).size === stageIds.length &&
        stages.every((s) => stageIds.includes(s.id));
    if (!sameStages) {
        throw new AppError("The list must contain every stage of this building exactly once", 400);
    }

    await withTransaction((client) => stageRepo.setStageOrder(client, projectId, stageIds));
}

export async function deleteStage(user: TokenPayload, projectId: string, stageId: string) {
    await getEditableProject(user, projectId);
    await getStageOrFail(projectId, stageId);
    const deleted = await withTransaction((client) => stageRepo.deleteStage(client, projectId, stageId));
    if (!deleted) throw new AppError("Stage not found", 404);
}


// Ticks / unticks one floor of the stage's building. A site stage has one row: level 0.
export async function setFloor(
    user: TokenPayload, projectId: string, stageId: string, floorNumber: number, isDone: boolean
) {
    await getWorkableProject(user, projectId);

    await withTransaction(async (client) => {
        await stageRepo.lockProjectStages(client, projectId);
        const rows = await stageRepo.findStagesByProject(projectId, client);
        const row = rows.find((r) => r.id === stageId);
        if (!row) throw new AppError("Stage not found", 404);
        const rules = rulesFor(rows, row);
        const stage = rules.find((r) => r.id === stageId)!;

        const buildingId = row.building_id;
        if (stage.isSite) floorNumber = 0;

        const current = stage.floors.find((f) => f.floor === floorNumber);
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
export async function setAllFloors(user: TokenPayload, projectId: string, stageId: string, isDone: boolean) {
    await getWorkableProject(user, projectId);

    const result = await withTransaction(async (client) => {
        await stageRepo.lockProjectStages(client, projectId);
        const rows = await stageRepo.findStagesByProject(projectId, client);
        const row = rows.find((r) => r.id === stageId);
        if (!row) throw new AppError("Stage not found", 404);

        const plan = planSetAll(rulesFor(rows, row), stageId, isDone);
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