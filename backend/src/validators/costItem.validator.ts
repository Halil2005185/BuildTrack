import { z } from "zod";

const itemFields = z.object({
    name: z.string().trim().min(1, "Item name is required").max(200),
    quantity: z.number().positive("Quantity must be more than zero").default(1),
    unit: z.string().trim().min(1).max(20).default("pcs"),
    unitPrice: z.number().min(0, "Unit cost cannot be negative"),
});

export const createItemSchema = itemFields;

export const updateItemSchema = itemFields.partial();

export const projectIdParam = z.object({
    projectId: z.string().uuid("Invalid project id"),
});

export const itemParams = z.object({
    projectId: z.string().uuid("Invalid project id"),
    itemId: z.string().uuid("Invalid item id"),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;