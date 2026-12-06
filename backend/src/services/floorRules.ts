// Floor order rules
// -----------------
// 1. Main stages (Carpentry -> Steel -> Concrete) are done in order:
//    - On the same floor: Steel needs Carpentry, Concrete needs Steel.
//    - Next floor: Carpentry on floor 2 needs Concrete on floor 1.
// 2. Other stages (Electrical, Plaster, ...) can be done in any order,
//    but only on a floor where all main stages are finished.

export interface RuleStage {
    id: string;
    name: string;
    isMain: boolean;
    stageOrder: number;
    floors: { floor: number; isDone: boolean }[];
}

// Is this floor finished for this stage?
function isFloorDone(stage: RuleStage, floor: number): boolean {
    for (const f of stage.floors) {
        if (f.floor === floor) return f.isDone;
    }
    return false;
}

// The main stages, in the order they appear in the stage list.
function getMainStages(stages: RuleStage[]): RuleStage[] {
    const mainStages = stages.filter((s) => s.isMain);
    mainStages.sort((a, b) => a.stageOrder - b.stageOrder);
    return mainStages;
}

// Can this floor be ticked? Returns the reason if not, or null if it can.
export function whyCannotCheck(stages: RuleStage[], stage: RuleStage, floor: number): string | null {
    const mainStages = getMainStages(stages);
    if (mainStages.length === 0) return null; // no main stages = no rules

    // Other stage: every main stage must be finished on this floor.
    if (!stage.isMain) {
        const missing: string[] = [];
        for (const main of mainStages) {
            if (!isFloorDone(main, floor)) missing.push(main.name);
        }
        if (missing.length > 0) {
            return `Finish ${missing.join(", ")} on floor ${floor} first`;
        }
        return null;
    }

    const position = mainStages.findIndex((s) => s.id === stage.id);

    // Main stage (not the first one): the main stage before it must be finished on this floor.
    if (position > 0) {
        const previous = mainStages[position - 1];
        if (!isFloorDone(previous, floor)) {
            return `Finish ${previous.name} on floor ${floor} first`;
        }
        return null;
    }

    // First main stage: the floor below must be fully finished (its last main stage done).
    if (floor > 1) {
        const last = mainStages[mainStages.length - 1];
        if (!isFloorDone(last, floor - 1)) {
            return `Finish ${last.name} on floor ${floor - 1} first`;
        }
    }
    return null;
}

// Can this floor be unticked? Returns the reason if not, or null if it can.
// A floor can't be unticked while work that depends on it is still ticked.
export function whyCannotUncheck(stages: RuleStage[], stage: RuleStage, floor: number): string | null {
    // Nothing depends on other stages, so they can always be unticked.
    if (!stage.isMain) return null;

    const mainStages = getMainStages(stages);
    const position = mainStages.findIndex((s) => s.id === stage.id);
    const blocking: string[] = [];

    // Other stages ticked on this floor depend on it.
    for (const s of stages) {
        if (!s.isMain && isFloorDone(s, floor)) {
            blocking.push(`${s.name} on floor ${floor}`);
        }
    }

    const isLastMain = position === mainStages.length - 1;
    if (!isLastMain) {
        // The next main stage on this floor depends on it.
        const next = mainStages[position + 1];
        if (isFloorDone(next, floor)) blocking.push(`${next.name} on floor ${floor}`);
    } else {
        // The first main stage on the floor above depends on it.
        const first = mainStages[0];
        if (isFloorDone(first, floor + 1)) blocking.push(`${first.name} on floor ${floor + 1}`);
    }

    if (blocking.length > 0) {
        return `Untick ${blocking.join(", ")} first`;
    }
    return null;
}

// Why the floor's checkbox is locked right now (shown when hovering it), or null.
export function lockReason(stages: RuleStage[], stage: RuleStage, floor: number): string | null {
    if (isFloorDone(stage, floor)) {
        return whyCannotUncheck(stages, stage, floor);
    }
    return whyCannotCheck(stages, stage, floor);
}

// "Mark all finished" (done = true) or "Clear" (done = false) for one stage.
// Changes only the floors the rules allow. Returns the changed floors and how many were skipped.
export function planSetAll(stages: RuleStage[], stageId: string, done: boolean) {
    // Work on a copy, so we can tick floors one by one without touching the real data.
    const copy: RuleStage[] = stages.map((s) => ({
        ...s,
        floors: s.floors.map((f) => ({ ...f })),
    }));
    const stage = copy.find((s) => s.id === stageId)!;

    // Ticking goes from the bottom floor up, unticking from the top floor down.
    const floors = stage.floors.map((f) => f.floor);
    floors.sort((a, b) => (done ? a - b : b - a));

    const changed: number[] = [];
    let skipped = 0;

    for (const floor of floors) {
        const floorRow = stage.floors.find((f) => f.floor === floor)!;
        if (floorRow.isDone === done) continue; // already in the right state

        const reason = done
            ? whyCannotCheck(copy, stage, floor)
            : whyCannotUncheck(copy, stage, floor);

        if (reason) {
            skipped++;
        } else {
            floorRow.isDone = done;
            changed.push(floor);
        }
    }

    return { floors: changed, skipped };
}
