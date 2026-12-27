import { api } from "./client";
import type { PageQuery } from "../types/page";
import type { AttendanceDay, AttendanceRecord, ByHandInput, ScannedCode } from "../types/attendance";

// GET /projects/:projectId/attendance: one page of who came on a day (left out = today) and who did not
export async function getAttendanceDay(projectId: string, query: PageQuery) {
    const res = await api.get<AttendanceDay>(`/projects/${projectId}/attendance`, { params: query });
    return res.data;
}

// GET /projects/:projectId/attendance/ids: everyone who matches, on all pages
export async function getAttendanceIds(projectId: string, query: PageQuery) {
    const res = await api.get<{ ids: string[] }>(`/projects/${projectId}/attendance/ids`, { params: query });
    return res.data.ids;
}

// POST /projects/:projectId/attendance/code: today's QR code (replaces the old one)
export async function createAttendanceCode(projectId: string) {
    await api.post(`/projects/${projectId}/attendance/code`);
}

// PUT /projects/:projectId/attendance/hours
export async function setWorkHours(projectId: string, workStart: string, workEnd: string) {
    await api.put(`/projects/${projectId}/attendance/hours`, { workStart, workEnd });
}

// PUT /projects/:projectId/attendance/records: times written by hand
export async function saveAttendanceByHand(projectId: string, data: ByHandInput) {
    await api.put(`/projects/${projectId}/attendance/records`, data);
}

// GET /projects/:projectId/attendance/at-work: how many are at work now
export async function getAtWork(projectId: string) {
    const res = await api.get<{ count: number }>(`/projects/${projectId}/attendance/at-work`);
    return res.data.count;
}

// DELETE /projects/:projectId/attendance/:recordId: the whole day of that person
export async function deleteAttendance(projectId: string, recordId: string) {
    await api.delete(`/projects/${projectId}/attendance/${recordId}`);
}

// GET /projects/:projectId/attendance/me: my own days
export async function getMyAttendance(projectId: string, query: PageQuery) {
    const res = await api.get<{ records: AttendanceRecord[]; total: number }>(`/projects/${projectId}/attendance/me`, { params: query });
    return res.data;
}

// GET /attendance/:code: after scanning
export async function openAttendanceCode(code: string) {
    const res = await api.get<ScannedCode>(`/attendance/${code}`);
    return res.data;
}

// POST /attendance/:code
export async function recordAttendance(code: string, action: "in" | "out") {
    const res = await api.post<ScannedCode>(`/attendance/${code}`, { action });
    return res.data;
}
