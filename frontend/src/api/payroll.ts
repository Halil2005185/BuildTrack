import { api } from "./client";
import type { PageQuery } from "../types/page";
import type { PayRateInput, Payroll, PayrollRow, PayrollRules } from "../types/payroll";

// GET /payroll?month=2026-12: one page of the people, and the numbers of the whole month
export async function getPayroll(month: string, query: PageQuery) {
    const res = await api.get<Payroll>("/payroll", { params: { ...query, month } });
    return res.data;
}

// GET /payroll/ids: everyone who matches, on all pages
export async function getPayrollIds(month: string, query: PageQuery) {
    const res = await api.get<{ ids: string[] }>("/payroll/ids", { params: { ...query, month } });
    return res.data.ids;
}

// GET /payroll/all: everyone, for the Excel file
export async function getWholePayroll(month: string) {
    const res = await api.get<{ people: PayrollRow[] }>("/payroll/all", { params: { month } });
    return res.data.people;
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
