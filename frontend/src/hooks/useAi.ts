import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as aiApi from "../api/ai";

/** The company's own messages. Only company admins can ask for it. */
export function useAiBalance(enabled: boolean) {
    return useQuery({ queryKey: queryKeys.aiBalance, queryFn: aiApi.getAiBalance, enabled });
}

export function useAiPackages(companyId: string) {
    return useQuery({ queryKey: queryKeys.aiPackages(companyId), queryFn: () => aiApi.getAiPackages(companyId) });
}

export function useAddAiPackage(companyId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: { messages: number; price: number }) => aiApi.addAiPackage(companyId, data),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.companies }),   // also this company and its packages
    });
}
