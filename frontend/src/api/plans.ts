import { api } from "./client";
import type { Plan } from "../types/plan";

const base = (projectId: string) => `/projects/${projectId}/plans`;

export async function getPlans(projectId: string) {
    const res = await api.get<{ plans: Plan[] }>(base(projectId));
    return res.data.plans;
}

export async function uploadPlan(projectId: string, name: string, file: File, onProgress: (percent: number) => void) {
    await api.post(base(projectId), file, {
        params: { name },
        headers: { "Content-Type": "application/pdf" },
        onUploadProgress: (event) => onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
    });
}

export async function deletePlan(projectId: string, planId: string) {
    await api.delete(`${base(projectId)}/${planId}`);
}

/** An address of the PDF that the browser can open by itself. It works for a few minutes. */
export async function getPlanLink(projectId: string, planId: string) {
    const res = await api.post<{ key: string }>(`${base(projectId)}/${planId}/key`);
    return new URL(`${api.defaults.baseURL}/plans/${res.data.key}`, window.location.origin).href;
}
