import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as companiesApi from "../api/companies";
import type { PageQuery } from "../types/page";
import type { CreateCompanyInput, UpdateCompanyInput } from "../types/company";

export function useCompanies(query: PageQuery) {
    return useQuery({ queryKey: [...queryKeys.companies, "list", query], queryFn: () => companiesApi.getCompanies(query), placeholderData: keepPreviousData });
}

export function useCompany(id: string) {
    return useQuery({ queryKey: queryKeys.company(id), queryFn: () => companiesApi.getCompany(id) });
}

export function useCreateCompany() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateCompanyInput) => companiesApi.createCompany(data),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.companies }),
    });
}

export function useUpdateCompany() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateCompanyInput }) => companiesApi.updateCompany(id, data),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.companies }),
    });
}

export function useDeleteCompany() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => companiesApi.deleteCompany(id),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.companies }),
    });
}
