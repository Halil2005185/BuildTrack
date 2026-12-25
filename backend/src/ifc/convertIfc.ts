import * as WebIFC from "web-ifc";
import { MeshoptSimplifier } from "meshoptimizer";
import { gzipSync } from "zlib";
import { ConvertedModel, ModelMesh, ModelPart, ModelSummary } from "../types/model.types";

// Turns an IFC file into a small 3D model for the browser:
//   1. read the floors (IfcBuildingStorey) and every element's shape
//   2. put each element on its floor and give it a part (structure, walls, frames, ...)
//   3. reduce the number of triangles and pack everything into one compressed file per building
//
// File layout (gzip): [header length: uint32][header: JSON][numbers used by the header's meshes]

const MAX_TRIANGLES = 450_000;      // for one building
const SMALL_SHAPE = 600;            // shapes this simple are never reduced roughly
const FLOOR_MIN_HEIGHT = 1.6;       // storeys closer than this (metres) are the same floor
const SURROUNDINGS = 80;            // keep this many metres around the building
const ROOF_NAME = /roof|dach|parapet|attic|toit|çatı|cati|سطح/i;

type Vec3 = [number, number, number];
interface Storey { id: number; name: string; elevation: number; y: number; count: number }
interface Level { name: string; y: number; floor: number | null; roof: boolean }
interface Element {
    id: number; type: string; name: string; part: ModelPart;
    pieces: { geometry: number; matrix: number[]; color: number[] }[];
    lo: Vec3; hi: Vec3;
}
type Shapes = Map<number, { points: Float32Array; index: Uint32Array; uses: number; exact: boolean }>;

const STRUCTURE = /^IFC(SLAB|COLUMN|BEAM|FOOTING|PILE|STAIR|RAMP|ROOF|REINFORCING|TENDON|MEMBER)/;
const WATER = /^IFC(FLOW|SANITARY|PIPE|PUMP|TANK|VALVE|WASTE|BOILER|DUCT|FAN|AIR|HEAT|COIL|CHILLER|FIRE)/;
const ELECTRICAL = /^IFC(LIGHT|LAMP|CABLE|ELECTRIC|OUTLET|SWITCH|JUNCTION|ALARM|SENSOR|COMMUNICATION|TRANSFORMER|SOLAR)/;

const SCENERY = /tree|shrub|plant|people|person|\b(fe)?male\b/i;   // added for pictures, not part of the building

function partOf(type: string, parentType: string, name: string): ModelPart {
    const t = type.toUpperCase();
    const parent = parentType.toUpperCase();
    if (t.startsWith("IFCWALL")) return "walls";
    if (t.startsWith("IFCWINDOW") || t.startsWith("IFCDOOR")) return "frames";
    if (t.startsWith("IFCCURTAINWALL") || t.startsWith("IFCPLATE") || parent.startsWith("IFCCURTAINWALL")) return "facades";
    if (STRUCTURE.test(t)) return "structure";
    if (t.startsWith("IFCCOVERING")) return "ceilings";
    if (ELECTRICAL.test(t)) return "electrical";
    if (WATER.test(t)) return "water";
    if (t.startsWith("IFCGEOGRAPHIC") && SCENERY.test(name)) return "surroundings";
    if (t.startsWith("IFCSITE") || t.startsWith("IFCGEOGRAPHIC")) return "site";
    if (t.startsWith("IFCBUILDINGELEMENTPROXY") && SCENERY.test(name)) return "surroundings";
    return "interior";
}

