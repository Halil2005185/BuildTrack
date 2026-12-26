import { describe, expect, it } from 'vitest';
import type { Building, Stage } from '../../types/stage';
import { floorProgress, progressLook } from './progress';
import { findRooms } from './viewer/findRooms';
import type { ModelData, ModelLevel, ModelMeshData } from './viewer/modelData';

describe('progress in 3D', () => {
  const building = { id: 'a', name: 'Tower', floors: 2, basements: 0 } as Building;
  const stage = (type: string, done: Record<number, string>) => ({
    id: type, building_id: 'a', type,
    floors: [0, 1].map((floor) => ({ buildingId: 'a', floor, isDone: floor in done, doneAt: done[floor] ?? null })),
  }) as unknown as Stage;
  const level = (floor: number | null, roof = false): ModelLevel => ({ name: '', y: 0, floor, roof });
  const stages = [
    stage('CARPENTRY', { 0: '2026-01-05', 1: '2026-02-05' }),
    stage('STEEL', { 0: '2026-01-10' }),
    stage('CONCRETE', { 0: '2026-01-20' }),
    stage('WALLS', {}),
  ];

  it('shows each floor in the step it has reached', () => {
    const look = progressLook(building, stages);
    expect(look(level(0), 'structure')).toBe('finished');
    expect(look(level(1), 'structure')).toBe('formwork');
    expect(look(level(0), 'walls')).toBe('planned');
    expect(look(level(1), 'floor')).toBe('hidden');
  });
  it('shows the site on an earlier day', () => {
    const look = progressLook(building, stages, '2026-01-12');
    expect(look(level(0), 'structure')).toBe('rebar');
    expect(look(level(1), 'structure')).toBe('planned');
  });
  it('lets the roof follow the top floor', () => {
    expect(progressLook(building, stages)(level(null, true), 'structure')).toBe('formwork');
  });
  it('counts one floor over all stages', () => {
    expect(floorProgress(building, stages, 0)).toBe(75);
    expect(floorProgress(building, stages, 1)).toBe(25);
  });
});

describe('findRooms', () => {
  // A box from (x0,y0,z0) to (x1,y1,z1), as triangles.
  function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, glass = false): ModelMeshData {
    const corners = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
    const sides = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    return {
      level: 0, part: 'walls', glass,
      position: new Float32Array(corners.flat()), color: new Uint8Array(24), element: new Uint32Array(8),
      index: new Uint32Array(sides.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])),
    };
  }
  const floor = box(0, -0.2, 0, 8, 0, 6);
  const ceiling = box(0, 3, 0, 8, 3.2, 6);
  const walls = [box(0, 0, 0, 8, 3, 0.2), box(0, 0, 5.8, 8, 3, 6), box(0, 0, 0, 0.2, 3, 6), box(7.8, 0, 0, 8, 3, 6)];
  const model = (meshes: ModelMeshData[]) => ({ levels: [{ name: 'Ground', y: 0, floor: 0, roof: false }], meshes, elements: [] }) as unknown as ModelData;

  it('stands inside the room, at eye height', () => {
    const [room] = findRooms(model([floor, ceiling, ...walls]), 0);
    const [x, y, z] = room.position;
    expect(y).toBeCloseTo(1.6);
    expect(x > 0.5 && x < 7.5 && z > 0.5 && z < 5.5).toBe(true);
  });
  it('doesn’t take a courtyard or an open floor for a room', () => {
    expect(findRooms(model([floor, ...walls]), 0)).toEqual([]);
    expect(findRooms(model([floor, ceiling]), 0)).toEqual([]);
  });
});
