import { api } from "./client";
import type { PayRateInput, Payroll, PayrollRules } from "../types/payroll";

// GET /payroll?month=2026-12
export async function getPayroll(month: string) {
    const res = await api.get<Payroll>("/payroll", { params: { month } });
    return res.data;
}

// PUT /payroll/rates
export async function setPayRates(data: PayRateInput) {
    await api.put("/payroll/rates", data);
}

// PUT /payroll/rules
export async function setPayRules(rules: PayrollRules) {
    await api.put("/payroll/rules", rules);
}

// POST /payroll/close: keeps the numbers as they are now
export async function closeMonth(month: string) {
    await api.post("/payroll/close", { month });
}

// POST /payroll/open: calculates the month again
export async function openMonth(month: string) {
    await api.post("/payroll/open", { month });
}