// Used only where the file has no real colour: many programs write the same plain grey for everything.
const PALETTE: Partial<Record<ModelPart, Vec3>> = {
    structure: [184, 180, 172], floor: [199, 160, 118], walls: [238, 231, 220], frames: [52, 54, 58],
    facades: [92, 98, 106], ceilings: [240, 237, 231], water: [244, 243, 240], electrical: [250, 214, 120],
    interior: [214, 200, 182], site: [196, 190, 178], surroundings: [226, 221, 210],
};
function colorOf(part: ModelPart, c: number[]): Vec3 {
    const rgb = [c[0], c[1], c[2]].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)) as Vec3;
    const grey = Math.max(...rgb) - Math.min(...rgb) < 8;
    const plain = grey && rgb[0] > 95 && rgb[0] < 200;
    return plain ? PALETTE[part] ?? rgb : rgb;
}

/** Metres per unit of length in the file. */
function lengthUnit(api: WebIFC.IfcAPI, model: number): number {
    const conversions = api.GetLineIDsWithType(model, WebIFC.IFCCONVERSIONBASEDUNIT);
    for (let i = 0; i < conversions.size(); i++) {
        const unit = api.GetLine(model, conversions.get(i), true);
        if (unit.UnitType?.value === "LENGTHUNIT") {
            const factor = Number(unit.ConversionFactor?.ValueComponent?.value);
            if (factor > 0) return factor * siPrefix(unit.ConversionFactor?.UnitComponent?.Prefix?.value);
        }
    }
    const units = api.GetLineIDsWithType(model, WebIFC.IFCSIUNIT);
    for (let i = 0; i < units.size(); i++) {
        const unit = api.GetLine(model, units.get(i));
        if (unit.UnitType?.value === "LENGTHUNIT") return siPrefix(unit.Prefix?.value);
    }
    return 1;
}
function siPrefix(prefix?: string): number {
    return prefix === "MILLI" ? 0.001 : prefix === "CENTI" ? 0.01 : prefix === "DECI" ? 0.1 : 1;
}

function readStoreys(api: WebIFC.IfcAPI, model: number, wanted: (storey: number) => boolean): Storey[] {
    const unit = lengthUnit(api, model);
    const ids = api.GetLineIDsWithType(model, WebIFC.IFCBUILDINGSTOREY);
    const storeys: Storey[] = [];
    for (let i = 0; i < ids.size(); i++) {
        if (!wanted(ids.get(i))) continue;
        const line = api.GetLine(model, ids.get(i));
        const elevation = Number(line.Elevation?.value ?? 0) * unit;
        let y = elevation;
        if (line.ObjectPlacement?.value) y = api.GetWorldTransformMatrix(model, line.ObjectPlacement.value)[14] * unit;
        storeys.push({ id: ids.get(i), name: String(line.Name?.value ?? `Level ${i + 1}`), elevation, y, count: 0 });
    }
    const links = api.GetLineIDsWithType(model, WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE);
    for (let i = 0; i < links.size(); i++) {
        const link = api.GetLine(model, links.get(i));
        const storey = storeys.find((s) => s.id === link.RelatingStructure?.value);
        if (storey) storey.count += link.RelatedElements.length;
    }
    // Helper levels (same floor, slightly different height) are dropped; the one with more elements stays.
    const kept: Storey[] = [];
    for (const storey of storeys.sort((a, b) => a.y - b.y)) {
        const last = kept[kept.length - 1];
        if (!last || storey.y - last.y >= FLOOR_MIN_HEIGHT) kept.push(storey);
        else if (storey.count > last.count) kept[kept.length - 1] = storey;
    }
    return kept;
}

/** Cuts triangles (9 numbers each) at a height and returns the side above or below it. */
function cut(points: number[], height: number, above: boolean): number[] {
    const out: number[] = [];
    const sign = above ? 1 : -1;
    for (let t = 0; t < points.length; t += 9) {
        const poly: Vec3[] = [];
        for (let i = 0; i < 3; i++) {
            const a = t + i * 3;
            const b = t + ((i + 1) % 3) * 3;
            const da = (points[a + 1] - height) * sign;
            const db = (points[b + 1] - height) * sign;
            if (da >= 0) poly.push([points[a], points[a + 1], points[a + 2]]);
            if (da >= 0 !== db >= 0) {
                const k = da / (da - db);
                poly.push([0, 1, 2].map((j) => points[a + j] + (points[b + j] - points[a + j]) * k) as Vec3);
            }
        }
        for (let i = 1; i + 1 < poly.length; i++) out.push(...poly[0], ...poly[i], ...poly[i + 1]);
    }
    return out;
}

