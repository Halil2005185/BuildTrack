import type { ModelData } from './modelData';

/** A good place to stand in a room, for the tour. */
export interface RoomView {
  /** Eye position, in the building's own coordinates. */
  position: [number, number, number];
  /** Direction with the most to see: 0 looks to -z, and it grows to the left. */
  yaw: number;
}

const CELL = 0.2;       // metres
const EYE = 1.6;
const DIRECTIONS = 24;
const FAR = 9;          // seeing further than this adds nothing

/**
 * Finds up to `count` rooms on a level. The floor is cut at three heights to get a small map of what stands
 * in the way; the best places have free space around them, a long view and furniture to look at.
 * The first room is seen from its furniture side, the others look at their windows.
 */
export function findRooms(data: ModelData, level: number, count = 2): RoomView[] {
  const ground = data.levels[level]?.y;
  if (ground === undefined) return [];
  const own = data.meshes.filter((m) => m.level === level);
  let [minX, minZ, maxX, maxZ] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { position } of own) {
    for (let i = 0; i < position.length; i += 3) {
      minX = Math.min(minX, position[i]); maxX = Math.max(maxX, position[i]);
      minZ = Math.min(minZ, position[i + 2]); maxZ = Math.max(maxZ, position[i + 2]);
    }
  }
  const width = Math.ceil((maxX - minX) / CELL) + 1;
  const depth = Math.ceil((maxZ - minZ) / CELL) + 1;
  if (!(width > 5 && depth > 5) || width * depth > 4_000_000) return [];

  const cut = (height: number, meshes = own) => cutMap(meshes, ground + height, minX, minZ, width, depth);
  const low = cut(0.4);
  const middle = cut(1);
  const high = cut(1.7);
  const windows = cut(1.7, own.filter((m) => m.glass));
  const blocked = low.map((value, i) => value | middle[i] | high[i]);

  // Distance in cells until something is hit, or `limit`.
  const reach = (map: Uint8Array, x: number, z: number, dx: number, dz: number, limit: number) => {
    for (let step = 1; step <= limit; step++) {
      const cx = Math.round(x + dx * step);
      const cz = Math.round(z + dz * step);
      if (cx < 0 || cz < 0 || cx >= width || cz >= depth) return Infinity;   // left the building
      if (map[cz * width + cx]) return step;
    }
    return limit;
  };

  const places: { x: number; z: number; score: number; yaw: number; windowYaw: number; windowScore: number }[] = [];
  const far = FAR / CELL;
  for (let z = 2; z < depth - 2; z += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (blocked[z * width + x]) continue;
      // Inside = walls on all four sides.
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => reach(high, x, z, dx, dz, width + depth) === Infinity)) continue;
      const seen: number[] = [];
      const light: number[] = [];
      const walls: number[] = [];
      let free = Infinity;
      for (let d = 0; d < DIRECTIONS; d++) {
        const angle = (d / DIRECTIONS) * Math.PI * 2;
        const [dx, dz] = [-Math.sin(angle), -Math.cos(angle)];
        const wall = Math.min(far, reach(high, x, z, dx, dz, far));
        const near = Math.min(far, reach(blocked, x, z, dx, dz, far));
        free = Math.min(free, near);
        const [wx, wz] = [Math.round(x + dx * wall), Math.round(z + dz * wall)];
        walls.push(wall);
        light.push(windows[wz * width + wx] ? 1 : 0);
        seen.push(wall + (near < wall - 1 ? 14 : 0));   // furniture in front of the wall
      }
      if (free * CELL < 0.55) continue;
      const [yaw, best] = bestDirection(seen);
      const [toWindow, glass] = bestDirection(light);
      const around = seen.reduce((sum, value) => sum + value, 0) / DIRECTIONS;
      const score = around + best / 5 + Math.min(free * CELL, 1.2) * 10;
      // Not right behind the glass: a few metres back, the room is in the picture too.
      const back = walls[Math.round((toWindow / Math.PI / 2) * DIRECTIONS) % DIRECTIONS] * CELL;
      places.push({
        x: minX + x * CELL, z: minZ + z * CELL, score, yaw,
        windowYaw: glass > 0 ? toWindow : yaw,
        windowScore: score + (glass > 0 ? Math.min(back, 5) * 15 : 0),
      });
    }
  }
  places.sort((a, b) => b.score - a.score);

  const near = data.meshes.filter((m) => m.level === level || m.level === level + 1 || m.level === level - 1);
  const rooms: RoomView[] = [];
  let tried = 0;
  for (let i = 0; i < places.length && rooms.length < count && tried < 60; i++) {
    const { x, z, yaw, windowYaw } = places[i];
    if (rooms.some((room) => Math.hypot(room.position[0] - x, room.position[2] - z) < 6)) continue;
    tried++;
    // A courtyard has no ceiling, a stairwell has no floor.
    if (!covers(near, x, z, ground + EYE + 0.2, ground + 6.5) || !covers(near, x, z, ground - 0.6, ground + 0.3)) continue;
    rooms.push({ position: [x, ground + EYE, z], yaw: rooms.length === 0 ? yaw : windowYaw });
    if (rooms.length === 1) {
      places.sort((a, b) => b.windowScore - a.windowScore);
      i = -1;
    }
  }
  return rooms;
}

