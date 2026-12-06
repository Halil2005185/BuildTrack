import { Request, Response } from "express";
import asyncHandler from "express-async-handler";
import { loginSchema } from "../validators/auth.validator";
import * as authService from "../services/auth.service";
import { AppError } from "../utils/AppError";

// POST /api/auth/login
export const login = asyncHandler(async (req: Request, res: Response) => {
    const data = loginSchema.parse(req.body);
    const result = await authService.login(data);
    res.status(200).json(result);
});

// GET /api/auth/me
export const me = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw new AppError("Not logged in", 401);
    const user = await authService.getMe(req.user.userId);
    res.status(200).json({ user });
});