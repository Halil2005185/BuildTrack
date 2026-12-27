import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as attendanceService from "../services/attendance.service";
import { attendanceQuery, byHandSchema, codeParam, recordParams, scanSchema, workHoursSchema } from "../validators/attendance.validator";
import { pageQuery } from "../validators/page.validator";
import { projectIdParam } from "../validators/stage.validator";

// GET /projects/:projectId/attendance?day=2026-12-25&show=late&search=&page=&size=
export const getDay = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json(await attendanceService.getDay(req.user!, projectId, attendanceQuery.parse(req.query)));
});

// GET /projects/:projectId/attendance/ids?day=&search=&show=
export const getDayIds = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json({ ids: await attendanceService.getDayIds(req.user!, projectId, attendanceQuery.parse(req.query)) });
});

// POST /projects/:projectId/attendance/code: make (or replace) today's QR code
export const createCode = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.status(201).json({ code: await attendanceService.createCode(req.user!, projectId) });
});

// PUT /projects/:projectId/attendance/hours { workStart, workEnd }
export const setWorkHours = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    await attendanceService.setWorkHours(req.user!, projectId, workHoursSchema.parse(req.body));
    res.status(204).end();
});

// PUT /projects/:projectId/attendance/records { day, workerIds, periods: [{ checkIn, checkOut }] }: written by hand
export const saveByHand = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    await attendanceService.saveByHand(req.user!, projectId, byHandSchema.parse(req.body));
    res.status(204).end();
});

// GET /projects/:projectId/attendance/at-work: how many are at work now
export const getAtWork = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json({ count: await attendanceService.countAtWork(req.user!, projectId) });
});

// DELETE /projects/:projectId/attendance/:recordId: the whole day of that person
export const removeRecord = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, recordId } = recordParams.parse(req.params);
    await attendanceService.deleteRecord(req.user!, projectId, recordId);
    res.status(204).end();
});

// GET /projects/:projectId/attendance/me: the worker's own days
export const listMine = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json(await attendanceService.listMyRecords(req.user!, projectId, pageQuery.parse(req.query)));
});

// GET /attendance/:code: the page that a scanned QR code opens
export const openCode = asyncHandler(async (req: Request, res: Response) => {
    const { code } = codeParam.parse(req.params);
    res.json(await attendanceService.openCode(req.user!, code));
});

// POST /attendance/:code { action: "in" | "out" }
export const scan = asyncHandler(async (req: Request, res: Response) => {
    const { code } = codeParam.parse(req.params);
    const { action } = scanSchema.parse(req.body);
    res.json(await attendanceService.scan(req.user!, code, action));
});