/** What each element, storey, ... is part of. */
function readParents(api: WebIFC.IfcAPI, model: number): Map<number, number> {
    const parents = new Map<number, number>();
    const places = api.GetLineIDsWithType(model, WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE);
    for (let i = 0; i < places.size(); i++) {
        const line = api.GetLine(model, places.get(i));
        for (const child of line.RelatedElements) parents.set(child.value, line.RelatingStructure.value);
    }
    const groups = api.GetLineIDsWithType(model, WebIFC.IFCRELAGGREGATES);
    for (let i = 0; i < groups.size(); i++) {
        const line = api.GetLine(model, groups.get(i));
        for (const child of line.RelatedObjects) parents.set(child.value, line.RelatingObject.value);
    }
    return parents;
}

/** The buildings (IfcBuilding) in the file, and a way to find the building of any element. */
function readBuildings(api: WebIFC.IfcAPI, model: number, parents: Map<number, number>) {
    const buildings = new Map<number, string>();
    const ids = api.GetLineIDsWithType(model, WebIFC.IFCBUILDING);
    for (let i = 0; i < ids.size(); i++) {
        const line = api.GetLine(model, ids.get(i));
        const names = [line.LongName?.value, line.Name?.value].map((n) => String(n ?? "").trim());
        // Many programs write a filler instead of a name.
        buildings.set(ids.get(i), names.find((n) => /[\p{L}\p{N}]/u.test(n) && !/^((building|project)( name| number)?|default( building)?|unnamed|undefined|none|null|gebäude|bina|-|\d+)$/i.test(n.replace(/[^\p{L}\p{N}]+/gu, " ").trim())) ?? "");
    }
    const buildingOf = (id: number): number | undefined => {
        let at: number | undefined = id;
        for (let depth = 0; at !== undefined && depth < 30; depth++) {
            if (buildings.has(at)) return at;
            at = parents.get(at);
        }
        return undefined;
    };
    return { buildings, buildingOf };
}

