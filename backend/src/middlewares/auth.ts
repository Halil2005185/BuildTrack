import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { verifyToken } from "../utils/jwt";
import { AppError } from "../utils/AppError";
import { UserRole } from "../types/user.types";
import { findSessionUser } from "../repositories/user.repository";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        return next(new AppError("Please log in first", 401));
    }

    let userId: string;
    try {
        userId = verifyToken(header.split(" ")[1]).userId;
    } catch (err) {
        if (err instanceof jwt.TokenExpiredError) {
            return next(new AppError("Session expired, please log in again", 401));
        }
        return next(new AppError("Invalid token", 401));
    }

    try {
        // Check the database every time, so a stopped account or company is logged out right away
        // and role changes apply immediately.
        const session = await findSessionUser(userId);
        if (!session) return next(new AppError("Please log in again", 401));
        if (!session.is_active) return next(new AppError("Your account has been stopped", 401));
        if (session.company_is_active === false) return next(new AppError("Your company's access has been stopped", 401));

        req.user = { userId, role: session.role, companyId: session.company_id };
        next();
    } catch (err) {
        next(err);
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
