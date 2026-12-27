import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as reportService from "../services/report.service";
import {
    photoParams, projectIdParam, reportParams, createReportSchema, updateReportSchema,
} from "../validators/report.validator";

// GET /reports
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json({ reports: await reportService.listReports(req.user!, projectId) });
});

// POST /reports
export const create = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const data = createReportSchema.parse(req.body);
    res.status(201).json({ report: await reportService.createReport(req.user!, projectId, data) });
});

// PATCH /reports/:reportId
export const update = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, reportId } = reportParams.parse(req.params);
    const data = updateReportSchema.parse(req.body);
    res.json({ report: await reportService.updateReport(req.user!, projectId, reportId, data) });
});

// DELETE /reports/:reportId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, reportId } = reportParams.parse(req.params);
    await reportService.deleteReport(req.user!, projectId, reportId);
    res.status(204).send();
});

// POST /reports/:reportId/photos: the body is the JPEG itself
export const addPhoto = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, reportId } = reportParams.parse(req.params);
    res.status(201).json({ id: await reportService.addPhoto(req.user!, projectId, reportId, req.body) });
});

// GET /reports/:reportId/photos/:photoId
export const getPhoto = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, reportId, photoId } = photoParams.parse(req.params);
    const photo = await reportService.getPhoto(req.user!, projectId, reportId, photoId);
    res.set({ "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-cache" });
    res.send(photo);
});

// DELETE /reports/:reportId/photos/:photoId
export const removePhoto = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, reportId, photoId } = photoParams.parse(req.params);
    await reportService.deletePhoto(req.user!, projectId, reportId, photoId);
    res.status(204).end();
});
