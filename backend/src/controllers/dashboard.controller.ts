import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import { getDashboard } from "../services/dashboard.service";

// GET /api/dashboard
export const get = asyncHandler(async (req: Request, res: Response) => {
    res.json(await getDashboard(req.user!));
});