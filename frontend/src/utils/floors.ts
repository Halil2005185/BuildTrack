// Floor levels of a building: -2 = B2, -1 = B1 (basements), 0 = Ground, 1, 2, 3, ...

// "B2", "Ground", "Floor 3"
export function floorLabel(level: number): string {
  if (level < 0) return `B${-level}`;
  if (level === 0) return 'Ground';
  return `Floor ${level}`;
}

// "12 floors" for one building, "3 buildings · 34 floors" for a bigger site.
export function siteSize(site: { buildings: number; floors: number }): string {
  const floors = `${site.floors} ${site.floors === 1 ? 'floor' : 'floors'}`;
  if (site.buildings <= 1) return floors;
  return `${site.buildings} buildings · ${floors}`;
}

// "B2 to Floor 9 · 12 floors"
export function floorRange(building: { floors: number; basements: number }): string {
  const lowest = floorLabel(-building.basements);
  const highest = floorLabel(building.floors - 1);
  const count = building.floors + building.basements;
  const range = lowest === highest ? lowest : `${lowest} to ${highest}`;
  return `${range} · ${count} ${count === 1 ? 'floor' : 'floors'}`;
}

// How much of a building is finished: its ticked floors, over all stages (site stages have no building).
export function buildingProgress(buildingId: string, stages: { floors: { buildingId: string | null; isDone: boolean }[] }[]): number {
  let done = 0;
  let total = 0;
  for (const stage of stages) {
    for (const floor of stage.floors) {
      if (floor.buildingId !== buildingId) continue;
      total++;
      if (floor.isDone) done++;
    }
  }
  return total ? Math.round((done / total) * 100) : 0;
}
