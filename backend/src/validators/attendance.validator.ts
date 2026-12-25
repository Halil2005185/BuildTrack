import { z } from "zod";

export const attendanceQuery = z.object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format").optional(),
});

export const recordParams = z.object({
    projectId: z.string().uuid("Invalid project id"),
    recordId: z.string().uuid("Invalid record id"),
});

export const codeParam = z.object({
    code: z.string().regex(/^[A-Za-z0-9_-]{10,40}$/, "This QR code is not valid"),
});

export const scanSchema = z.object({
    action: z.enum(["in", "out"]),
});
