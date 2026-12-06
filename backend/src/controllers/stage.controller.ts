import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as stageService from "../services/stage.service";
import {
    projectIdParam, stageParams, floorParams, costParams,
    createStageSchema, updateStageSchema, reorderStagesSchema, floorStatusSchema, createCostSchema,
} from "../validators/stage.validator";

// GET /stages
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json(await stageService.listStages(req.user!, projectId));
});

// POST /stages: add a custom stage at the end
export const create = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const data = createStageSchema.parse(req.body);
    res.status(201).json({ stage: await stageService.createStage(req.user!, projectId, data) });
});

// PATCH /stages/order: { stageIds: [...] } in the new order (drag and drop)
export const reorder = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const { stageIds } = reorderStagesSchema.parse(req.body);
    await stageService.reorderStages(req.user!, projectId, stageIds);
    res.status(204).end();
});

// DELETE /stages/:stageId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId } = stageParams.parse(req.params);
    await stageService.deleteStage(req.user!, projectId, stageId);
    res.status(204).end();
});

// PATCH /stages/:stageId
export const update = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId } = stageParams.parse(req.params);
    const data = updateStageSchema.parse(req.body);
    res.json({ stage: await stageService.updateStage(req.user!, projectId, stageId, data) });
});

// PATCH /stages/:stageId/floors/:floorNumber   { isDone, buildingId }
export const setFloor = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId, floorNumber } = floorParams.parse(req.params);
    const { isDone, buildingId } = floorStatusSchema.parse(req.body);
    res.json({ stage: await stageService.setFloor(req.user!, projectId, stageId, buildingId ?? null, floorNumber, isDone) });
});

// PATCH /stages/:stageId/floors   { isDone, buildingId? }  (mark all / clear)
export const setAllFloors = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId } = stageParams.parse(req.params);
    const { isDone, buildingId } = floorStatusSchema.parse(req.body);
    res.json(await stageService.setAllFloors(req.user!, projectId, stageId, isDone, buildingId));
});

// GET /stages/:stageId/costs
export const listCosts = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId } = stageParams.parse(req.params);
    res.json(await stageService.listCosts(req.user!, projectId, stageId));
});

// POST /stages/:stageId/costs
export const addCost = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId } = stageParams.parse(req.params);
    const data = createCostSchema.parse(req.body);
    res.status(201).json(await stageService.addCost(req.user!, projectId, stageId, data));
});

// DELETE /stages/:stageId/costs/:costId
export const removeCost = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId, costId } = costParams.parse(req.params);
    res.json(await stageService.removeCost(req.user!, projectId, stageId, costId));
});