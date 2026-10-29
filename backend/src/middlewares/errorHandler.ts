import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError";

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
    // (Zod)
    if (err instanceof ZodError) {
        return res.status(400).json({
            message: "Invalid data",
            errors: err.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message,
            })),
        });
    }

    // (AppError)
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({ message: err.message });
    }

    // PostgreSQL 
    switch (err.code) {
        case "23505": 
            return res.status(409).json({ message: "This value already exists" });
        case "23503": 
            return res.status(400).json({ message: "Related record not found" });
        case "23514": 
            return res.status(400).json({ message: "Value breaks a database rule" });
        case "22P02": 
            return res.status(400).json({ message: "Invalid ID format" });
    }

    
    console.error(err);
    return res.status(500).json({ message: "Something went wrong on the server" });
}