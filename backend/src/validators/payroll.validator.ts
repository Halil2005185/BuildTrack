import { z } from "zod";
import { pageQuery } from "./page.validator";

const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, "Month must be in YYYY-MM format");

export const payrollMonth = z.object({ month });

export const payrollQuery = pageQuery.extend({
    month,
    show: z.enum(["all", "not-set", "no-check-out"]).default("all"),
});
export type PayrollQuery = z.infer<typeof payrollQuery>;

export const payRateSchema = z.object({
    month,
    userIds: z.array(z.string().uuid("Invalid employee id")).min(1, "Choose at least one employee").max(10_000),
    payType: z.enum(["HOUR", "DAY"], { message: "Choose per hour or per day" }),
    rate: z.number().min(0, "The pay can't be negative").max(9_999_999, "The pay is too high"),
});

export type PayRateInput = z.infer<typeof payRateSchema>;

const minutes = z.number().int("Write whole minutes").min(0).max(24 * 60);

export const payrollRulesSchema = z.object({ halfDayBelow: minutes, noPayBelow: minutes })
    .refine((rules) => rules.noPayBelow <= rules.halfDayBelow, "A day that is not paid must be shorter than half a day");
