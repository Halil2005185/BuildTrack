import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format").refine((d) => !Number.isNaN(Date.parse(d)), "This date does not exist");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:MM format");

export const attendanceQuery = z.object({
    day: day.optional(),
});

export const recordParams = z.object({
    projectId: z.string().uuid("Invalid project id"),
    recordId: z.string().uuid("Invalid record id"),
});

export const workHoursSchema = z.object({
    workStart: time,
    workEnd: time,
}).refine((hours) => hours.workEnd > hours.workStart, "The end of work must be after the start");

export const byHandSchema = z.object({
    day,
    workerIds: z.array(z.string().uuid("Invalid worker id")).min(1, "Choose at least one worker").max(1000),
    checkIn: time,
    checkOut: time.nullable(),
}).refine((v) => !v.checkOut || v.checkOut > v.checkIn, "Check-out must be after check-in");

export type ByHandInput = z.infer<typeof byHandSchema>;

export const codeParam = z.object({
    code: z.string().regex(/^[A-Za-z0-9_-]{10,40}$/, "This QR code is not valid"),
});

export const scanSchema = z.object({
    action: z.enum(["in", "out"]),
});
