import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as stagesApi from "../api/stages";
import type { Stage, StagesSummary, Building, BuildingInput, CreateStageInput, UpdateStageInput, CreateCostInput } from "../types/stage";

type StagesData = { stages: Stage[]; buildings: Building[]; summary: StagesSummary };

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

export function useCreateStage(projectId: string) {
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: (data: CreateStageInput) => stagesApi.createStage(projectId, data),
        onSuccess: refresh,
    });
}

export function useDeleteStage(projectId: string) {
    const qc = useQueryClient();
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: (stageId: string) => stagesApi.deleteStage(projectId, stageId),
        onSuccess: () => {
            refresh();
            // reports linked to the deleted stage now show as "General"
            qc.invalidateQueries({ queryKey: queryKeys.reports(projectId) });
        },
    });
}

// Drag and drop: show the new order right away, then save it.
export function useReorderStages(projectId: string) {
    const qc = useQueryClient();
    const refresh = useRefreshProject(projectId);
    const key = queryKeys.stages(projectId);

    return useMutation({
        mutationFn: (stageIds: string[]) => stagesApi.reorderStages(projectId, stageIds),

        onMutate: async (stageIds) => {
            await qc.cancelQueries({ queryKey: key });
            const previous = qc.getQueryData<StagesData>(key);

            // Put this building's stages in the new order and renumber them 1, 2, 3...
            // The stages of the other buildings stay as they are.
            qc.setQueryData<StagesData>(key, (old) => {
                if (!old) return old;
                const others = old.stages.filter((s) => !stageIds.includes(s.id));
                const reordered: Stage[] = [];
                stageIds.forEach((id, index) => {
                    const stage = old.stages.find((s) => s.id === id);
                    if (stage) reordered.push({ ...stage, stage_order: index + 1 });
                });
                return { ...old, stages: [...others, ...reordered] };
            });

            return { previous };
        },

        // If saving failed, put the old order back.
        onError: (_err, _vars, context) => {
            if (context?.previous) qc.setQueryData(key, context.previous);
        },

        onSettled: refresh,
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

// Buildings: add, edit, delete
export function useCreateBuilding(projectId: string) {
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: (data: BuildingInput) => stagesApi.createBuilding(projectId, data),
        onSuccess: refresh,
    });
}

export function useUpdateBuilding(projectId: string) {
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: ({ buildingId, data }: { buildingId: string; data: BuildingInput }) =>
            stagesApi.updateBuilding(projectId, buildingId, data),
        onSuccess: refresh,
    });
}

export function useDeleteBuilding(projectId: string) {
    const refresh = useRefreshProject(projectId);
    return useMutation({
        mutationFn: (buildingId: string) => stagesApi.deleteBuilding(projectId, buildingId),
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