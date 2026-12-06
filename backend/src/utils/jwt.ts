import jwt from "jsonwebtoken";
import { UserRole } from "../types/user.types";

const SECRET = process.env.JWT_SECRET as string;
const EXPIRES_IN = (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"];

if (!SECRET) {
    throw new Error("JWT_SECRET is missing in .env");
}

export interface TokenPayload {
    userId: string;
    role: UserRole;
    managerId?: string | null;   // for employees: the engineer who added them
}

export function signToken(payload: TokenPayload): string {
    return jwt.sign(payload, SECRET, { expiresIn: EXPIRES_IN });
}

export function verifyToken(token: string): TokenPayload {
    return jwt.verify(token, SECRET) as TokenPayload;
}