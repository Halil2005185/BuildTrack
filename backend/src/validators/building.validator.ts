import { z } from "zod";

export const buildingParams = z.object({
    projectId: z.string().uuid("Invalid project id"),
    buildingId: z.string().uuid("Invalid building id"),
});

const name = z.string().trim().min(1, "Building name is required").max(100, "Building name is too long");
const floors = z.number().int("Floors must be a whole number").min(1, "At least 1 floor (the ground floor)").max(200);
const basements = z.number().int("Basements must be a whole number").min(0).max(10, "At most 10 basements");

export const createBuildingSchema = z.object({
    name,
    floors,
    basements: basements.default(0),
});

export const updateBuildingSchema = z
    .object({
        name: name.optional(),
        floors: floors.optional(),
        basements: basements.optional(),
    })
    .refine((d) => d.name !== undefined || d.floors !== undefined || d.basements !== undefined, {
        message: "Nothing to update",
    });

export type CreateBuildingInput = z.infer<typeof createBuildingSchema>;
export type UpdateBuildingInput = z.infer<typeof updateBuildingSchema>;
