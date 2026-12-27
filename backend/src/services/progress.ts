import { StageRow } from "../types/stage.types";

/**
 * The progress of a site from its stages: every stage counts with its weight, and with the size of what it belongs to.
 * A stage of a building with 10 floors counts twice as much as the same stage of a building with 5;
 * a stage of the whole site counts with all floors of the site.
 */
export function weightedPercent(
    stages: Pick<StageRow, "weight" | "is_site" | "floors">[], siteFloors: number, percentOf: (index: number) => number
): number {
    let sum = 0;
    let all = 0;
    stages.forEach((stage, i) => {
        const size = stage.weight * (stage.is_site ? Math.max(1, siteFloors) : stage.floors.length);
        sum += size * percentOf(i);
        all += size;
    });
    return all > 0 ? +(sum / all).toFixed(1) : 0;
}

export function donePercent({ floors }: Pick<StageRow, "floors">): number {
    return floors.length ? (floors.filter((floor) => floor.isDone).length / floors.length) * 100 : 0;
}
