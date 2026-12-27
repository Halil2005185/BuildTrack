import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as attendanceApi from "../api/attendance";
import type { PageQuery } from "../types/page";
import type { ByHandInput } from "../types/attendance";

/** One page of a day; without a day it is today. Asks again every 3 seconds, so a scan appears while the worker is still there. */
export function useAttendanceDay(projectId: string, query: PageQuery) {
    return useQuery({
        queryKey: [...queryKeys.attendance(projectId), query],
        queryFn: () => attendanceApi.getAttendanceDay(projectId, query),
        refetchInterval: 3_000,
        placeholderData: keepPreviousData,
    });
}

export function useCreateAttendanceCode(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: () => attendanceApi.createAttendanceCode(projectId),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.attendance(projectId) }),
    });
}

export function useSetWorkHours(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (v: { workStart: string; workEnd: string }) => attendanceApi.setWorkHours(projectId, v.workStart, v.workEnd),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.attendance(projectId) }),
    });
}

export function useSaveByHand(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: ByHandInput) => attendanceApi.saveAttendanceByHand(projectId, data),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.attendance(projectId) }),
    });
}

export function useDeleteAttendance(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (recordId: string) => attendanceApi.deleteAttendance(projectId, recordId),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.attendance(projectId) }),
    });
}

export function useMyAttendance(projectId: string, query: PageQuery) {
    return useQuery({
        queryKey: [...queryKeys.attendance(projectId), "me", query],
        queryFn: () => attendanceApi.getMyAttendance(projectId, query),
        placeholderData: keepPreviousData,
    });
}

export function useScannedCode(code: string) {
    return useQuery({
        queryKey: queryKeys.attendanceCode(code),
        queryFn: () => attendanceApi.openAttendanceCode(code),
        retry: false,
        staleTime: 0,
        refetchOnWindowFocus: false,
    });
}

export function useRecordAttendance(code: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (action: "in" | "out") => attendanceApi.recordAttendance(code, action),
        onSuccess: (result) => qc.invalidateQueries({ queryKey: queryKeys.attendance(result.projectId) }),
    });
}
