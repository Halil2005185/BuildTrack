import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { verifyToken } from "../utils/jwt";
import { AppError } from "../utils/AppError";
import { UserRole } from "../types/user.types";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
        return next(new AppError("Please log in first", 401));
    }

    const token = header.split(" ")[1];

    try {
        req.user = verifyToken(token);
        next();
    } catch (err) {
        if (err instanceof jwt.TokenExpiredError) {
            return next(new AppError("Session expired, please log in again", 401));
        }
        return next(new AppError("Invalid token", 401));
    }
}

export function requireRole(...roles: UserRole[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req.user) {
            return next(new AppError("Please log in first", 401));
        }
        if (!roles.includes(req.user.role)) {
            return next(new AppError("You do not have permission to do this", 403));
        }
        next();
    };
}