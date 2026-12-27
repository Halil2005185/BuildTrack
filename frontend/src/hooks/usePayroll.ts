import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as payrollApi from "../api/payroll";

export function usePayroll(month: string, enabled: boolean) {
    return useQuery({
        queryKey: [...queryKeys.payroll, month],
        queryFn: () => payrollApi.getPayroll(month),
        placeholderData: keepPreviousData,
        enabled,
        staleTime: 0,   // the attendance may have changed
    });
}

export function useSetPayRates() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: payrollApi.setPayRates,
        onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.payroll }),   // it can count for other months too
    });
}
