import { z } from "zod";
import { dateString } from "./date";


export const projectIdParam = z.object({
    projectId: z.string().uuid("Invalid project id"),
});

export const reportParams = z.object({
    projectId: z.string().uuid("Invalid project id"),
    reportId: z.string().uuid("Invalid report id"),
});

export const photoParams = reportParams.extend({
    photoId: z.string().uuid("Invalid photo id"),
});

const reportFields = z.object({
    title: z.string().trim().min(2, "Title is too short").max(200),
    content: z.string().trim().min(1, "Report text is required").max(10000),
    reportDate: dateString.optional(),
    stageId: z.string().uuid("Invalid stage id").nullable().optional(),  
});

export const createReportSchema = reportFields;
export const updateReportSchema = reportFields.partial();

export type CreateReportInput = z.infer<typeof createReportSchema>;
export type UpdateReportInput = z.infer<typeof updateReportSchema>;