import { fork } from "child_process";
import { createWriteStream } from "fs";
import { mkdtemp, open, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { fileURLToPath } from "url";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { ModelSummary } from "../types/model.types";
import { canEdit, getProject } from "./project.service";
import * as buildingRepo from "../repositories/building.repository";
import * as modelRepo from "../repositories/model.repository";

// 3D models of the buildings: the engineer uploads an IFC file, the server turns it into
// a small model (src/ifc/convertIfc.ts) and keeps only that.

const MAX_FILE_MB = 200;
const MAX_MINUTES = 5;

async function getEditableBuilding(user: TokenPayload, projectId: string, buildingId: string) {
    const project = await getProject(user, projectId);
    if (!canEdit(user, project)) throw new AppError("You do not have permission to edit this project", 403);
    const building = await buildingRepo.findBuilding(projectId, buildingId);
    if (!building) throw new AppError("Building not found", 404);
    return building;
}

// Saves the request body to a file, and stops when it gets too big.
async function receive(body: Readable, file: string) {
    let size = 0;
    const limit = new Transform({
        transform(chunk: Buffer, _encoding, done) {
            size += chunk.length;
            if (size > MAX_FILE_MB * 1024 * 1024) done(new AppError(`The file is too big (${MAX_FILE_MB} MB at most)`, 413));
            else done(null, chunk);
        },
    });
    await pipeline(body, limit, createWriteStream(file));
}

async function isIfc(file: string): Promise<boolean> {
    const handle = await open(file);
    try {
        const { buffer, bytesRead } = await handle.read(Buffer.alloc(64), 0, 64, 0);
        return buffer.subarray(0, bytesRead).toString("latin1").includes("ISO-10303-21");
    } finally {
        await handle.close();
    }
}

function runConverter(input: string, output: string): Promise<ModelSummary> {
    const script = new URL(`../ifc/convertProcess${path.extname(fileURLToPath(import.meta.url))}`, import.meta.url);
    return new Promise((resolve, reject) => {
        const child = fork(fileURLToPath(script), [input, output]);
        const timer = setTimeout(() => child.kill("SIGKILL"), MAX_MINUTES * 60_000);
        let answer: { summary?: ModelSummary; error?: string } | null = null;
        child.on("message", (message) => { answer = message as typeof answer; });
        child.on("error", reject);
        child.on("close", () => {
            clearTimeout(timer);
            if (answer?.summary) return resolve(answer.summary);
            if (answer?.error === "NO_GEOMETRY") return reject(new AppError("This IFC file has no 3D shapes in it", 422));
            if (answer?.error) console.error("IFC conversion failed:", answer.error);
            reject(new AppError("This IFC file could not be read. Try exporting it again as IFC 2x3 or IFC 4", 422));
        });
    });
}

// One file at a time: big models need a lot of memory.
let queue: Promise<unknown> = Promise.resolve();
function convert(input: string, output: string): Promise<ModelSummary> {
    const job = queue.then(() => runConverter(input, output));
    queue = job.catch(() => undefined);
    return job;
}

export async function listModels(user: TokenPayload, projectId: string) {
    await getProject(user, projectId);
    return modelRepo.findModels(projectId);
}

/** The model file, already gzipped. */
export async function getModelData(user: TokenPayload, projectId: string, buildingId: string) {
    await getProject(user, projectId);
    const data = await modelRepo.findModelData(projectId, buildingId);
    if (!data) throw new AppError("This building has no 3D model", 404);
    return data;
}

export async function uploadModel(
    user: TokenPayload, projectId: string, buildingId: string, fileName: string, body: Readable
) {
    await getEditableBuilding(user, projectId, buildingId);
    const folder = await mkdtemp(path.join(tmpdir(), "buildtrack-ifc-"));
    try {
        const input = path.join(folder, "model.ifc");
        const output = path.join(folder, "model.bin");
        await receive(body, input);
        if (!(await isIfc(input))) throw new AppError("This is not an IFC file", 422);
        const summary = await convert(input, output);
        return await modelRepo.saveModel(buildingId, { fileName, data: await readFile(output), summary, userId: user.userId });
    } finally {
        await rm(folder, { recursive: true, force: true });
    }
}

export async function deleteModel(user: TokenPayload, projectId: string, buildingId: string) {
    await getEditableBuilding(user, projectId, buildingId);
    await modelRepo.deleteModel(buildingId);
}
