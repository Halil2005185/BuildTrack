import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import * as payrollService from "../services/payroll.service";
import { payRateSchema, payrollMonth, payrollRulesSchema } from "../validators/payroll.validator";

// GET /payroll?month=2026-12: what everyone worked and earns
export const get = asyncHandler(async (req: Request, res: Response) => {
    const { month } = payrollMonth.parse(req.query);
    res.json(await payrollService.getPayroll(req.user!.companyId!, month));
});

// PUT /payroll/rates { month, userIds, payType, rate }: counts from this month on
export const setRates = asyncHandler(async (req: Request, res: Response) => {
    await payrollService.setRates(req.user!.companyId!, payRateSchema.parse(req.body));
    res.status(204).end();
});

// PUT /payroll/rules { halfDayBelow, noPayBelow }: in minutes, for all months that are not closed
export const setRules = asyncHandler(async (req: Request, res: Response) => {
    await payrollService.setRules(req.user!.companyId!, payrollRulesSchema.parse(req.body));
    res.status(204).end();
});

// POST /payroll/close { month }: keeps the numbers of the month as they are now
export const close = asyncHandler(async (req: Request, res: Response) => {
    await payrollService.closeMonth(req.user!, payrollMonth.parse(req.body).month);
    res.status(204).end();
});

// POST /payroll/open { month }: calculates the month from the attendance again
export const open = asyncHandler(async (req: Request, res: Response) => {
    await payrollService.openMonth(req.user!.companyId!, payrollMonth.parse(req.body).month);
    res.status(204).end();
});
