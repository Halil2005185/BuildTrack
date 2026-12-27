import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as reportsApi from "../api/reports";
import type { PageQuery } from "../types/page";
import type { CreateReportInput, NewPhoto, UpdateReportInput } from "../types/report";

export function useReports(projectId: string, query: PageQuery) {
    return useQuery({
        queryKey: [...queryKeys.reports(projectId), query],
        queryFn: () => reportsApi.getReports(projectId, query),
        placeholderData: keepPreviousData,
    });
}

/** All of them between two dates, for the PDF. */
export function useReportsBetween(projectId: string, from: string, to: string) {
    return useQuery({
        queryKey: [...queryKeys.reports(projectId), from, to],
        queryFn: () => reportsApi.getReportsBetween(projectId, from, to),
        placeholderData: keepPreviousData,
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

// ----- Photos -----

/** The address of a photo in the memory of the browser. It never changes, so it is kept until the page is closed. */
export function useReportPhoto(projectId: string, reportId: string, photoId: string, enabled: boolean) {
    return useQuery({
        queryKey: queryKeys.reportPhoto(projectId, photoId),
        queryFn: async () => URL.createObjectURL(await reportsApi.getPhoto(projectId, reportId, photoId)),
        staleTime: Infinity,
        gcTime: Infinity,
        enabled,
    });
}

/** Sends the photos one by one, and gives back those that failed. */
export function useAddPhotos(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: async ({ reportId, photos }: { reportId: string; photos: NewPhoto[] }) => {
            const failed: NewPhoto[] = [];
            for (const photo of photos) await reportsApi.addPhoto(projectId, reportId, photo.file).catch(() => failed.push(photo));
            return failed;
        },
        onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.reports(projectId) }),
    });
}

export function useDeletePhoto(projectId: string, reportId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (photoId: string) => reportsApi.deletePhoto(projectId, reportId, photoId),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.reports(projectId) }),
    });
}
