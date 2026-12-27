import { z } from "zod";
import { COMPANY_ROLES } from "../constants/roles";

const name = z.string().trim().min(2, "Name must be at least 2 characters").max(100);
const email = z.string().trim().toLowerCase().email("Invalid email");
const password = z.string().min(8, "Password must be at least 8 characters").max(100);
const role = z.enum(COMPANY_ROLES, { message: "Choose a role" });

const aiMonthlyMessages = z.number().int("AI messages must be a whole number").min(0, "AI messages can't be negative").max(100_000);   // 0 = no AI
const projectIds = z.array(z.string().uuid("Invalid project id")).max(1000);   // for employees: the projects they see

export const accountIdParam = z.object({
    accountId: z.string().uuid("Invalid account id"),
});

export const createAccountSchema = z.object({ name, email, password, role, aiMonthlyMessages: aiMonthlyMessages.optional(), projectIds: projectIds.optional() });

export const updateAccountSchema = z
    .object({
        name: name.optional(),
        role: role.optional(),
        isActive: z.boolean().optional(),
        aiMonthlyMessages: aiMonthlyMessages.optional(),
        projectIds: projectIds.optional(),
    })
    .refine((d) => Object.values(d).some((value) => value !== undefined), {
        message: "Nothing to update",
    });

export const resetPasswordSchema = z.object({ password });

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
