import { z } from "zod";
import { isCurrency } from "../utils/money";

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

export const currencySchema = z.object({
    currency: z.string().refine(isCurrency, "Unknown currency"),
});

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;

export const aiPackageSchema = z.object({
    messages: z.number().int("Messages must be a whole number").min(1, "At least 1 message").max(1_000_000),
    price: z.number().min(0, "The price can't be negative").max(100_000),   // USD
});

export type AiPackageInput = z.infer<typeof aiPackageSchema>;
