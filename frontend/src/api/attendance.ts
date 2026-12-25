import { api } from "./client";
import type { AttendanceDay, AttendanceRecord, ScannedCode } from "../types/attendance";

// GET /projects/:projectId/attendance: who came on a day (left out = today)
export async function getAttendanceDay(projectId: string, day?: string) {
    const res = await api.get<AttendanceDay>(`/projects/${projectId}/attendance`, { params: { day } });
    return res.data;
}

// POST /projects/:projectId/attendance/code: today's QR code (replaces the old one)
export async function createAttendanceCode(projectId: string) {
    await api.post(`/projects/${projectId}/attendance/code`);
}

// DELETE /projects/:projectId/attendance/:recordId
export async function deleteAttendance(projectId: string, recordId: string) {
    await api.delete(`/projects/${projectId}/attendance/${recordId}`);
}

// GET /projects/:projectId/attendance/me: my own days
export async function getMyAttendance(projectId: string) {
    const res = await api.get<{ records: AttendanceRecord[] }>(`/projects/${projectId}/attendance/me`);
    return res.data.records;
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
