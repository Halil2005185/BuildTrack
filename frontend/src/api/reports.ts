import { api } from "./client";
import type { Report, CreateReportInput, UpdateReportInput } from "../types/report";

const base = (projectId: string) => `/projects/${projectId}/reports`;

export async function getReports(projectId: string): Promise<Report[]> {
    const res = await api.get<{ reports: Report[] }>(base(projectId));
    return res.data.reports;
}

export async function createReport(projectId: string, data: CreateReportInput): Promise<Report> {
    const res = await api.post<{ report: Report }>(base(projectId), data);
    return res.data.report;
}

export async function updateReport(projectId: string, reportId: string, data: UpdateReportInput): Promise<Report> {
    const res = await api.patch<{ report: Report }>(`${base(projectId)}/${reportId}`, data);
    return res.data.report;
}

export async function deleteReport(projectId: string, reportId: string): Promise<void> {
    await api.delete(`${base(projectId)}/${reportId}`);
}

// ----- Photos -----

export async function addPhoto(projectId: string, reportId: string, photo: Blob): Promise<void> {
    await api.post(`${base(projectId)}/${reportId}/photos`, photo, { headers: { "Content-Type": "image/jpeg" } });
}

export async function getPhoto(projectId: string, reportId: string, photoId: string): Promise<Blob> {
    const res = await api.get<Blob>(`${base(projectId)}/${reportId}/photos/${photoId}`, { responseType: "blob" });
    return res.data;
}

export async function deletePhoto(projectId: string, reportId: string, photoId: string): Promise<void> {
    await api.delete(`${base(projectId)}/${reportId}/photos/${photoId}`);
}
