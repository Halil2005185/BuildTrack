import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as modelsApi from "../api/models";
import { parseModel } from "../features/model/viewer/modelData";
import type { BuildingModel } from "../types/model";

export function useModels(projectId: string | undefined) {
    return useQuery({
        queryKey: queryKeys.models(projectId ?? ""),
        queryFn: () => modelsApi.getModels(projectId!),
        enabled: !!projectId,
    });
}

/** The model files themselves, one query per building. The upload date is in the key, so a new file is loaded again. */
export function useModelFiles(projectId: string | undefined, models: BuildingModel[]) {
    return useQueries({
        queries: models.map((model) => ({
            queryKey: queryKeys.modelFile(projectId ?? "", model.building_id, model.created_at),
            queryFn: async () => parseModel(await modelsApi.getModelFile(projectId!, model.building_id)),
            staleTime: Infinity,
            gcTime: 60_000,
        })),
        combine: (results) => ({
            files: results.map((result) => result.data),
            isLoading: results.some((result) => result.isLoading),
            error: results.find((result) => result.error)?.error ?? null,
        }),
    });
}

/** Adds the buildings of an IFC file to a site. The project id is given later, because the project may be new. */
export function useImportBuildings() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (v: { projectId: string; file: File; onProgress: (percent: number) => void }) =>
            modelsApi.importBuildings(v.projectId, v.file, v.onProgress),
        onSuccess: (_, { projectId }) => {
            // prefix match: also the stages, models and health of the project
            qc.invalidateQueries({ queryKey: queryKeys.project(projectId) });
            qc.invalidateQueries({ queryKey: queryKeys.projects, exact: true });
            qc.invalidateQueries({ queryKey: queryKeys.dashboard });
        },
    });
}

export function useUploadModel(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (v: { buildingId: string; file: File; onProgress: (percent: number) => void }) =>
            modelsApi.uploadModel(projectId, v.buildingId, v.file, v.onProgress),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.models(projectId), exact: true }),
    });
}

export function useDeleteModel(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (buildingId: string) => modelsApi.deleteModel(projectId, buildingId),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.models(projectId), exact: true }),
    });
}
