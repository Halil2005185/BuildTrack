
import { api } from "./client";
import type { CostItem, BudgetSummary, CreateItemInput, UpdateItemInput } from "../types/costItem";

const base = (projectId: string) => `/projects/${projectId}/items`;

// GET /projects/:projectId/items
export async function getItems(projectId: string) {
    const res = await api.get<{ items: CostItem[]; summary: BudgetSummary }>(base(projectId));
    return res.data;
}

// POST /projects/:projectId/items
export async function createItem(projectId: string, data: CreateItemInput) {
    const res = await api.post<{ item: CostItem; summary: BudgetSummary }>(base(projectId), data);
    return res.data;
}

// PATCH /projects/:projectId/items/:itemId
export async function updateItem(projectId: string, itemId: string, data: UpdateItemInput) {
    const res = await api.patch<{ item: CostItem; summary: BudgetSummary }>(
        `${base(projectId)}/${itemId}`, data
    );
    return res.data;
}

// DELETE /projects/:projectId/items/:itemId
export async function deleteItem(projectId: string, itemId: string) {
    const res = await api.delete<{ summary: BudgetSummary }>(`${base(projectId)}/${itemId}`);
    return res.data;
}