import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as stagesApi from "../api/stages";
import type { Stage, StagesSummary, UpdateStageInput, CreateCostInput } from "../types/stage";

type StagesData = { stages: Stage[]; summary: StagesSummary };

function useRefreshProject(projectId: string) {
    const qc = useQueryClient();
    return () => {
        qc.invalidateQueries({ queryKey: queryKeys.stages(projectId) });
        qc.invalidateQueries({ queryKey: queryKeys.project(projectId), exact: true });
        qc.invalidateQueries({ queryKey: queryKeys.projectHealth(projectId) });
        qc.invalidateQueries({ queryKey: queryKeys.projects, exact: true });
        qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    };
}


export function useStages(projectId: string | undefined) {
    return useQuery({
        queryKey: queryKeys.stages(projectId ?? ""),
        queryFn: () => stagesApi.getStages(projectId!),
        enabled: !!projectId,
    });
}

export function useUpdateStage(projectId: string) {
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: ({ stageId, data }: { stageId: string; data: UpdateStageInput }) =>
            stagesApi.updateStage(projectId, stageId, data),
        onSuccess: refresh,
    });
}


export function useSetFloor(projectId: string) {
    const qc = useQueryClient();
    const refresh = useRefreshProject(projectId);
    const key = queryKeys.stages(projectId);

    return useMutation({
        mutationFn: (v: { stageId: string; floorNumber: number; isDone: boolean }) =>
            stagesApi.setFloor(projectId, v.stageId, v.floorNumber, v.isDone),

        onMutate: async ({ stageId, floorNumber, isDone }) => {
            await qc.cancelQueries({ queryKey: key });
            const previous = qc.getQueryData<StagesData>(key);

            qc.setQueryData<StagesData>(key, (old) => old && {
                ...old,
                stages: old.stages.map((s) => {
                    if (s.id !== stageId) return s;
                    const floors = s.floors.map((f) => (f.floor === floorNumber ? { ...f, isDone } : f));
                    const doneFloors = floors.filter((f) => f.isDone).length;
                    return { ...s, floors, doneFloors, progress: Math.round((doneFloors / floors.length) * 100) };
                }),
            });

            return { previous };
        },

        onError: (_err, _vars, context) => {
            if (context?.previous) qc.setQueryData(key, context.previous);
        },

        onSettled: refresh,
    });
}

// Mark all finished / Clear
export function useSetAllFloors(projectId: string) {
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: ({ stageId, isDone }: { stageId: string; isDone: boolean }) =>
            stagesApi.setAllFloors(projectId, stageId, isDone),
        onSuccess: refresh,
    });
}


export function useStageCosts(projectId: string | undefined, stageId: string | undefined) {
    return useQuery({
        queryKey: queryKeys.stageCosts(projectId ?? "", stageId ?? ""),
        queryFn: () => stagesApi.getStageCosts(projectId!, stageId!),
        enabled: !!projectId && !!stageId,
    });
}

export function useAddCost(projectId: string) {
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: ({ stageId, data }: { stageId: string; data: CreateCostInput }) =>
            stagesApi.addCost(projectId, stageId, data),
        onSuccess: refresh,   
    });
}

export function useDeleteCost(projectId: string) {
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: ({ stageId, costId }: { stageId: string; costId: string }) =>
            stagesApi.deleteCost(projectId, stageId, costId),
        onSuccess: refresh,
    });
}