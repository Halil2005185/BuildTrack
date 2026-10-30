import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as projectsApi from "../api/projects";
import type { CreateProjectInput, UpdateProjectInput } from "../types/project";


export function useProjects() {
    return useQuery({
        queryKey: queryKeys.projects,
        queryFn: projectsApi.getProjects,
    });
}

export function useProject(id: string | undefined) {
    return useQuery({
        queryKey: queryKeys.project(id ?? ""),
        queryFn: () => projectsApi.getProject(id!),
        enabled: !!id,   
    });
}

export function useProjectHealth(id: string | undefined) {
    return useQuery({
        queryKey: queryKeys.projectHealth(id ?? ""),
        queryFn: () => projectsApi.getProjectHealth(id!),
        enabled: !!id,
    });
}


export function useCreateProject() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateProjectInput) => projectsApi.createProject(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: queryKeys.projects });
            qc.invalidateQueries({ queryKey: queryKeys.dashboard });
        },
    });
}

export function useUpdateProject(id: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: UpdateProjectInput) => projectsApi.updateProject(id, data),
        onSuccess: () => {
            // prefix match: also refreshes items summary, stages, health and reports of this project
            qc.invalidateQueries({ queryKey: queryKeys.project(id) });
            qc.invalidateQueries({ queryKey: queryKeys.projects, exact: true });
            qc.invalidateQueries({ queryKey: queryKeys.dashboard });
        },
    });
}

export function useDeleteProject() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => projectsApi.deleteProject(id),
        onSuccess: (_, id) => {
            qc.removeQueries({ queryKey: queryKeys.project(id) });
            qc.invalidateQueries({ queryKey: queryKeys.projects, exact: true });
            qc.invalidateQueries({ queryKey: queryKeys.dashboard });
        },
    });
}