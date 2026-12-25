import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as designService from "../services/design.service";
import { buildingParams } from "../validators/building.validator";
import { projectIdParam } from "../validators/stage.validator";
import { uploadDesignQuery } from "../validators/model.validator";

// GET /projects/:projectId/designs: which buildings have a GLB file
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json({ designs: await designService.listDesigns(req.user!, projectId) });
});

// GET /projects/:projectId/designs/:buildingId: the GLB file
export const download = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, buildingId } = buildingParams.parse(req.params);
    const data = await designService.getDesignData(req.user!, projectId, buildingId);
    res.set({ "Content-Type": "model/gltf-binary", "Cache-Control": "private, no-cache" });
    res.send(data);
});

// PUT /projects/:projectId/designs/:buildingId?fileName=tower.glb: the body is the GLB file itself
export const upload = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, buildingId } = buildingParams.parse(req.params);
    const { fileName } = uploadDesignQuery.parse(req.query);
    res.json({ design: await designService.uploadDesign(req.user!, projectId, buildingId, fileName, req) });
});

// DELETE /projects/:projectId/designs/:buildingId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, buildingId } = buildingParams.parse(req.params);
    await designService.deleteDesign(req.user!, projectId, buildingId);
    res.status(204).end();
});
