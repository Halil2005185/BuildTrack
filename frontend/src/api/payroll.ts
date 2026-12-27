import { api } from "./client";
import type { PayRateInput, PayrollRow } from "../types/payroll";

// GET /payroll?month=2026-12
export async function getPayroll(month: string) {
    const res = await api.get<{ people: PayrollRow[] }>("/payroll", { params: { month } });
    return res.data.people;
}

// PUT /payroll/rates
export async function setPayRates(data: PayRateInput) {
    await api.put("/payroll/rates", data);
}
