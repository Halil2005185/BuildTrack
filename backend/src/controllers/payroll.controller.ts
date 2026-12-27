import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as payrollService from "../services/payroll.service";
import { payRateSchema, payrollQuery } from "../validators/payroll.validator";

// GET /payroll?month=2026-12: what everyone worked and earns
export const get = asyncHandler(async (req: Request, res: Response) => {
    const { month } = payrollQuery.parse(req.query);
    res.json({ people: await payrollService.getPayroll(req.user!.companyId!, month) });
});

// PUT /payroll/rates { month, userIds, payType, rate }: counts from this month on
export const setRates = asyncHandler(async (req: Request, res: Response) => {
    await payrollService.setRates(req.user!.companyId!, payRateSchema.parse(req.body));
    res.status(204).end();
});
