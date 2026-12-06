import { z } from "zod";

const uuid = (name: string) => z.string().uuid(`Invalid ${name} id`);
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const projectIdParam = z.object({ projectId: uuid("project") });

export const stageParams = z.object({
    projectId: uuid("project"),
    stageId: uuid("stage"),
});

export const floorParams = stageParams.extend({
    // Floor level: -1 = B1, 0 = Ground (and the one row of a site stage), 1, 2, ...
    floorNumber: z.coerce.number().int("Invalid floor number").min(-10, "Invalid floor number").max(199, "Invalid floor number"),
});

export const costParams = stageParams.extend({
    costId: uuid("cost"),
});


const nameEn = z.string().trim().min(2, "Stage name is too short").max(100, "Stage name is too long");
const nameAr = z.string().trim().max(100, "Arabic name is too long");

export const createStageSchema = z
    .object({
        nameEn,
        nameAr: nameAr.default(""),
        isMain: z.boolean().default(false),
        isSite: z.boolean().default(false),   // whole-site work: one checkbox, no floors
        startDate: dateString,
        endDate: dateString,
    })
    .refine((d) => d.endDate >= d.startDate, { message: "End date must be after start date", path: ["endDate"] })
    .refine((d) => !(d.isMain && d.isSite), { message: "A site stage can't be a main stage", path: ["isMain"] });

export const updateStageSchema = z
    .object({
        nameEn: nameEn.optional(),
        nameAr: nameAr.optional(),
        isMain: z.boolean().optional(),
        startDate: dateString.optional(),
        endDate: dateString.optional(),
    })
    .refine((d) => d.nameEn !== undefined || d.nameAr !== undefined || d.isMain !== undefined || d.startDate || d.endDate, {
        message: "Nothing to update",
    });

export const reorderStagesSchema = z.object({
    stageIds: z.array(uuid("stage")).min(1, "Send the stage ids in the new order"),
});

// buildingId: which building's floor (not needed for a site stage).
// For "mark all", leave it out to change every building.
export const floorStatusSchema = z.object({
    isDone: z.boolean({ message: "isDone must be true or false" }),
    buildingId: uuid("building").optional(),
});

export const createCostSchema = z.object({
    amount: z.number().positive("Amount must be more than zero"),
    note: z.string().trim().max(300).optional(),
    costDate: dateString.optional(),
});

export type CreateStageInput = z.infer<typeof createStageSchema>;
export type UpdateStageInput = z.infer<typeof updateStageSchema>;
export type CreateCostInput = z.infer<typeof createCostSchema>;