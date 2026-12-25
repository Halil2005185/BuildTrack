import { api } from "./client";
import type { BuildingDesign } from "../types/model";

const base = (projectId: string) => `/projects/${projectId}/designs`;

// GET /designs: which buildings have a GLB file
export async function getDesigns(projectId: string) {
    const res = await api.get<{ designs: BuildingDesign[] }>(base(projectId));
    return res.data.designs;
}

// GET /designs/:buildingId: the GLB file
export async function getDesignFile(projectId: string, buildingId: string) {
    const res = await api.get<ArrayBuffer>(`${base(projectId)}/${buildingId}`, { responseType: "arraybuffer" });
    return res.data;
}

// PUT /designs/:buildingId: upload a GLB file (replaces the old one)
export async function uploadDesign(projectId: string, buildingId: string, file: File, onProgress: (percent: number) => void) {
    const res = await api.put<{ design: BuildingDesign }>(`${base(projectId)}/${buildingId}`, file, {
        params: { fileName: file.name },
        headers: { "Content-Type": "model/gltf-binary" },
        onUploadProgress: (event) => onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
    });
    return res.data.design;
}

// DELETE /designs/:buildingId
export async function deleteDesign(projectId: string, buildingId: string) {
    await api.delete(`${base(projectId)}/${buildingId}`);
}
