import { t } from '../../i18n';
import type { Building } from '../../types/stage';
import { floorLabel, floorRange, siteSize } from '../../utils/floors';
import { findRooms, type RoomView } from './viewer/findRooms';
import type { ModelData } from './viewer/modelData';

/** One stop of the tour: what to open and where to look from. */
export interface TourStop {
  title: string;
  text: string;
  buildingId: string | null;   // null = the whole site
  level: number | null;        // index in the building's model
  room?: RoomView;             // standing inside
  seconds: number;
}

const MAX_BUILDINGS = 8;   // a longer tour gets boring

/** From the outside to the floors and into the rooms: of the open building, or of the whole site. */
export function makeTour(site: { name: string }, buildings: Building[], models: Map<string, ModelData>, openId: string | null): TourStop[] {
  const open = buildings.find((b) => b.id === openId) ?? (buildings.length === 1 ? buildings[0] : undefined);
  if (open) {
    const outside = outsideOf(open);
    return [outside, ...insideOf(open, models.get(open.id), 3), { ...outside, seconds: 8 }];
  }
  const all: TourStop = {
    title: site.name,
    text: siteSize({ buildings: buildings.length, floors: buildings.reduce((sum, b) => sum + b.floors + b.basements, 0) }),
    buildingId: null, level: null, seconds: 11,
  };
  // The rooms are shown in the building with the richest file.
  const elements = (b: Building) => models.get(b.id)?.summary.elements ?? 0;
  const best = [...buildings].sort((a, b) => elements(b) - elements(a))[0];
  const visited = buildings.slice(0, MAX_BUILDINGS);
  if (!visited.includes(best)) visited[visited.length - 1] = best;
  return [
    all,
    ...visited.flatMap((b) => [{ ...outsideOf(b), seconds: 7 }, ...(b === best && elements(b) > 0 ? insideOf(b, models.get(b.id), 1) : [])]),
    { ...all, seconds: 8 },
  ];
}

const outsideOf = (building: Building): TourStop => ({
  title: building.name, text: floorRange(building), buildingId: building.id, level: null, seconds: 10,
});

// Up to `count` floors, from the top one down, then the rooms of a floor in the middle.
function insideOf(building: Building, data: ModelData | undefined, count: number): TourStop[] {
  if (!data) return [];
  const floors = data.levels.flatMap((level, index) => (level.floor !== null && level.floor >= 0 && level.floor < building.floors ? [{ index, floor: level.floor }] : []));
  if (floors.length === 0) return [];
  const middle = floors[Math.floor((floors.length - 1) / 2)];

  // The floor with the rooms: the middle one, or the first other one that has rooms.
  let rooms: RoomView[] = [];
  let withRooms = middle;
  if (data.summary.elements > 0) {
    for (const floor of [middle, ...floors.filter((f) => f !== middle).slice(0, 2)]) {
      rooms = findRooms(data, floor.index);
      if (rooms.length > 0) { withRooms = floor; break; }
    }
  }

  const others = [floors[floors.length - 1], floors[0]].filter((f, i, list) => f !== withRooms && list.indexOf(f) === i);
  const shown = [...others.slice(0, count - 1), withRooms];
  return [
    ...shown.map(({ index, floor }): TourStop => ({
      title: floorLabel(floor), text: building.name, buildingId: building.id, level: index, seconds: 7,
    })),
    ...rooms.map((room): TourStop => ({
      title: t('Inside {0}', floorLabel(withRooms.floor)), text: building.name, buildingId: building.id, level: withRooms.index, room, seconds: 11,
    })),
  ];
}
