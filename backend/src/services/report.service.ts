import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { checkNotFuture, dateIn } from "../utils/time";
import { Report } from "../types/report.types";
import { getProject, canWriteReports } from "./project.service";
import * as reportRepo from "../repositories/report.repository";
import { CreateReportInput, ReportsQuery, UpdateReportInput } from "../validators/report.validator";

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
    const project = await getProject(user, projectId);
    const report = await reportRepo.findReport(projectId, reportId);
    if (!report) throw new AppError("Report not found", 404);

    if (user.role !== "COMPANY_ADMIN" && report.author_id !== user.userId) {
        throw new AppError("Only the author can change this report", 403);
    }
    return { ...report, time_zone: project.time_zone };
}


export async function listReports(user: TokenPayload, projectId: string, query: ReportsQuery) {
    await getProject(user, projectId);
    const [{ reports, total }, filters] = await Promise.all([reportRepo.findReports(projectId, query), reportRepo.findReportFilters(projectId)]);
    return { reports: reports.map(enrichReport), total, ...filters };
}

/** For the PDF report. */
export async function listReportsBetween(user: TokenPayload, projectId: string, from: string, to: string) {
    await getProject(user, projectId);
    return (await reportRepo.findReportsBetween(projectId, from, to)).map(enrichReport);
}

export async function createReport(user: TokenPayload, projectId: string, data: CreateReportInput) {
    const project = await getProject(user, projectId);
    if (!canWriteReports(user, project)) {
        throw new AppError("You do not have permission to write reports for this project", 403);
    }

    await checkStage(projectId, data.stageId);
    checkNotFuture(project.time_zone, data.reportDate);

    const id = await reportRepo.insertReport(projectId, user.userId, { ...data, reportDate: data.reportDate ?? dateIn(project.time_zone) });
    return enrichReport((await reportRepo.findReport(projectId, id))!);
}

export async function updateReport(
    user: TokenPayload, projectId: string, reportId: string, data: UpdateReportInput
) {
    const { time_zone } = await getOwnReport(user, projectId, reportId);
    await checkStage(projectId, data.stageId);
    checkNotFuture(time_zone, data.reportDate);

    await reportRepo.updateReport(reportId, data);
    return enrichReport((await reportRepo.findReport(projectId, reportId))!);
}

export async function deleteReport(user: TokenPayload, projectId: string, reportId: string) {
    await getOwnReport(user, projectId, reportId);
    await reportRepo.deleteReport(reportId);
}

// ----- Photos -----

const MAX_PHOTOS = 10;

/** Only who may change the report adds or deletes its photos. */
export async function addPhoto(user: TokenPayload, projectId: string, reportId: string, photo: unknown) {
    await getOwnReport(user, projectId, reportId);
    if (!Buffer.isBuffer(photo) || photo.length < 4 || photo.readUIntBE(0, 3) !== 0xffd8ff) throw new AppError("This is not a JPEG photo", 422);
    const id = await reportRepo.insertPhoto(reportId, photo, MAX_PHOTOS);
    if (!id) throw new AppError(`A report has ${MAX_PHOTOS} photos at most`, 400);
    return id;
}

export async function getPhoto(user: TokenPayload, projectId: string, reportId: string, photoId: string) {
    await getProject(user, projectId);
    const photo = await reportRepo.findPhoto(projectId, reportId, photoId);
    if (!photo) throw new AppError("Photo not found", 404);
    return photo;
}

export async function deletePhoto(user: TokenPayload, projectId: string, reportId: string, photoId: string) {
    await getOwnReport(user, projectId, reportId);
    if (!(await reportRepo.deletePhoto(reportId, photoId))) throw new AppError("Photo not found", 404);
}
