import { z } from "zod";

const uuid = (name: string) => z.string().uuid(`Invalid ${name} id`);
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const projectIdParam = z.object({ projectId: uuid("project") });

export const stageParams = z.object({
    projectId: uuid("project"),
    stageId: uuid("stage"),
});

export const floorParams = stageParams.extend({
    floorNumber: z.coerce.number().int().min(1, "Invalid floor number"),   
});

export const costParams = stageParams.extend({
    costId: uuid("cost"),
});


export const updateStageSchema = z
    .object({ startDate: dateString.optional(), endDate: dateString.optional() })
    .refine((d) => d.startDate || d.endDate, { message: "Send startDate or endDate" });

export const floorStatusSchema = z.object({
    isDone: z.boolean({ message: "isDone must be true or false" }),
});

export const createCostSchema = z.object({
    amount: z.number().positive("Amount must be more than zero"),
    note: z.string().trim().max(300).optional(),
    costDate: dateString.optional(),
});

export type UpdateStageInput = z.infer<typeof updateStageSchema>;
export type CreateCostInput = z.infer<typeof createCostSchema>;