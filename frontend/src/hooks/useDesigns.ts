import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as designsApi from "../api/designs";
import type { BuildingDesign } from "../types/model";

export function useDesigns(projectId: string) {
    return useQuery({
        queryKey: queryKeys.designs(projectId),
        queryFn: () => designsApi.getDesigns(projectId),
        retry: false,   // the 3D page also works without designs
    });
}

/** The GLB files themselves. They can be big, so they are loaded only when they are shown. */
export function useDesignFiles(projectId: string, designs: BuildingDesign[], enabled: boolean) {
    return useQueries({
        queries: designs.map((design) => ({
            queryKey: queryKeys.designFile(projectId, design.building_id, design.created_at),
            queryFn: () => designsApi.getDesignFile(projectId, design.building_id),
            staleTime: Infinity,
            gcTime: 60_000,
            enabled,
        })),
        combine: (results) => ({
            files: results.map((result) => result.data),
            isLoading: results.some((result) => result.isLoading),
            error: results.find((result) => result.error)?.error ?? null,
        }),
    });
}

export function useUploadDesign(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (v: { buildingId: string; file: File; onProgress: (percent: number) => void }) =>
            designsApi.uploadDesign(projectId, v.buildingId, v.file, v.onProgress),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.designs(projectId), exact: true }),
    });
}

export function useDeleteDesign(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (buildingId: string) => designsApi.deleteDesign(projectId, buildingId),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.designs(projectId), exact: true }),
    });
}
