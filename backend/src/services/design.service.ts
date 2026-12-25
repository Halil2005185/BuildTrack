import { mkdtemp, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { Readable } from "stream";
import { AppError } from "../utils/AppError";
import { receiveFile } from "../utils/receiveFile";
import { TokenPayload } from "../utils/jwt";
import { getProject } from "./project.service";
import { getEditableBuilding } from "./model.service";
import * as designRepo from "../repositories/design.repository";

// Realistic designs: a GLB file per building, shown as "Finished building" on the 3D page.
// The file is kept as it is; only the browser opens it.

const MAX_FILE_MB = 60;
const NOT_SUPPORTED: Record<string, string> = {
    KHR_draco_mesh_compression: "Draco compression",
    KHR_texture_basisu: "KTX2 textures",
};

// A GLB is: "glTF", version, length, then a JSON part that lists what is inside.
function checkGlb(file: Buffer) {
    const broken = new AppError("This GLB file could not be read. Try exporting it again as glTF Binary (.glb)", 422);
    if (file.length < 20 || file.toString("latin1", 0, 4) !== "glTF") throw new AppError("This is not a GLB file", 422);
    if (file.readUInt32LE(4) !== 2 || file.readUInt32LE(8) > file.length) throw broken;

    let content: { extensionsRequired?: string[]; meshes?: unknown[]; buffers?: { uri?: string }[]; images?: { uri?: string }[] };
    try {
        content = JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12)));
    } catch {
        throw broken;
    }
    if (!content.meshes?.length) throw new AppError("This GLB file has no 3D shapes in it", 422);
    const extension = content.extensionsRequired?.find((name) => NOT_SUPPORTED[name]);
    if (extension) throw new AppError(`This file uses ${NOT_SUPPORTED[extension]}. Export it again with compression turned off`, 422);
    if ([...(content.buffers ?? []), ...(content.images ?? [])].some((part) => part.uri && !part.uri.startsWith("data:"))) {
        throw new AppError("This file needs other files next to it. Export it as one .glb file with its textures inside", 422);
    }
}

export async function listDesigns(user: TokenPayload, projectId: string) {
    await getProject(user, projectId);
    return designRepo.findDesigns(projectId);
}

export async function getDesignData(user: TokenPayload, projectId: string, buildingId: string) {
    await getProject(user, projectId);
    const data = await designRepo.findDesignData(projectId, buildingId);
    if (!data) throw new AppError("This building has no design file", 404);
    return data;
}

export async function uploadDesign(
    user: TokenPayload, projectId: string, buildingId: string, fileName: string, body: Readable
) {
    await getEditableBuilding(user, projectId, buildingId);
    const folder = await mkdtemp(path.join(tmpdir(), "buildtrack-glb-"));
    try {
        const file = path.join(folder, "design.glb");
        await receiveFile(body, file, MAX_FILE_MB);
        const data = await readFile(file);
        checkGlb(data);
        return await designRepo.saveDesign(buildingId, { fileName, data, userId: user.userId });
    } finally {
        await rm(folder, { recursive: true, force: true });
    }
}

export async function deleteDesign(user: TokenPayload, projectId: string, buildingId: string) {
    await getEditableBuilding(user, projectId, buildingId);
    await designRepo.deleteDesign(buildingId);
}
