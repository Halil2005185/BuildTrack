import { api } from "./client";
import type { Account, CreateAccountInput, UpdateAccountInput } from "../types/account";

// companyId given  -> platform admin managing that company
// no companyId     -> company admin managing their own company (/team)
function base(companyId?: string) {
    return companyId ? `/admin/companies/${companyId}/accounts` : "/team";
}

export async function getAccounts(companyId?: string): Promise<Account[]> {
    const res = await api.get<{ accounts: Account[] }>(base(companyId));
    return res.data.accounts;
}

export async function createAccount(data: CreateAccountInput, companyId?: string): Promise<Account> {
    const res = await api.post<{ account: Account }>(base(companyId), data);
    return res.data.account;
}

export async function updateAccount(id: string, data: UpdateAccountInput, companyId?: string): Promise<Account> {
    const res = await api.patch<{ account: Account }>(`${base(companyId)}/${id}`, data);
    return res.data.account;
}

export async function resetPassword(id: string, password: string, companyId?: string): Promise<void> {
    await api.patch(`${base(companyId)}/${id}/password`, { password });
}

// The person's AI messages of this month start again from 0
export async function resetAiUsage(id: string, companyId?: string): Promise<void> {
    await api.post(`${base(companyId)}/${id}/ai-reset`);
}

export async function deleteAccount(id: string, companyId?: string): Promise<void> {
    await api.delete(`${base(companyId)}/${id}`);
}
