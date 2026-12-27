import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as employeesApi from "../api/projectEmployees";

export function useProjectEmployees(projectId: string) {
    return useQuery({ queryKey: queryKeys.projectEmployees(projectId), queryFn: () => employeesApi.getProjectEmployees(projectId) });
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
