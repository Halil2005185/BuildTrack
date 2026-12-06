import { api } from "./client";
import type { CreateEmployeeInput, Employee } from "../types/employee";

// GET /employees: الموظفون الذين أضافهم هذا المهندس
export async function getEmployees(): Promise<Employee[]> {
    const res = await api.get<{ employees: Employee[] }>("/employees");
    return res.data.employees;
}

// POST /employees: إنشاء حساب موظف جديد
export async function createEmployee(data: CreateEmployeeInput): Promise<Employee> {
    const res = await api.post<{ employee: Employee }>("/employees", data);
    return res.data.employee;
}

// PATCH /employees/:id/password: تغيير كلمة المرور
export async function resetEmployeePassword(id: string, password: string): Promise<void> {
    await api.patch(`/employees/${id}/password`, { password });
}

// DELETE /employees/:id
export async function deleteEmployee(id: string): Promise<void> {
    await api.delete(`/employees/${id}`);
}
