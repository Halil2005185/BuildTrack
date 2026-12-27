import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as plansApi from "../api/plans";

export function usePlans(projectId: string) {
    return useQuery({ queryKey: queryKeys.plans(projectId), queryFn: () => plansApi.getPlans(projectId) });
}

export function useUploadPlan(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (v: { name: string; file: File; onProgress: (percent: number) => void }) => plansApi.uploadPlan(projectId, v.name, v.file, v.onProgress),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.plans(projectId) }),
    });
}

export function useDeletePlan(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (planId: string) => plansApi.deletePlan(projectId, planId),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.plans(projectId) }),
    });
}
