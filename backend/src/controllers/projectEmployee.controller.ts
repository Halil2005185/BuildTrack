import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as projectEmployeeService from "../services/projectEmployee.service";
import { candidatesQuery, projectEmployeesSchema } from "../validators/project.validator";
import { projectIdParam } from "../validators/stage.validator";

// GET /projects/:projectId/employees?page=&size=&search=: the employees of the company, and who is on this project
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json(await projectEmployeeService.listEmployees(req.user!, projectId, candidatesQuery.parse(req.query)));
});

// GET /projects/:projectId/employees/ids?search=&chosen=true: for "All", without sending the names
export const listIds = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const { search, chosen } = candidatesQuery.parse(req.query);
    res.json({ ids: await projectEmployeeService.listEmployeeIds(req.user!, projectId, search, !!chosen) });
});

// PUT /projects/:projectId/employees { employeeIds }
export const set = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const { employeeIds } = projectEmployeesSchema.parse(req.body);
    await projectEmployeeService.setEmployees(req.user!, projectId, employeeIds);
    res.status(204).end();
});
