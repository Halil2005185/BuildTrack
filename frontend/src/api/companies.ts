import { api } from "./client";
import type { PageQuery } from "../types/page";
import type { Company, CreateCompanyInput, UpdateCompanyInput } from "../types/company";

// Platform admin only.

// One page: ?page=&size=&search=&status=. low = the names of all companies with few AI messages left.
export async function getCompanies(query: PageQuery) {
    const res = await api.get<{ companies: Company[]; total: number; low: string[] }>("/admin/companies", { params: query });
    return res.data;
}

export async function getCompany(id: string): Promise<Company> {
    const res = await api.get<{ company: Company }>(`/admin/companies/${id}`);
    return res.data.company;
}

export async function createCompany(data: CreateCompanyInput): Promise<Company> {
    const res = await api.post<{ company: Company }>("/admin/companies", data);
    return res.data.company;
}

export async function updateCompany(id: string, data: UpdateCompanyInput): Promise<Company> {
    const res = await api.patch<{ company: Company }>(`/admin/companies/${id}`, data);
    return res.data.company;
}

export async function deleteCompany(id: string): Promise<void> {
    await api.delete(`/admin/companies/${id}`);
}

// PATCH /company: the company admin's own company
export async function setCurrency(currency: string): Promise<void> {
    await api.patch("/company", { currency });
}