/** The direction with the most in the picture (about 75 degrees wide), and how much that is. */
function bestDirection(values: number[]): [number, number] {
  let best = 0;
  let yaw = 0;
  for (let d = 0; d < DIRECTIONS; d++) {
    let view = 0;
    for (let k = -2; k <= 2; k++) view += values[(d + k + DIRECTIONS) % DIRECTIONS] * (3 - Math.abs(k) / 2);
    if (view > best) { best = view; yaw = (d / DIRECTIONS) * Math.PI * 2; }
  }
  return [yaw, best / 2.4];
}

type Meshes = ModelData['meshes'];

/** Marks the cells where something crosses this height. */
function cutMap(meshes: Meshes, y: number, minX: number, minZ: number, width: number, depth: number): Uint8Array {
  const map = new Uint8Array(width * depth);
  for (const { position, index } of meshes) {
    for (let t = 0; t < index.length; t += 3) {
      const line: number[] = [];
      for (let e = 0; e < 3; e++) {
        const a = index[t + e] * 3;
        const b = index[t + ((e + 1) % 3)] * 3;
        const [ya, yb] = [position[a + 1], position[b + 1]];
        if ((ya < y) === (yb < y)) continue;
        const k = (y - ya) / (yb - ya);
        line.push(position[a] + (position[b] - position[a]) * k, position[a + 2] + (position[b + 2] - position[a + 2]) * k);
      }
      if (line.length < 4) continue;
      const steps = Math.ceil(Math.hypot(line[2] - line[0], line[3] - line[1]) / (CELL / 2)) + 1;
      for (let s = 0; s <= steps; s++) {
        const x = Math.round((line[0] + ((line[2] - line[0]) * s) / steps - minX) / CELL);
        const z = Math.round((line[1] + ((line[3] - line[1]) * s) / steps - minZ) / CELL);
        if (x >= 0 && z >= 0 && x < width && z < depth) map[z * width + x] = 1;
      }
    }
  }
  return map;
}

/** Is there a surface above or below this point, between these two heights? */
function covers(meshes: Meshes, x: number, z: number, from: number, to: number): boolean {
  for (const { position, index } of meshes) {
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const [ax, az, bx, bz, cx, cz] = [position[a], position[a + 2], position[b], position[b + 2], position[c], position[c + 2]];
      const area = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(area) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / area;
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const y = u * position[a + 1] + v * position[b + 1] + (1 - u - v) * position[c + 1];
      if (y > from && y < to) return true;
    }
  }
  return false;
}
