import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as itemsApi from "../api/items";
import type { CreateItemInput, UpdateItemInput } from "../types/costItem";

function useRefreshBudget(projectId: string) {
    const qc = useQueryClient();
    return () => {
        qc.invalidateQueries({ queryKey: queryKeys.items(projectId) });
        qc.invalidateQueries({ queryKey: queryKeys.project(projectId), exact: true });
        qc.invalidateQueries({ queryKey: queryKeys.projectHealth(projectId) });
        qc.invalidateQueries({ queryKey: queryKeys.projects, exact: true });
        qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    };
}

export function useItems(projectId: string | undefined) {
    return useQuery({
        queryKey: queryKeys.items(projectId ?? ""),
        queryFn: () => itemsApi.getItems(projectId!),
        enabled: !!projectId,
    });
}

export function useCreateItem(projectId: string) {
    const refresh = useRefreshBudget(projectId);
    return useMutation({
        mutationFn: (data: CreateItemInput) => itemsApi.createItem(projectId, data),
        onSuccess: refresh,
    });
}

export function useUpdateItem(projectId: string) {
    const refresh = useRefreshBudget(projectId);
    return useMutation({
        mutationFn: ({ itemId, data }: { itemId: string; data: UpdateItemInput }) =>
            itemsApi.updateItem(projectId, itemId, data),
        onSuccess: refresh,
    });
}

export function useDeleteItem(projectId: string) {
    const refresh = useRefreshBudget(projectId);
    return useMutation({
        mutationFn: (itemId: string) => itemsApi.deleteItem(projectId, itemId),
        onSuccess: refresh,
    });
}