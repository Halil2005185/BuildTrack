import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as modelService from "../services/model.service";
import { buildingParams } from "../validators/building.validator";
import { projectIdParam } from "../validators/stage.validator";
import { uploadModelQuery } from "../validators/model.validator";

// GET /projects/:projectId/models: which buildings have a model
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json({ models: await modelService.listModels(req.user!, projectId) });
});

// GET /projects/:projectId/models/:buildingId: the model file (the browser unzips it)
export const download = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, buildingId } = buildingParams.parse(req.params);
    const data = await modelService.getModelData(req.user!, projectId, buildingId);
    res.set({ "Content-Type": "application/octet-stream", "Content-Encoding": "gzip", "Cache-Control": "private, no-cache" });
    res.send(data);
});

// POST /projects/:projectId/models?fileName=site.ifc: adds the buildings found in the file to the site
export const importBuildings = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const { fileName } = uploadModelQuery.parse(req.query);
    res.status(201).json({ buildings: await modelService.importBuildings(req.user!, projectId, fileName, req) });
});

// PUT /projects/:projectId/models/:buildingId?fileName=house.ifc: the body is the IFC file itself
export const upload = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, buildingId } = buildingParams.parse(req.params);
    const { fileName } = uploadModelQuery.parse(req.query);
    res.json({ model: await modelService.uploadModel(req.user!, projectId, buildingId, fileName, req) });
});

// DELETE /projects/:projectId/models/:buildingId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, buildingId } = buildingParams.parse(req.params);
    await modelService.deleteModel(req.user!, projectId, buildingId);
    res.status(204).end();
});
