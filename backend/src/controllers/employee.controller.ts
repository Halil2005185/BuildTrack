import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as employeeService from "../services/employee.service";
import { createEmployeeSchema, employeeIdParam, resetPasswordSchema } from "../validators/employee.validator";

// GET /api/employees
export const list = asyncHandler(async (req: Request, res: Response) => {
    res.json({ employees: await employeeService.listEmployees(req.user!) });
});

// POST /api/employees  { name, email, password }
export const create = asyncHandler(async (req: Request, res: Response) => {
    const data = createEmployeeSchema.parse(req.body);
    res.status(201).json({ employee: await employeeService.addEmployee(req.user!, data) });
});

// PATCH /api/employees/:employeeId/password  { password }
export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const { employeeId } = employeeIdParam.parse(req.params);
    const { password } = resetPasswordSchema.parse(req.body);
    await employeeService.resetPassword(req.user!, employeeId, password);
    res.status(204).end();
});

// DELETE /api/employees/:employeeId
export const remove = asyncHandler(async (req: Request, res: Response) => {
    const { employeeId } = employeeIdParam.parse(req.params);
    await employeeService.removeEmployee(req.user!, employeeId);
    res.status(204).end();
});
