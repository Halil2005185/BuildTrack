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
