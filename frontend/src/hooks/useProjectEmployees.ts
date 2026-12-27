import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as employeesApi from "../api/projectEmployees";
import type { PageQuery } from "../types/page";

export function useProjectEmployees(projectId: string, query: PageQuery) {
    return useQuery({
        queryKey: [...queryKeys.projectEmployees(projectId), query],
        queryFn: () => employeesApi.getProjectEmployees(projectId, query),
        placeholderData: keepPreviousData,
    });
}

/** Who is on the project now, to start the choice with. */
export function useEmployeesOnProject(projectId: string) {
    return useQuery({
        queryKey: [...queryKeys.projectEmployees(projectId), "chosen"],
        queryFn: () => employeesApi.getProjectEmployeeIds(projectId, { chosen: true }),
        gcTime: 0,
    });
}

export function useSetProjectEmployees(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (employeeIds: string[]) => employeesApi.setProjectEmployees(projectId, employeeIds),
        onSuccess: () => Promise.all([
            qc.invalidateQueries({ queryKey: queryKeys.projectEmployees(projectId) }),
            qc.invalidateQueries({ queryKey: queryKeys.attendance(projectId) }),
            qc.invalidateQueries({ queryKey: queryKeys.accounts() }),
        ]),
    });
}