function readShapes(api: WebIFC.IfcAPI, model: number, parents: Map<number, number>) {
    const typeName = (id: number) => api.GetNameFromTypeCode(api.GetLineType(model, id)) ?? "";

    const elements: Element[] = [];
    const shapes: Shapes = new Map();
    api.StreamAllMeshes(model, (mesh) => {
        const type = typeName(mesh.expressID);
        if (/^IFC(SPACE|OPENING|ANNOTATION|GRID|VIRTUAL)/i.test(type)) return;
        const parent = parents.get(mesh.expressID);
        const name = String(api.GetLine(model, mesh.expressID).Name?.value ?? "");
        const element: Element = {
            id: mesh.expressID, type, name,
            part: partOf(type, parent ? typeName(parent) : "", name), pieces: [],
            lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity],
        };
        for (let i = 0; i < mesh.geometries.size(); i++) {
            const placed = mesh.geometries.get(i);
            const key = placed.geometryExpressID;
            let shape = shapes.get(key);
            if (!shape) {
                const geometry = api.GetGeometry(model, key);
                const raw = api.GetVertexArray(geometry.GetVertexData(), geometry.GetVertexDataSize());
                const index = api.GetIndexArray(geometry.GetIndexData(), geometry.GetIndexDataSize()).slice();
                // Same corner = same point, so the shape can be simplified as one surface.
                const seen = new Map<string, number>();
                const points: number[] = [];
                const welded = index.map((v) => {
                    const p = [raw[v * 6], raw[v * 6 + 1], raw[v * 6 + 2]];
                    const k = p.map((n) => Math.round(n * 1e4)).join();
                    let at = seen.get(k);
                    if (at === undefined) { at = points.length / 3; seen.set(k, at); points.push(...p); }
                    return at;
                });
                shape = { points: new Float32Array(points), index: welded, uses: 0, exact: false };
                shapes.set(key, shape);
                geometry.delete();
            }
            if (!shape.index.length) continue;
            shape.uses++;
            // Walls and slabs are big flat shapes with holes: they must stay as drawn.
            if (element.part === "walls" || /SLAB|ROOF/i.test(type)) shape.exact = true;
            const matrix = [...placed.flatTransformation];
            element.pieces.push({ geometry: key, matrix, color: [placed.color.x, placed.color.y, placed.color.z, placed.color.w] });
            for (let v = 0; v < shape.points.length; v += 3) {
                for (let j = 0; j < 3; j++) {
                    const value = matrix[j] * shape.points[v] + matrix[4 + j] * shape.points[v + 1] + matrix[8 + j] * shape.points[v + 2] + matrix[12 + j];
                    if (value < element.lo[j]) element.lo[j] = value;
                    if (value > element.hi[j]) element.hi[j] = value;
                }
            }
        }
        // Architects keep a see-through block around the design (a "mass"): it is a sketch, not a part.
        const mass = /PROXY/i.test(type) && element.pieces.every((p) => p.color[3] < 0.9)
            && element.hi[1] - element.lo[1] > 5 && Math.max(element.hi[0] - element.lo[0], element.hi[2] - element.lo[2]) > 12;
        if (element.pieces.length && !mass) elements.push(element);
    });
    return { elements, shapes };
}

/** Finds the largest number of triangles each shape may keep, then simplifies the shapes that have more. */
function simplifyShapes(shapes: Shapes, budget: number) {
    const list = [...shapes.values()];
    const total = (cap: number) => list.reduce((sum, s) => sum + s.uses * Math.min(s.index.length / 3, cap), 0);
    let cap = 20_000;
    while (cap > SMALL_SHAPE / 4 && total(cap) > budget) cap = Math.floor(cap * 0.85);
    for (const shape of list) {
        if (shape.exact || shape.index.length / 3 <= Math.min(cap, 60)) continue;
        const target = Math.min(shape.index.length, cap * 3);
        // Up to 8 mm is invisible on a building; heavy shapes may lose more.
        let [index] = MeshoptSimplifier.simplify(shape.index, shape.points, 3, 0, 0.008, ["ErrorAbsolute", "Prune"]);
        if (index.length > target) [index] = MeshoptSimplifier.simplify(index, shape.points, 3, target, 0.06, ["ErrorAbsolute", "Prune", "Permissive"]);
        if (index.length > target * 1.6 && index.length / 3 > SMALL_SHAPE) [index] = MeshoptSimplifier.simplifySloppy(index, shape.points, 3, null, Math.floor(target / 3) * 3, 0.5);
        if (index.length) shape.index = index;
    }
}

/** `split`: one model for each building in the file. Otherwise the whole file is one building. */
export async function convertIfc(file: Uint8Array, split = false): Promise<ConvertedModel[]> {
    const api = new WebIFC.IfcAPI();
    await api.Init();
    await MeshoptSimplifier.ready;
    api.SetLogLevel(WebIFC.LogLevel.LOG_LEVEL_OFF);

    const model = api.OpenModel(file, { COORDINATE_TO_ORIGIN: false });
    if (model < 0) throw new Error("NOT_IFC");
    const parents = readParents(api, model);
    const { buildings, buildingOf } = readBuildings(api, model, parents);
    const { elements, shapes } = readShapes(api, model, parents);
    const real = (list: Element[]) => list.some((e) => e.part !== "site" && e.part !== "surroundings");
    if (!real(elements)) throw new Error("NO_GEOMETRY");

    const groups = [...buildings].map(([id, name]) => ({
        name,
        elements: elements.filter((e) => e.part !== "site" && buildingOf(e.id) === id),
        storeys: readStoreys(api, model, (storey) => buildingOf(storey) === id),
    })).filter((group) => real(group.elements));

    const several = split && groups.length > 1;
    simplifyShapes(shapes, MAX_TRIANGLES * (several ? Math.min(groups.length, 4) : 1));
    const result = several
        ? packSite(groups, elements.filter((e) => e.part === "site" || buildingOf(e.id) === undefined), shapes)
        : [packBuilding(groups.length === 1 ? groups[0].name : "", elements, readStoreys(api, model, () => true), shapes)];
    api.CloseModel(model);
    return result;
}

