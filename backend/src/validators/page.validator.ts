import { z } from "zod";

// Long lists are sent in pages: ?page=2&size=20&search=ali

export const PAGE_SIZES = [10, 20, 50];

const search = z.string().trim().max(100).default("");

export const pageQuery = z.object({
    page: z.coerce.number().int().min(1, "Invalid page").max(1_000_000, "Invalid page").default(1),
    size: z.coerce.number().refine((size) => PAGE_SIZES.includes(size), "Invalid page size").default(20),
    search,
});

export type Page = z.infer<typeof pageQuery>;

export const accountsQuery = pageQuery.extend({
    role: z.enum(["COMPANY_ADMIN", "ENGINEER", "EMPLOYEE", "OWNER"]).optional(),
    status: z.enum(["active", "stopped"]).optional(),
    project: z.string().uuid("Invalid project id").optional(),
});
export type AccountsQuery = z.infer<typeof accountsQuery>;

export const companiesQuery = pageQuery.extend({
    status: z.enum(["active", "stopped", "low"]).optional(),   // low = few AI messages left
});
export type CompaniesQuery = z.infer<typeof companiesQuery>;
