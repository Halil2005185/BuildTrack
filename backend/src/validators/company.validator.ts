import { z } from "zod";

const companyName = z.string().trim().min(2, "Company name must be at least 2 characters").max(150);

export const companyIdParam = z.object({
    companyId: z.string().uuid("Invalid company id"),
});

// A new company is created together with its first company admin.
export const createCompanySchema = z.object({
    name: companyName,
    adminName: z.string().trim().min(2, "Admin name must be at least 2 characters").max(100),
    adminEmail: z.string().trim().toLowerCase().email("Invalid admin email"),
    adminPassword: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const updateCompanySchema = z
    .object({
        name: companyName.optional(),
        isActive: z.boolean().optional(),
    })
    .refine((d) => d.name !== undefined || d.isActive !== undefined, { message: "Nothing to update" });

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
