import { z } from "zod";
import { isTimeZone } from "../utils/time";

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
  contingency: z.number().min(0).max(50),
  timeZone: z.string().max(64).refine(isTimeZone, "Unknown time zone"),
  ownerEmail: z.string().trim().toLowerCase().email("Invalid owner email").optional(),
});

// The buildings and their floors are added after the project is created (Buildings page).
// The defaults are only for a new project: in an update they would overwrite what is saved.
export const createProjectSchema = projectFields.extend({
  contingency: projectFields.shape.contingency.default(10),
  timeZone: projectFields.shape.timeZone.default("Europe/Istanbul"),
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

export const projectEmployeesSchema = z.object({
  employeeIds: z.array(z.string().uuid("Invalid employee id")).max(5000),
});
