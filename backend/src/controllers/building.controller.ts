import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as buildingService from "../services/building.service";
import { projectIdParam } from "../validators/stage.validator";
import { buildingParams, createBuildingSchema, updateBuildingSchema } from "../validators/building.validator";

// POST /projects/:projectId/buildings
export const create = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const data = createBuildingSchema.parse(req.body);
    res.status(201).json({ building: await buildingService.createBuilding(req.user!, projectId, data) });
});

// PATCH /projects/:projectId/buildings/:buildingId
export const update = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, buildingId } = buildingParams.parse(req.params);
    const data = updateBuildingSchema.parse(req.body);
    res.json({ building: await buildingService.updateBuilding(req.user!, projectId, buildingId, data) });
});

// DELETE /projects/:projectId/buildings/:buildingId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, buildingId } = buildingParams.parse(req.params);
    await buildingService.deleteBuilding(req.user!, projectId, buildingId);
    res.status(204).end();
});
