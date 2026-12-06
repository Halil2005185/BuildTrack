import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as employeesApi from "../api/employees";
import type { CreateEmployeeInput } from "../types/employee";

export function useEmployees() {
    return useQuery({
        queryKey: queryKeys.employees,
        queryFn: employeesApi.getEmployees,
    });
}

export function useCreateEmployee() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateEmployeeInput) => employeesApi.createEmployee(data),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.employees }),
    });
}

export function useResetEmployeePassword() {
    return useMutation({
        mutationFn: ({ id, password }: { id: string; password: string }) =>
            employeesApi.resetEmployeePassword(id, password),
    });
}

export function useDeleteEmployee() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => employeesApi.deleteEmployee(id),
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.employees }),
    });
}
