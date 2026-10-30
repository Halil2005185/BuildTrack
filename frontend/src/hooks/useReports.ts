import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as reportsApi from "../api/reports";
import type { CreateReportInput, UpdateReportInput } from "../types/report";

export function useReports(projectId: string | undefined) {
    return useQuery({
        queryKey: queryKeys.reports(projectId ?? ""),
        queryFn: () => reportsApi.getReports(projectId!),
        enabled: !!projectId,
    });
}

export function useCreateReport(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateReportInput) => reportsApi.createReport(projectId, data),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.reports(projectId) }),
    });
}

export function useUpdateReport(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ reportId, data }: { reportId: string; data: UpdateReportInput }) =>
            reportsApi.updateReport(projectId, reportId, data),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.reports(projectId) }),
    });
}

export function useDeleteReport(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (reportId: string) => reportsApi.deleteReport(projectId, reportId),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.reports(projectId) }),
    });
}