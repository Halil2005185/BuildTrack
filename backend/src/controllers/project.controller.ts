import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import { z } from "zod";
import * as projectService from "../services/project.service";
import { createProjectSchema, updateProjectSchema } from "../validators/project.validator";
import { getProjectHealth } from "../services/alert.service";
const idParam = z.object({ id: z.string().uuid("Invalid project id") });

// GET /api/projects/:id/health
export const health = asyncHandler(async (req: Request, res: Response) => {
    const { id } = idParam.parse(req.params);
    const { forecast, alerts } = await getProjectHealth(req.user!, id);
    res.json({ forecast, alerts });
});

// GET /api/projects
export const list = asyncHandler(async (req: Request, res: Response) => {
    const projects = await projectService.listProjects(req.user!);
    res.json({ projects: projects.map((project) => projectService.visibleProject(req.user!, project)) });
});

// GET /api/projects/:id
export const getOne = asyncHandler(async (req: Request, res: Response) => {
    const { id } = idParam.parse(req.params);
    const project = await projectService.getProject(req.user!, id);
    res.json({ project: projectService.visibleProject(req.user!, project) });
});

// POST /api/projects
export const create = asyncHandler(async (req: Request, res: Response) => {
    const data = createProjectSchema.parse(req.body);
    const project = await projectService.createProject(req.user!, data);
    res.status(201).json({ project });
});

// PATCH /api/projects/:id
export const update = asyncHandler(async (req: Request, res: Response) => {
    const { id } = idParam.parse(req.params);
    const data = updateProjectSchema.parse(req.body);
    const project = await projectService.updateProject(req.user!, id, data);
    res.json({ project });
});

// GET /api/projects/archived
export const listArchived = asyncHandler(async (req: Request, res: Response) => {
    res.json({ projects: await projectService.listArchivedProjects(req.user!) });
});

// POST /api/projects/:id/restore
export const restore = asyncHandler(async (req: Request, res: Response) => {
    const { id } = idParam.parse(req.params);
    await projectService.restoreProject(req.user!, id);
    res.status(204).end();
});

// DELETE /api/projects/:id: moves it to the archive, nothing is lost
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { id } = idParam.parse(req.params);
    await projectService.deleteProject(req.user!, id);
    res.status(204).send();
});