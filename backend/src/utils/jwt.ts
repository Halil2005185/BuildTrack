import jwt from "jsonwebtoken";
import { UserRole } from "../types/user.types";

const SECRET = process.env.JWT_SECRET as string;
const EXPIRES_IN = (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"];

if (!SECRET) {
    throw new Error("JWT_SECRET is missing in .env");
}

// The logged-in user, as seen by the routes (req.user).
// The auth middleware reloads role and company from the database on every request,
// so stopping an account or a company takes effect right away.
export interface TokenPayload {
    userId: string;
    role: UserRole;
    companyId: string | null;   // null only for the platform admin
}

export function signToken(payload: TokenPayload): string {
    return jwt.sign(payload, SECRET, { expiresIn: EXPIRES_IN });
}

export function verifyToken(token: string): TokenPayload {
    return jwt.verify(token, SECRET) as TokenPayload;
}

// Opens one plan for a few minutes. It has no user in it, so it can't be used to log in.
export function signPlanToken(planId: string): string {
    return jwt.sign({ planId }, SECRET, { expiresIn: "5m" });
}

/** The plan this key opens, or null when the key is wrong or too old. */
export function readPlanToken(key: string): string | null {
    try {
        const { planId } = jwt.verify(key, SECRET) as { planId?: string };
        return planId ?? null;
    } catch {
        return null;
    }
}
