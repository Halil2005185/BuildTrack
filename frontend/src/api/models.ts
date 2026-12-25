import { api } from "./client";
import type { BuildingModel } from "../types/model";
import type { Building } from "../types/stage";

const base = (projectId: string) => `/projects/${projectId}/models`;

// GET /models: which buildings have a 3D model
export async function getModels(projectId: string) {
    const res = await api.get<{ models: BuildingModel[] }>(base(projectId));
    return res.data.models;
}

// GET /models/:buildingId: the model file
export async function getModelFile(projectId: string, buildingId: string) {
    const res = await api.get<ArrayBuffer>(`${base(projectId)}/${buildingId}`, { responseType: "arraybuffer" });
    return res.data;
}

// POST /models: adds the buildings found in an IFC file, with their floors and 3D models
export async function importBuildings(projectId: string, file: File, onProgress: (percent: number) => void) {
    const res = await api.post<{ buildings: Building[] }>(base(projectId), file, {
        params: { fileName: file.name },
        headers: { "Content-Type": "application/octet-stream" },
        onUploadProgress: (event) => onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
    });
    return res.data.buildings;
}

// PUT /models/:buildingId: upload an IFC file (replaces the old model)
export async function uploadModel(projectId: string, buildingId: string, file: File, onProgress: (percent: number) => void) {
    const res = await api.put<{ model: BuildingModel }>(`${base(projectId)}/${buildingId}`, file, {
        params: { fileName: file.name },
        headers: { "Content-Type": "application/octet-stream" },
        onUploadProgress: (event) => onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
    });
    return res.data.model;
}

// DELETE /models/:buildingId
export async function deleteModel(projectId: string, buildingId: string) {
    await api.delete(`${base(projectId)}/${buildingId}`);
}
