import { t } from '../../../i18n';
import type { ModelPart } from '../../../types/model';
import type { ModelData, ModelLevel, ModelMeshData } from './modelData';

// A plain building for buildings without an IFC file: the right number of floors and basements,
// with standard dimensions (BuildTrack does not store the real ones).

const WIDTH = 21;
const DEPTH = 14;
const HEIGHT = 3.2;
const BAY = 3.5;
const WALL = 0.25;

type Color = [number, number, number];
const COLORS: Partial<Record<ModelPart, Color>> = {
  structure: [184, 180, 172], floor: [199, 160, 118], walls: [238, 231, 220], frames: [52, 54, 58],
};
const elements: [string, string][] = [['IfcSlab', ''], ['IfcColumn', ''], ['IfcWall', ''], ['IfcWindow', '']];
const SLAB = 0, COLUMN = 1, WALL_ID = 2, WINDOW = 3;

export function simpleModel(floors: number, basements: number): ModelData {
  const levels: ModelLevel[] = [];
  const meshes = new Map<string, { level: number; part: ModelPart; glass: boolean; position: number[]; color: number[]; element: number[]; index: number[] }>();

  function box(level: number, part: ModelPart, element: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, glass = false) {
    const key = `${level}|${part}|${glass}`;
    let mesh = meshes.get(key);
    if (!mesh) meshes.set(key, (mesh = { level, part, glass, position: [], color: [], element: [], index: [] }));
    const first = mesh.element.length;
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) {
      mesh.position.push(x, y, z);
      mesh.color.push(...(glass ? [160, 196, 206] : COLORS[part] ?? [200, 200, 200]));
      mesh.element.push(element);
    }
    for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) {
      mesh.index.push(first + a, first + b, first + c, first + a, first + c, first + d);
    }
  }

  // An outside wall with a window in every bay. `along` places a piece at a distance along the wall.
  function wall(level: number, y: number, length: number, openings: boolean,
    along: (a: number, b: number, inset: number) => [number, number, number, number]) {
    const put = (part: ModelPart, id: number, a: number, b: number, y0: number, y1: number, inset = 0, glass = false) => {
      const [x0, x1, z0, z1] = along(a, b, inset);
      box(level, part, id, x0, x1, y + y0, y + y1, z0, z1, glass);
    };
    if (!openings) return put('walls', WALL_ID, 0, length, 0, HEIGHT - 0.3);
    const bays = Math.round(length / BAY);
    for (let i = 0; i < bays; i++) {
      const a = i * BAY, b = a + BAY, w0 = a + 0.8, w1 = b - 0.8;
      put('walls', WALL_ID, a, w0, 0, HEIGHT - 0.3);
      put('walls', WALL_ID, w1, b, 0, HEIGHT - 0.3);
      put('walls', WALL_ID, w0, w1, 0, 0.9);
      put('walls', WALL_ID, w0, w1, 2.4, HEIGHT - 0.3);
      put('frames', WINDOW, w0, w1, 0.9, 0.98, 0.06);
      put('frames', WINDOW, w0, w1, 2.32, 2.4, 0.06);
      for (const x of [w0, (w0 + w1) / 2 - 0.04, w1 - 0.08]) put('frames', WINDOW, x, x + 0.08, 0.98, 2.32, 0.06);
      put('frames', WINDOW, w0 + 0.08, w1 - 0.08, 0.98, 2.32, 0.115, true);
    }
  }

  const X = WIDTH / 2, Z = DEPTH / 2;
  for (let floor = -basements; floor <= floors; floor++) {
    const level = levels.length;
    const y = floor * HEIGHT;
    const roof = floor === floors;
    levels.push({ name: roof ? t('Roof') : '', y, floor: roof ? null : floor, roof });
    box(level, 'structure', SLAB, -X - 0.15, X + 0.15, y - 0.3, y - 0.02, -Z - 0.15, Z + 0.15);
    if (roof) {
      for (const [x0, x1, z0, z1] of [[-X, X, -Z, -Z + WALL], [-X, X, Z - WALL, Z], [-X, -X + WALL, -Z, Z], [X - WALL, X, -Z, Z]]) {
        box(level, 'structure', SLAB, x0, x1, y - 0.02, y + 0.7, z0, z1);
      }
      break;
    }
    box(level, 'floor', SLAB, -X + 0.05, X - 0.05, y - 0.02, y, -Z + 0.05, Z - 0.05);
    for (let x = -X + BAY; x < X - 1; x += BAY) for (const z of [-Z / 3, Z / 3]) {
      box(level, 'structure', COLUMN, x - 0.2, x + 0.2, y, y + HEIGHT - 0.3, z - 0.2, z + 0.2);
    }
    for (const x of [-X + 0.35, X - 0.35]) for (const z of [-Z + 0.35, Z - 0.35]) {
      box(level, 'structure', COLUMN, x - 0.1, x + 0.1, y, y + HEIGHT - 0.3, z - 0.1, z + 0.1);
    }
    const open = floor >= 0;
    wall(level, y, WIDTH, open, (a, b, i) => [-X + a, -X + b, -Z + i, -Z + WALL - i]);
    wall(level, y, WIDTH, open, (a, b, i) => [-X + a, -X + b, Z - WALL + i, Z - i]);
    wall(level, y, DEPTH, open, (a, b, i) => [-X + i, -X + WALL - i, -Z + a, -Z + b]);
    wall(level, y, DEPTH, open, (a, b, i) => [X - WALL + i, X - i, -Z + a, -Z + b]);
    if (open) {
      // rooms on both sides of a corridor
      for (const z of [-1.1, 1]) box(level, 'walls', WALL_ID, -X + WALL, X - WALL, y, y + HEIGHT - 0.35, z, z + 0.1);
      for (const x of [-X + BAY * 2, 0, X - BAY * 2]) {
        box(level, 'walls', WALL_ID, x - 0.05, x + 0.05, y, y + HEIGHT - 0.35, -Z + WALL, -1.1);
        box(level, 'walls', WALL_ID, x - 0.05, x + 0.05, y, y + HEIGHT - 0.35, 1.1, Z - WALL);
      }
    }
  }

  const result: ModelMeshData[] = [...meshes.values()].map((mesh) => ({
    level: mesh.level, part: mesh.part, glass: mesh.glass,
    position: new Float32Array(mesh.position), color: new Uint8Array(mesh.color),
    element: new Uint32Array(mesh.element), index: new Uint32Array(mesh.index),
  }));
  return { levels, meshes: result, elements, summary: { floors, basements, elements: 0, triangles: 0, counts: {} } };
}
