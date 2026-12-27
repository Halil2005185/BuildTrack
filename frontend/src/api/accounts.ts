import { api } from "./client";
import type { PageQuery } from "../types/page";
import type { Account, CreateAccountInput, UpdateAccountInput } from "../types/account";

// companyId given  -> platform admin managing that company
// no companyId     -> company admin managing their own company (/team)
function base(companyId?: string) {
    return companyId ? `/admin/companies/${companyId}/accounts` : "/team";
}

// One page: ?page=&size=&search=&role=&status=&project=
export async function getAccounts(query: PageQuery, companyId?: string) {
    const res = await api.get<{ accounts: Account[]; total: number }>(base(companyId), { params: query });
    return res.data;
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
