import { z } from "zod";

const password = z.string().min(8, "Password must be at least 8 characters").max(100);

export const employeeIdParam = z.object({
    employeeId: z.string().uuid("Invalid employee id"),
});

export const createEmployeeSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    email: z.string().trim().toLowerCase().email("Invalid email"),
    password,
});

export const resetPasswordSchema = z.object({
    password,
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
