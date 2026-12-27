import { mkdtemp, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { Readable } from "stream";
import { AppError } from "../utils/AppError";
import { receiveFile } from "../utils/receiveFile";
import { readPlanToken, signPlanToken, TokenPayload } from "../utils/jwt";
import { canEdit, getProject } from "./project.service";
import * as planRepo from "../repositories/plan.repository";

const MAX_FILE_MB = 50;

export async function listPlans(user: TokenPayload, projectId: string) {
    await getProject(user, projectId);
    return planRepo.findPlans(projectId);
}

async function checkCanEdit(user: TokenPayload, projectId: string) {
    if (!canEdit(user, await getProject(user, projectId))) throw new AppError("You do not have permission to change the plans of this project", 403);
}

export async function uploadPlan(user: TokenPayload, projectId: string, name: string, body: Readable) {
    await checkCanEdit(user, projectId);
    const folder = await mkdtemp(path.join(tmpdir(), "buildtrack-plan-"));
    try {
        const file = path.join(folder, "plan.pdf");
        await receiveFile(body, file, MAX_FILE_MB);
        const data = await readFile(file);
        // Some programs write a few bytes before the start of the PDF.
        if (!data.subarray(0, 1024).includes("%PDF-")) throw new AppError("This is not a PDF file", 422);
        const id = await planRepo.insertPlan(projectId, name, data, user.userId);
        return (await planRepo.findPlan(projectId, id))!;
    } finally {
        await rm(folder, { recursive: true, force: true });
    }
}

export async function deletePlan(user: TokenPayload, projectId: string, planId: string) {
    await checkCanEdit(user, projectId);
    if (!(await planRepo.deletePlan(projectId, planId))) throw new AppError("Plan not found", 404);
}

/** A key that opens this one file for a few minutes: the PDF viewer of a phone can't send the login. */
export async function createPlanKey(user: TokenPayload, projectId: string, planId: string) {
    await getProject(user, projectId);
    if (!(await planRepo.findPlan(projectId, planId))) throw new AppError("Plan not found", 404);
    return signPlanToken(planId);
}

export async function openPlan(key: string) {
    const planId = readPlanToken(key);
    const file = planId && (await planRepo.findPlanFile(planId));
    if (!file) throw new AppError("This link no longer works. Open the plan again from the Plans page.", 404);
    return file;
}
