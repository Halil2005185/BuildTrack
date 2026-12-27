import { z } from "zod";

/** YYYY-MM-DD, and a day that exists: not the 31st of February. */
export const dateString = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
    .refine((date) => {
        const time = Date.parse(`${date}T00:00:00Z`);
        return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date);
    }, "This date does not exist");
