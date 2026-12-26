import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as projectEmployeeService from "../services/projectEmployee.service";
import { projectEmployeesSchema } from "../validators/project.validator";
import { projectIdParam } from "../validators/stage.validator";

// GET /projects/:projectId/employees: all employees of the company, and who is on this project
export const list = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    res.json({ employees: await projectEmployeeService.listEmployees(req.user!, projectId) });
});

// PUT /projects/:projectId/employees { employeeIds }
export const set = asyncHandler(async (req: Request, res: Response) => {
    const { projectId } = projectIdParam.parse(req.params);
    const { employeeIds } = projectEmployeesSchema.parse(req.body);
    res.json({ employees: await projectEmployeeService.setEmployees(req.user!, projectId, employeeIds) });
});
