import type { Stage } from '../../types/stage';

const DAY = 86_400_000;
const STEPS = 60;
const at = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`);

/** Planned and real progress over the time of the project, with the weight of every stage. */
export function progressLines(stages: Stage[], siteFloors: number, startDate: string, endDate: string, today: string) {
  const start = at(startDate);
  const end = Math.max(at(endDate), at(today));
  const now = at(today) + DAY;   // today is included
  const size = (stage: Stage) => stage.weight * (stage.is_site ? Math.max(1, siteFloors) : stage.floors.length);
  const all = stages.reduce((sum, stage) => sum + size(stage), 0) || 1;
  const percent = (part: (stage: Stage) => number) => (stages.reduce((sum, stage) => sum + size(stage) * part(stage), 0) / all) * 100;

  const planned = (time: number) => percent((stage) => {
    const from = at(stage.start_date);
    const to = at(stage.end_date);
    return time >= to ? 1 : time <= from ? 0 : (time - from) / (to - from);
  });
  // A floor without a date was ticked before dates were kept: it counts from the start.
  const actual = (time: number) => percent((stage) =>
    stage.floors.length ? stage.floors.filter((floor) => floor.isDone && (!floor.doneAt || Date.parse(floor.doneAt) <= time)).length / stage.floors.length : 0);

  const line = (value: (time: number) => number, until: number) =>
    Array.from({ length: STEPS + 1 }, (_, i) => start + ((until - start) * i) / STEPS).map((time) => ({ x: (time - start) / (end - start || 1), y: value(time) }));
  return {
    planned: line(planned, end),
    actual: now <= start ? [] : line(actual, Math.min(now, end)),
    today: Math.min(1, Math.max(0, (at(today) - start) / (end - start || 1))),
    end: new Date(end).toISOString(),
  };
}
