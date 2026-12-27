import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "./queryKeys";
import * as payrollApi from "../api/payroll";
import type { PageQuery } from "../types/page";

export function usePayroll(month: string, query: PageQuery, enabled: boolean) {
    return useQuery({
        queryKey: [...queryKeys.payroll, month, query],
        queryFn: () => payrollApi.getPayroll(month, query),
        placeholderData: keepPreviousData,
        enabled,
        staleTime: 0,   // the attendance may have changed
    });
}

/** Every change can count for other months too, so all of them are asked again. */
function usePayrollChange<T>(mutationFn: (value: T) => Promise<void>) {
    const qc = useQueryClient();
    return useMutation({ mutationFn, onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.payroll }) });
}

export const useSetPayRates = () => usePayrollChange(payrollApi.setPayRates);
export const useSetPayRules = () => usePayrollChange(payrollApi.setPayRules);
export const useCloseMonth = () => usePayrollChange(payrollApi.closeMonth);
export const useOpenMonth = () => usePayrollChange(payrollApi.openMonth);
