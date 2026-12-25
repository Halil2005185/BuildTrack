import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { Report } from "../types/report.types";
import { getProject, canWriteReports } from "./project.service";
import * as reportRepo from "../repositories/report.repository";
import { CreateReportInput, UpdateReportInput } from "../validators/report.validator";

function enrichReport(report: Report) {
    return {
        ...report,
        // "Tower A · Concrete", or "General" when the report is not about one stage
        stageNameEn: report.stage_name_en ? `${report.stage_building} · ${report.stage_name_en}` : "General",
        stageNameAr: report.stage_name_ar ?? "عام",
    };
}

async function checkStage(projectId: string, stageId?: string | null) {
    if (!stageId) return;
    const ok = await reportRepo.stageBelongsToProject(projectId, stageId);
    if (!ok) throw new AppError("This stage does not belong to the project", 400);
}

async function getOwnReport(user: TokenPayload, projectId: string, reportId: string) {
    await getProject(user, projectId);   
    const report = await reportRepo.findReport(projectId, reportId);
    if (!report) throw new AppError("Report not found", 404);

    if (user.role !== "COMPANY_ADMIN" && report.author_id !== user.userId) {
        throw new AppError("Only the author can change this report", 403);
    }
    return report;
}


export async function listReports(user: TokenPayload, projectId: string) {
    await getProject(user, projectId);
    const reports = await reportRepo.findReportsByProject(projectId);
    return reports.map(enrichReport);
}

export async function createReport(user: TokenPayload, projectId: string, data: CreateReportInput) {
    const project = await getProject(user, projectId);
    if (!canWriteReports(user, project)) {
        throw new AppError("You do not have permission to write reports for this project", 403);
    }

    await checkStage(projectId, data.stageId);

    const id = await reportRepo.insertReport(projectId, user.userId, data);
    return enrichReport((await reportRepo.findReport(projectId, id))!);
}

export async function updateReport(
    user: TokenPayload, projectId: string, reportId: string, data: UpdateReportInput
) {
    await getOwnReport(user, projectId, reportId);
    await checkStage(projectId, data.stageId);

    await reportRepo.updateReport(reportId, data);
    return enrichReport((await reportRepo.findReport(projectId, reportId))!);
}

export async function deleteReport(user: TokenPayload, projectId: string, reportId: string) {
    await getOwnReport(user, projectId, reportId);
    await reportRepo.deleteReport(reportId);
}