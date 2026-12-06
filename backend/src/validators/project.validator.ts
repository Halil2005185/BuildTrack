import { z } from "zod";

// تاريخ بصيغة YYYY-MM-DD، مثل 2026-10-29
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

const projectFields = z.object({
  name: z.string().trim().min(2, "Project name is too short").max(150),
  location: z.string().trim().min(2, "Location is required").max(200),
  client: z.string().trim().min(2, "Client is required").max(150),
  startDate: dateString,
  endDate: dateString,
  contingency: z.number().min(0).max(50).default(10),
  ownerEmail: z.string().trim().toLowerCase().email("Invalid owner email").optional(),
});

// A new project starts with one building. More buildings are added on the Management page.
export const createProjectSchema = projectFields.extend({
  floors: z.number().int("Floors must be a whole number").min(1, "At least 1 floor").max(200),
  basements: z.number().int("Basements must be a whole number").min(0).max(10).default(0),
}).refine(
  (data) => data.endDate > data.startDate,
  { message: "End date must be after start date", path: ["endDate"] }
);

export const updateProjectSchema = projectFields
  .partial()
  .refine(
    (data) => !data.startDate || !data.endDate || data.endDate > data.startDate,
    { message: "End date must be after start date", path: ["endDate"] }
  );

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;