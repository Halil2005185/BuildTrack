// Floor order rules
// -----------------
// Each building is checked on its own. Floor levels: -1 = B1, 0 = Ground, 1, 2, ...
// 1. Main stages (Carpentry -> Steel -> Concrete) are done in order:
//    - On the same floor: Steel needs Carpentry, Concrete needs Steel.
//    - Next floor up: Carpentry on floor 2 needs Concrete on floor 1 (same building).
// 2. Other stages (Electrical, Plaster, ...) can be done in any order,
//    but only on a floor where all main stages are finished.
// 3. Site stages (roads, fences, ...) have no floors and no rules.

export interface RuleFloor {
    buildingId: string | null;   // null only for the one row of a site stage
    floor: number;
    isDone: boolean;
}

export interface RuleStage {
    id: string;
    name: string;
    isMain: boolean;
    isSite: boolean;
    stageOrder: number;
    floors: RuleFloor[];
}

// "B2", "Ground", "floor 3"
export function levelName(floor: number): string {
    if (floor < 0) return `B${-floor}`;
    if (floor === 0) return "Ground";
    return `floor ${floor}`;
}

function findFloor(stage: RuleStage, buildingId: string | null, floor: number): RuleFloor | undefined {
    return stage.floors.find((f) => f.buildingId === buildingId && f.floor === floor);
}

// Is this floor of this building finished for this stage?
function isFloorDone(stage: RuleStage, buildingId: string | null, floor: number): boolean {
    return findFloor(stage, buildingId, floor)?.isDone ?? false;
}

// The main stages, in the order they appear in the stage list.
function getMainStages(stages: RuleStage[]): RuleStage[] {
    const mainStages = stages.filter((s) => s.isMain && !s.isSite);
    mainStages.sort((a, b) => a.stageOrder - b.stageOrder);
    return mainStages;
}

// Can this floor be ticked? Returns the reason if not, or null if it can.
export function whyCannotCheck(stages: RuleStage[], stage: RuleStage, buildingId: string | null, floor: number): string | null {
    if (stage.isSite) return null;
    const mainStages = getMainStages(stages);
    if (mainStages.length === 0) return null; // no main stages = no rules

    // Other stage: every main stage must be finished on this floor.
    if (!stage.isMain) {
        const missing: string[] = [];
        for (const main of mainStages) {
            if (!isFloorDone(main, buildingId, floor)) missing.push(main.name);
        }
        if (missing.length > 0) {
            return `Finish ${missing.join(", ")} on ${levelName(floor)} first`;
        }
        return null;
    }

    const position = mainStages.findIndex((s) => s.id === stage.id);

    // Main stage (not the first one): the main stage before it must be finished on this floor.
    if (position > 0) {
        const previous = mainStages[position - 1];
        if (!isFloorDone(previous, buildingId, floor)) {
            return `Finish ${previous.name} on ${levelName(floor)} first`;
        }
        return null;
    }

    // First main stage: the floor below (if this building has one) must be fully finished.
    const last = mainStages[mainStages.length - 1];
    const floorBelow = findFloor(last, buildingId, floor - 1);
    if (floorBelow && !floorBelow.isDone) {
        return `Finish ${last.name} on ${levelName(floor - 1)} first`;
    }
    return null;
}

// Can this floor be unticked? Returns the reason if not, or null if it can.
// A floor can't be unticked while work that depends on it is still ticked.
export function whyCannotUncheck(stages: RuleStage[], stage: RuleStage, buildingId: string | null, floor: number): string | null {
    // Nothing depends on other stages or site stages, so they can always be unticked.
    if (!stage.isMain || stage.isSite) return null;

    const mainStages = getMainStages(stages);
    const position = mainStages.findIndex((s) => s.id === stage.id);
    const blocking: string[] = [];

    // Other stages ticked on this floor depend on it.
    for (const s of stages) {
        if (!s.isMain && !s.isSite && isFloorDone(s, buildingId, floor)) {
            blocking.push(`${s.name} on ${levelName(floor)}`);
        }
    }

    const isLastMain = position === mainStages.length - 1;
    if (!isLastMain) {
        // The next main stage on this floor depends on it.
        const next = mainStages[position + 1];
        if (isFloorDone(next, buildingId, floor)) blocking.push(`${next.name} on ${levelName(floor)}`);
    } else {
        // The first main stage on the floor above depends on it.
        const first = mainStages[0];
        if (isFloorDone(first, buildingId, floor + 1)) blocking.push(`${first.name} on ${levelName(floor + 1)}`);
    }

    if (blocking.length > 0) {
        return `Untick ${blocking.join(", ")} first`;
    }
    return null;
}

// Why the floor's checkbox is locked right now (shown when hovering it), or null.
export function lockReason(stages: RuleStage[], stage: RuleStage, buildingId: string | null, floor: number): string | null {
    if (isFloorDone(stage, buildingId, floor)) {
        return whyCannotUncheck(stages, stage, buildingId, floor);
    }
    return whyCannotCheck(stages, stage, buildingId, floor);
}

// "Mark all finished" (done = true) or "Clear" (done = false) for one stage.
// buildingId: only that building's floors, or undefined for every building.
// Changes only the floors the rules allow. Returns the changed floors and how many were skipped.
export function planSetAll(stages: RuleStage[], stageId: string, done: boolean, buildingId?: string) {
    // Work on a copy, so we can tick floors one by one without touching the real data.
    const copy: RuleStage[] = stages.map((s) => ({
        ...s,
        floors: s.floors.map((f) => ({ ...f })),
    }));
    const stage = copy.find((s) => s.id === stageId)!;

    let floors = stage.floors;
    if (buildingId) floors = floors.filter((f) => f.buildingId === buildingId);

    // Ticking goes from the bottom floor up, unticking from the top floor down.
    floors.sort((a, b) => (done ? a.floor - b.floor : b.floor - a.floor));

    const changed: RuleFloor[] = [];
    let skipped = 0;

    for (const row of floors) {
        if (row.isDone === done) continue; // already in the right state

        const reason = done
            ? whyCannotCheck(copy, stage, row.buildingId, row.floor)
            : whyCannotUncheck(copy, stage, row.buildingId, row.floor);

        if (reason) {
            skipped++;
        } else {
            row.isDone = done;
            changed.push(row);
        }
    }

    return { floors: changed, skipped };
}
