import { z } from "zod";

export const uploadModelQuery = z.object({
    fileName: z.string().trim().min(1, "File name is required").max(255)
        .refine((name) => name.toLowerCase().endsWith(".ifc"), "Choose an .ifc file"),
});

export const uploadDesignQuery = z.object({
    fileName: z.string().trim().min(1, "File name is required").max(255)
        .refine((name) => name.toLowerCase().endsWith(".glb"), "Choose a .glb file"),
});
