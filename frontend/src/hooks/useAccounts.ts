import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as accountsApi from "../api/accounts";
import type { PageQuery } from "../types/page";
import type { CreateAccountInput, UpdateAccountInput } from "../types/account";

// companyId: set when the platform admin manages a company; empty for the company admin's own team.

export function useAccounts(query: PageQuery, companyId?: string) {
    return useQuery({
        queryKey: [...queryKeys.accounts(companyId), query],
        queryFn: () => accountsApi.getAccounts(query, companyId),
        placeholderData: keepPreviousData,
    });
}

function useRefreshAccounts(companyId?: string) {
    const qc = useQueryClient();
    return () => {
        qc.invalidateQueries({ queryKey: queryKeys.accounts(companyId) });
        qc.invalidateQueries({ queryKey: queryKeys.companies });   // account counts
        qc.invalidateQueries({ queryKey: queryKeys.projects });    // who is on which project
        qc.invalidateQueries({ queryKey: queryKeys.chatStatus });  // my own AI limit may have changed
    };
}

export function useCreateAccount(companyId?: string) {
    const refresh = useRefreshAccounts(companyId);
    return useMutation({
        mutationFn: (data: CreateAccountInput) => accountsApi.createAccount(data, companyId),
        onSuccess: refresh,
    });
}

export function useUpdateAccount(companyId?: string) {
    const refresh = useRefreshAccounts(companyId);
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateAccountInput }) => accountsApi.updateAccount(id, data, companyId),
        onSuccess: refresh,
    });
}

export function useResetPassword(companyId?: string) {
    return useMutation({
        mutationFn: ({ id, password }: { id: string; password: string }) => accountsApi.resetPassword(id, password, companyId),
    });
}

export function useResetAiUsage(companyId?: string) {
    const refresh = useRefreshAccounts(companyId);
    return useMutation({
        mutationFn: (id: string) => accountsApi.resetAiUsage(id, companyId),
        onSuccess: refresh,
    });
}

export function useDeleteAccount(companyId?: string) {
    const refresh = useRefreshAccounts(companyId);
    return useMutation({
        mutationFn: (id: string) => accountsApi.deleteAccount(id, companyId),
        onSuccess: refresh,
    });
}
