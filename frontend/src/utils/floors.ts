import { plural, t } from '../i18n';

// Floor levels of a building: -2 = B2, -1 = B1 (basements), 0 = Ground, 1, 2, 3, ...

// "B2", "Ground", "Floor 3"
export function floorLabel(level: number): string {
  if (level < 0) return `B${-level}`;
  if (level === 0) return t('Ground');
  return t('Floor {0}', level);
}

// "12 floors" for one building, "3 buildings · 34 floors" for a bigger site.
export function siteSize(site: { buildings: number; floors: number }): string {
  const floors = plural(site.floors, '1 floor', '{0} floors');
  if (site.buildings <= 1) return floors;
  return t('{0} buildings · {1}', site.buildings, floors);
}

// "B2 to Floor 9 · 12 floors"
export function floorRange(building: { floors: number; basements: number }): string {
  const lowest = floorLabel(-building.basements);
  const highest = floorLabel(building.floors - 1);
  const count = building.floors + building.basements;
  const range = lowest === highest ? lowest : t('{0} to {1}', lowest, highest);
  return `${range} · ${plural(count, '1 floor', '{0} floors')}`;
}

interface Weighted {
  weight: number;
  floors: { buildingId: string | null; isDone: boolean }[];
}

/** How much of a building is finished: every stage counts with its weight. buildingId null = the stages of the whole site. */
export function buildingProgress(buildingId: string | null, stages: Weighted[]): number {
  let sum = 0;
  let all = 0;
  for (const stage of stages) {
    const floors = stage.floors.filter((floor) => floor.buildingId === buildingId);
    if (floors.length === 0) continue;
    sum += stage.weight * (floors.filter((floor) => floor.isDone).length / floors.length);
    all += stage.weight;
  }
  return all ? Math.round((sum / all) * 100) : 0;
}
