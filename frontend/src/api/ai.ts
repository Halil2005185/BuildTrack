import { api } from "./client";
import type { AiBalance, AiPackage } from "../types/ai";

// GET /team/ai (company admin)
export async function getAiBalance() {
    const res = await api.get<AiBalance>("/team/ai");
    return res.data;
}

// Platform admin only.

export async function getAiPackages(companyId: string) {
    const res = await api.get<{ packages: AiPackage[] }>(`/admin/companies/${companyId}/ai-packages`);
    return res.data.packages;
}

export async function addAiPackage(companyId: string, data: { messages: number; price: number }) {
    await api.post(`/admin/companies/${companyId}/ai-packages`, data);
}
