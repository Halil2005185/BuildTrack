import { z } from "zod";

export const planParams = z.object({
    projectId: z.string().uuid("Invalid project id"),
    planId: z.string().uuid("Invalid plan id"),
});

export const uploadPlanQuery = z.object({
    name: z.string().trim().min(1, "Give the plan a name").max(200),
});
