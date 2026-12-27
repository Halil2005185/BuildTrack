import { api } from "./client";
import type { Company, CreateCompanyInput, UpdateCompanyInput } from "../types/company";

// Platform admin only.

export async function getCompanies(): Promise<Company[]> {
    const res = await api.get<{ companies: Company[] }>("/admin/companies");
    return res.data.companies;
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
