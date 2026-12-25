import type { Building, Stage } from '../../types/stage';
import type { ModelPart } from '../../types/model';
import type { ModelLevel } from './viewer/modelData';

/** How a part of a floor looks: finished, one of the steps before that, only planned, or not shown. */
export type Look = 'finished' | 'concrete' | 'blockwork' | 'rebar' | 'formwork' | 'planned' | 'hidden';

/** Decides the look of each part on each level of a building. */
export type LookOf = (level: ModelLevel, part: ModelPart) => Look;

const STAGE_OF_PART: Partial<Record<ModelPart, string>> = {
  floor: 'FLOORING', walls: 'WALLS', frames: 'FRAMES', facades: 'FACADES', ceilings: 'CEILINGS', water: 'WATER', electrical: 'ELECTRICAL',
};

export const showFinished: LookOf = () => 'finished';

/** The building as it is (or was, on `date`): only floors ticked by then count as done. */
export function progressLook(building: Building, stages: Stage[], date?: string): LookOf {
  const own = stages.filter((stage) => stage.building_id === building.id);
  const isDone = (stage: Stage, floor: number) =>
    stage.floors.some((f) => f.floor === floor && f.isDone && (!date || !f.doneAt || f.doneAt.slice(0, 10) <= date));
  const byType = (type: string) => own.filter((stage) => stage.type === type);

  return (level, part) => {
    if (part === 'site' || part === 'surroundings') return 'finished';
    // Roofs follow the top floor, foundations the lowest one. The file may also have more floors than the building.
    const wanted = level.floor ?? (level.roof ? building.floors - 1 : -building.basements);
    const floor = Math.min(building.floors - 1, Math.max(-building.basements, wanted));
    // A stage that was deleted from the building doesn't hold anything back.
    const done = (type: string) => byType(type).every((stage) => isDone(stage, floor));
    const structure = done('CONCRETE');

    if (part === 'structure') {
      if (structure) return 'finished';
      if (byType('STEEL').some((stage) => isDone(stage, floor))) return 'rebar';
      if (byType('CARPENTRY').some((stage) => isDone(stage, floor))) return 'formwork';
      return 'planned';
    }
    if (part === 'floor') return !structure ? 'hidden' : done('FLOORING') ? 'finished' : 'concrete';
    if (part === 'interior') return own.length > 0 && own.every((stage) => isDone(stage, floor)) ? 'finished' : 'hidden';
    const type = STAGE_OF_PART[part];
    if (!structure || (type && !done(type))) return part === 'walls' ? 'planned' : 'hidden';
    if (part === 'walls') return done('PLASTER') ? 'finished' : 'blockwork';
    return 'finished';
  };
}

/** How much of one floor is finished, over all stages of the building. */
export function floorProgress(building: Building, stages: Stage[], floor: number): number {
  const rows = stages.filter((s) => s.building_id === building.id).flatMap((s) => s.floors.filter((f) => f.floor === floor));
  return rows.length ? Math.round((rows.filter((f) => f.isDone).length / rows.length) * 100) : 0;
}

/** The stage that builds this part, by its type. */
export function stageTypeOf(part: ModelPart): string | undefined {
  return part === 'structure' ? 'CONCRETE' : STAGE_OF_PART[part];
}
