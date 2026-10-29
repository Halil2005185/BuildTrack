import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as stageService from "../services/stage.service";
import {
    projectIdParam, stageParams, floorParams, costParams,
    updateStageSchema, floorStatusSchema, createCostSchema,
} from "../validators/stage.validator";

// GET /stages
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json(await stageService.listStages(req.user!, projectId));
});

// PATCH /stages/:stageId
export const update = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId } = stageParams.parse(req.params);
    const data = updateStageSchema.parse(req.body);
    res.json({ stage: await stageService.updateStage(req.user!, projectId, stageId, data) });
});

// PATCH /stages/:stageId/floors/:floorNumber
export const setFloor = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId, floorNumber } = floorParams.parse(req.params);
    const { isDone } = floorStatusSchema.parse(req.body);
    res.json({ stage: await stageService.setFloor(req.user!, projectId, stageId, floorNumber, isDone) });
});

// PATCH /stages/:stageId/floors
export const setAllFloors = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, stageId } = stageParams.parse(req.params);
    const { isDone } = floorStatusSchema.parse(req.body);
    res.json({ stage: await stageService.setAllFloors(req.user!, projectId, stageId, isDone) });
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