// Several buildings on one site. Each gets its own model and its place on the site.
// What belongs to no building (garden, streets, fences, ...) is kept once, with the first building.
function packSite(groups: { name: string; elements: Element[]; storeys: Storey[] }[], shared: Element[], shapes: Shapes): ConvertedModel[] {
    const outdoor = shared.map((e) => ({ ...e, part: e.part === "site" ? e.part : "surroundings" as ModelPart }));
    const models = groups.map((group, i) =>
        packBuilding(group.name, i === 0 ? [...group.elements, ...outdoor] : group.elements, group.storeys, shapes, 500));
    const first = models[0].center;
    return models.map(({ center, ...model }) => ({
        ...model,
        summary: { ...model.summary, place: center.map((v, j) => Math.round((v - first[j]) * 1000) / 1000) as Vec3 },
    }));
}

function packBuilding(
    name: string, elements: Element[], storeys: Storey[], shapes: Shapes, reachOut = SURROUNDINGS
): ConvertedModel & { center: Vec3 } {
    // Parts can become "surroundings" below; the list may be shared with other buildings.
    elements = elements.map((e) => ({ ...e }));

    // The building itself: start where its doors and windows are, then add every wall, slab, ...
    // that touches it. What stays apart is a neighbour.
    const openings = elements.filter((e) => e.part === "frames");
    const core = openings.length >= 4 ? openings : elements.filter((e) => e.part !== "site");
    const lo: Vec3 = [Infinity, Infinity, Infinity];
    const hi: Vec3 = [-Infinity, -Infinity, -Infinity];
    const include = (e: Element) => { for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], e.lo[j]); hi[j] = Math.max(hi[j], e.hi[j]); } };
    core.forEach(include);
    let rest = elements.filter((e) => e.part === "walls" || e.part === "structure" || e.part === "facades");
    for (let before = -1; before !== rest.length;) {
        before = rest.length;
        rest = rest.filter((e) => {
            const apart = [0, 2].some((j) => e.lo[j] > hi[j] + 1 || e.hi[j] < lo[j] - 1);
            if (!apart) include(e);
            return apart;
        });
    }
    const outside = (e: Element, margin: number) => [0, 2].some((j) => {
        const middle = (e.lo[j] + e.hi[j]) / 2;
        return middle < lo[j] - margin || middle > hi[j] + margin;
    });
    if (openings.length >= 4) for (const e of elements) if (e.part !== "site" && outside(e, 4)) e.part = "surroundings";
    const own = elements.filter((e) => e.part !== "site" && e.part !== "surroundings");

    // ---------- floors ----------
    if (!storeys.length) storeys.push({ id: 0, name: "Ground", elevation: 0, y: Math.min(...own.map((e) => e.lo[1])), count: 0 });
    const cuts = storeys.map((s) => s.y);
    const levelAt = (y: number) => { let l = 0; for (let k = 0; k < cuts.length; k++) if (cuts[k] <= y) l = k; return l; };
    // A slab carries the floor above it, so its top decides; anything else stands on its floor.
    const levelOf = (e: Element) => /SLAB|ROOF|FOOTING/i.test(e.type) ? levelAt(e.hi[1] + 0.5) : levelAt(e.lo[1] + Math.min(0.6, (e.hi[1] - e.lo[1]) / 2) + 0.05);

    // How much wall each storey has tells real floors from roofs and foundations.
    const wallLength = storeys.map((_, k) => own.reduce((sum, e) => {
        if (e.part !== "walls" && e.part !== "facades" && !/COLUMN/i.test(e.type)) return sum;
        const top = k + 1 < cuts.length ? cuts[k + 1] : Infinity;
        const height = Math.min(e.hi[1], top) - Math.max(e.lo[1], cuts[k]);
        return height > 0.8 ? sum + Math.max(1, Math.hypot(e.hi[0] - e.lo[0], e.hi[2] - e.lo[2])) : sum;
    }, 0));
    const typical = [...wallLength].sort((a, b) => b - a)[Math.floor(storeys.length / 3)] || 0;
    const isFloor = storeys.map((s, k) => wallLength[k] > typical * 0.22 && !(ROOF_NAME.test(s.name) && k > 0));
    let first = isFloor.indexOf(true);
    let last = isFloor.lastIndexOf(true);
    if (first < 0) { first = 0; last = storeys.length - 1; }
    let ground = first;
    for (let k = first; k <= last; k++) if (Math.abs(storeys[k].elevation) < Math.abs(storeys[ground].elevation)) ground = k;
    const levels: Level[] = storeys.map((s, k) => ({
        name: s.name, y: s.y - cuts[ground], floor: k >= first && k <= last ? k - ground : null, roof: k > last,
    }));

    // ---------- pack ----------
    const center: Vec3 = [(lo[0] + hi[0]) / 2, cuts[ground], (lo[2] + hi[2]) / 2];
    const names: [string, string][] = [];
    const groups = new Map<string, { level: number; part: ModelPart; glass: boolean; points: number[]; colors: number[]; ids: number[] }>();
    const counts: Partial<Record<ModelPart, number>> = {};
    let reach = 1;
    const add = (level: number, part: ModelPart, glass: boolean, points: number[], color: Vec3, id: number) => {
        if (!points.length) return;
        const key = `${level}|${part}|${glass}`;
        let group = groups.get(key);
        if (!group) groups.set(key, (group = { level, part, glass, points: [], colors: [], ids: [] }));
        for (let i = 0; i < points.length; i++) { group.points.push(points[i]); const v = Math.abs(points[i]); if (v > reach) reach = v; }
        for (let i = 0; i < points.length; i += 9) { group.colors.push(...color); group.ids.push(id); }
    };

    for (const e of elements) {
        const context = e.part === "site" || e.part === "surroundings";
        if (e.part === "surroundings" && outside(e, reachOut)) continue;
        const id = names.length;
        names.push([e.type, e.name]);
        counts[e.part] = (counts[e.part] ?? 0) + 1;
        const base = context ? -1 : levelOf(e);
        const tall = /WALL|COLUMN|PLATE|MEMBER|COVERING/i.test(e.type) && !context;
        for (const piece of e.pieces) {
            const { points, index } = shapes.get(piece.geometry)!;
            const m = piece.matrix;
            let world: number[] = [];
            for (let i = 0; i < index.length; i++) {
                const v = index[i] * 3;
                for (let j = 0; j < 3; j++) world.push(m[j] * points[v] + m[4 + j] * points[v + 1] + m[8 + j] * points[v + 2] + m[12 + j] - center[j]);
            }
            if (e.part === "site") {   // huge terrains: keep what is near
                const near: number[] = [];
                const limit = Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2 + reachOut;
                for (let i = 0; i < world.length; i += 9) {
                    let ok = true;
                    for (let k = 0; k < 9; k += 3) if (Math.abs(world[i + k]) > limit || Math.abs(world[i + k + 2]) > limit) ok = false;
                    if (ok) for (let k = 0; k < 9; k++) near.push(world[i + k]);
                }
                world = near;
            }
            const glass = piece.color[3] < 0.9;
            const color = colorOf(e.part, piece.color);
            if (/SLAB/i.test(e.type) && base >= 0 && levels[base].floor !== null) {
                // The top of a slab is the floor finish, the rest is concrete.
                const top: number[] = [];
                const rest: number[] = [];
                for (let i = 0; i < world.length; i += 9) {
                    const [ax, ay, az, bx, by, bz, cx, cy, cz] = world.slice(i, i + 9);
                    const n: Vec3 = [(by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)];
                    const target = n[1] > 0.9 * Math.hypot(...n) ? top : rest;
                    for (let k = 0; k < 9; k++) target.push(world[i + k]);
                }
                add(base, "floor", false, top, colorOf("floor", piece.color), id);
                add(base, e.part, glass, rest, color, id);
            } else if (tall) {
                // Walls often run through several floors: cut them so each floor can be opened alone.
                const y0 = e.lo[1] - center[1];
                const y1 = e.hi[1] - center[1];
                for (let k = 0; k < levels.length; k++) {
                    const from = k ? levels[k].y : -Infinity;
                    const to = k + 1 < levels.length ? levels[k + 1].y : Infinity;
                    if (y1 <= from + 0.02 || y0 >= to - 0.02) continue;
                    let part = world;
                    if (y0 < from - 0.02) part = cut(part, from, true);
                    if (y1 > to + 0.02) part = cut(part, to, false);
                    add(k, e.part, glass, part, color, id);
                }
            } else {
                add(base, e.part, glass, world, color, id);
            }
        }
    }

    const chunks: Buffer[] = [];
    let offset = 0;
    const write = (data: Int16Array | Uint8Array | Uint32Array): [number, number] => {
        const start = offset;
        chunks.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
        offset += data.byteLength;
        const pad = (4 - (offset % 4)) % 4;
        if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
        return [start, data.length];
    };
    const scale = reach / 32767;
    let triangles = 0;
    const meshes: ModelMesh[] = [];
    for (const group of [...groups.values()].sort((a, b) => a.level - b.level)) {
        const seen = new Map<string, number>();
        const position: number[] = [];
        const color: number[] = [];
        const element: number[] = [];
        const index: number[] = [];
        for (let t = 0; t < group.points.length / 9; t++) {
            const corners: number[] = [];
            for (let i = 0; i < 3; i++) {
                const at = t * 9 + i * 3;
                const p = [0, 1, 2].map((j) => Math.round(group.points[at + j] / scale));
                const c = group.colors.slice(t * 3, t * 3 + 3);
                const key = `${p}|${group.ids[t]}|${c}`;
                let v = seen.get(key);
                if (v === undefined) {
                    v = element.length;
                    seen.set(key, v);
                    position.push(...p);
                    color.push(...c);
                    element.push(group.ids[t]);
                }
                corners.push(v);
            }
            if (corners[0] !== corners[1] && corners[1] !== corners[2] && corners[0] !== corners[2]) index.push(...corners);
        }
        if (!index.length) continue;
        triangles += index.length / 3;
        meshes.push({
            level: group.level, part: group.part, glass: group.glass,
            position: write(new Int16Array(position)), color: write(new Uint8Array(color)),
            element: write(new Uint32Array(element)), index: write(new Uint32Array(index)),
        });
    }

    const summary: ModelSummary = {
        floors: last - ground + 1,
        basements: ground - first,
        elements: elements.length,
        triangles,
        counts,
    };
    const header = Buffer.from(JSON.stringify({ version: 1, scale, levels, meshes, elements: names, summary }));
    const length = Buffer.alloc(4);
    const padded = Buffer.concat([header, Buffer.alloc((4 - (header.length % 4)) % 4, 32)]);
    length.writeUInt32LE(padded.length);
    return { name, center, data: gzipSync(Buffer.concat([length, padded, ...chunks]), { level: 9 }), summary };
}
