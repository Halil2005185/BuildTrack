import { fork } from "child_process";
import { randomUUID } from "crypto";
import { createWriteStream } from "fs";
import { mkdtemp, open, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { fileURLToPath } from "url";
import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { ConvertedModel } from "../types/model.types";
import { withTransaction } from "../config/db";
import { insertBuilding } from "./building.service";
import { canEdit, getProject } from "./project.service";
import * as buildingRepo from "../repositories/building.repository";
import * as modelRepo from "../repositories/model.repository";

// 3D models of the buildings: the engineer uploads an IFC file, the server turns it into
// a small model (src/ifc/convertIfc.ts) and keeps only that.

const MAX_FILE_MB = 200;
const MAX_MINUTES = 5;
const MAX_BUILDINGS = 50;

async function getEditableProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    if (!canEdit(user, project)) throw new AppError("You do not have permission to edit this project", 403);
    return project;
}

async function getEditableBuilding(user: TokenPayload, projectId: string, buildingId: string) {
    await getEditableProject(user, projectId);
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

type Mode = "split" | "whole";
type Found = Omit<ConvertedModel, "data">;

function runConverter(input: string, output: string, mode: Mode): Promise<Found[]> {
    const script = new URL(`../ifc/convertProcess${path.extname(fileURLToPath(import.meta.url))}`, import.meta.url);
    return new Promise((resolve, reject) => {
        const child = fork(fileURLToPath(script), [input, output, mode]);
        const timer = setTimeout(() => child.kill("SIGKILL"), MAX_MINUTES * 60_000);
        let answer: { models?: Found[]; error?: string } | null = null;
        child.on("message", (message) => { answer = message as typeof answer; });
        child.on("error", reject);
        child.on("close", () => {
            clearTimeout(timer);
            if (answer?.models) return resolve(answer.models);
            if (answer?.error === "NO_GEOMETRY") return reject(new AppError("This IFC file has no 3D shapes in it", 422));
            if (answer?.error) console.error("IFC conversion failed:", answer.error);
            reject(new AppError("This IFC file could not be read. Try exporting it again as IFC 2x3 or IFC 4", 422));
        });
    });
}

// One file at a time: big models need a lot of memory.
let queue: Promise<unknown> = Promise.resolve();
function convert(input: string, output: string, mode: Mode): Promise<Found[]> {
    const job = queue.then(() => runConverter(input, output, mode));
    queue = job.catch(() => undefined);
    return job;
}

// Receives an IFC file and turns it into models: one, or one for each building in the file.
async function readIfc(body: Readable, mode: Mode): Promise<ConvertedModel[]> {
    const folder = await mkdtemp(path.join(tmpdir(), "buildtrack-ifc-"));
    try {
        const input = path.join(folder, "model.ifc");
        await receive(body, input);
        if (!(await isIfc(input))) throw new AppError("This is not an IFC file", 422);
        const found = await convert(input, folder, mode);
        return await Promise.all(found.map(async (model, i) => ({ ...model, data: await readFile(path.join(folder, `${i}.bin`)) })));
    } finally {
        await rm(folder, { recursive: true, force: true });
    }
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
    const [model] = await readIfc(body, "whole");
    return modelRepo.saveModel(buildingId, { fileName, data: model.data, summary: model.summary, userId: user.userId });
}

// "Tower A", or "Building 2" when the file gives no name. Never a name the site already uses.
function freeName(name: string, used: Set<string>): string {
    const wanted = name.slice(0, 90);
    let result = wanted;
    for (let n = 1; !result || used.has(result.toLowerCase()); n++) {
        result = wanted ? `${wanted} (${n + 1})` : `Building ${n}`;
    }
    used.add(result.toLowerCase());
    return result;
}

// Adds the buildings of an IFC file to the site, with their floors, basements, stages and 3D models.
// All of them or, if anything fails, none.
export async function importBuildings(user: TokenPayload, projectId: string, fileName: string, body: Readable) {
    const project = await getEditableProject(user, projectId);
    const models = await readIfc(body, "split");
    if (models.length > MAX_BUILDINGS) throw new AppError(`This file has ${models.length} buildings (${MAX_BUILDINGS} at most)`, 422);

    const used = new Set((await buildingRepo.findBuildings(projectId)).map((b) => b.name.toLowerCase()));
    const siteId = randomUUID();
    return withTransaction(async (client) => {
        const buildings = [];
        for (const { name, data, summary } of models) {
            const building = {
                name: freeName(name, used),
                floors: Math.min(200, Math.max(1, summary.floors)),
                basements: Math.min(10, Math.max(0, summary.basements)),
            };
            const id = await insertBuilding(client, project, building);
            const placed = summary.place ? { ...summary, siteId } : summary;
            await modelRepo.saveModel(id, { fileName, data, summary: placed, userId: user.userId }, client);
            buildings.push({ id, ...building });
        }
        return buildings;
    });
}

export async function deleteModel(user: TokenPayload, projectId: string, buildingId: string) {
    await getEditableBuilding(user, projectId, buildingId);
    await modelRepo.deleteModel(buildingId);
}
