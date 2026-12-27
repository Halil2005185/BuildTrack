import { z } from "zod";
import { dateString as day } from "./date";
import { pageQuery } from "./page.validator";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:MM format");

export const attendanceQuery = pageQuery.extend({
    day: day.optional(),
    show: z.enum(["all", "came", "late", "absent"]).default("all"),
});
export type AttendanceQuery = z.infer<typeof attendanceQuery>;

export const recordParams = z.object({
    projectId: z.string().uuid("Invalid project id"),
    recordId: z.string().uuid("Invalid record id"),
});

export const workHoursSchema = z.object({
    workStart: time,
    workEnd: time,
}).refine((hours) => hours.workEnd !== hours.workStart, "The start and the end of work can't be the same");

export const byHandSchema = z.object({
    day,
    workerIds: z.array(z.string().uuid("Invalid worker id")).min(1, "Choose at least one worker").max(10_000),
    // More than one when someone left and came back. A time earlier than the one before is on the next day (night shift).
    periods: z.array(z.object({ checkIn: time, checkOut: time.nullable() })).min(1).max(10)
        .refine((periods) => periods.every((period, i) => period.checkOut || i === periods.length - 1), "Only the last period can be without an end"),
});

export type ByHandInput = z.infer<typeof byHandSchema>;

export const codeParam = z.object({
    code: z.string().regex(/^[A-Za-z0-9_-]{10,40}$/, "This QR code is not valid"),
});

export const scanSchema = z.object({
    action: z.enum(["in", "out"]),
});
