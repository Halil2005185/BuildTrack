import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as reportService from "../services/report.service";
import {
    projectIdParam, reportParams, createReportSchema, updateReportSchema,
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