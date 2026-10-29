import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as itemService from "../services/costItem.service";
import {
    createItemSchema, updateItemSchema, projectIdParam, itemParams,
} from "../validators/costItem.validator";

// GET /api/projects/:projectId/items
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json(await itemService.listItems(req.user!, projectId));
});

// POST /api/projects/:projectId/items
export const create = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const data = createItemSchema.parse(req.body);
    res.status(201).json(await itemService.addItem(req.user!, projectId, data));
});

// PATCH /api/projects/:projectId/items/:itemId
export const update = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, itemId } = itemParams.parse(req.params);
    const data = updateItemSchema.parse(req.body);
    res.json(await itemService.editItem(req.user!, projectId, itemId, data));
});

// DELETE /api/projects/:projectId/items/:itemId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { projectId, itemId } = itemParams.parse(req.params);
    res.json(await itemService.removeItem(req.user!, projectId, itemId));
});