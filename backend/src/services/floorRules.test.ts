import test from "node:test";
import assert from "node:assert/strict";
import { RuleStage, levelName, lockReason, planSetAll, whyCannotCheck, whyCannotUncheck } from "./floorRules";

const B = "building-1";

// Builds a stage with floors 0, 1, 2. `done` lists the finished ones.
function stage(name: string, stageOrder: number, isMain: boolean, done: number[] = []): RuleStage {
    return {
        id: name,
        name,
        isMain,
        isSite: false,
        stageOrder,
        floors: [0, 1, 2].map((floor) => ({ buildingId: B, floor, isDone: done.includes(floor) })),
    };
}

function project(done: { carpentry?: number[]; steel?: number[]; concrete?: number[]; plaster?: number[] } = {}) {
    const carpentry = stage("Carpentry", 1, true, done.carpentry);
    const steel = stage("Steel", 2, true, done.steel);
    const concrete = stage("Concrete", 3, true, done.concrete);
    const plaster = stage("Plaster", 4, false, done.plaster);
    return { carpentry, steel, concrete, plaster, all: [carpentry, steel, concrete, plaster] };
}

test("levelName names basements, ground and floors", () => {
    assert.equal(levelName(-2), "B2");
    assert.equal(levelName(0), "Ground");
    assert.equal(levelName(3), "floor 3");
});

test("main stages must be done in order on the same floor", () => {
    const p = project();
    assert.equal(whyCannotCheck(p.all, p.carpentry, B, 0), null);
    assert.equal(whyCannotCheck(p.all, p.steel, B, 0), "Finish Carpentry on Ground first");

    const next = project({ carpentry: [0] });
    assert.equal(whyCannotCheck(next.all, next.steel, B, 0), null);
});

test("a new floor needs concrete on the floor below", () => {
    const p = project({ carpentry: [0], steel: [0] });
    assert.equal(whyCannotCheck(p.all, p.carpentry, B, 1), "Finish Concrete on Ground first");

    const ready = project({ carpentry: [0], steel: [0], concrete: [0] });
    assert.equal(whyCannotCheck(ready.all, ready.carpentry, B, 1), null);
});

test("other stages wait for all main stages on that floor", () => {
    const p = project({ carpentry: [0] });
    assert.equal(whyCannotCheck(p.all, p.plaster, B, 0), "Finish Steel, Concrete on Ground first");
});

test("a floor can't be unticked while later work depends on it", () => {
    const p = project({ carpentry: [0, 1], steel: [0], concrete: [0], plaster: [0] });
    assert.equal(whyCannotUncheck(p.all, p.carpentry, B, 0), "Untick Plaster on Ground, Steel on Ground first");
    assert.equal(whyCannotUncheck(p.all, p.concrete, B, 0), "Untick Plaster on Ground, Carpentry on floor 1 first");
    assert.equal(whyCannotUncheck(p.all, p.plaster, B, 0), null);
});

test("site stages have no rules", () => {
    const p = project();
    const fence: RuleStage = {
        id: "Fence", name: "Fence", isMain: false, isSite: true, stageOrder: 1,
        floors: [{ buildingId: null, floor: 0, isDone: false }],
    };
    assert.equal(lockReason([...p.all, fence], fence, null, 0), null);
});

test("planSetAll ticks only the allowed floors and doesn't change the input", () => {
    const p = project({ carpentry: [0, 1] });
    const plan = planSetAll(p.all, "Steel", true);
    assert.deepEqual(plan.floors.map((f) => f.floor), [0, 1]);
    assert.equal(plan.skipped, 1);
    assert.ok(p.steel.floors.every((f) => !f.isDone));
});

test("planSetAll clears from the top floor down", () => {
    const p = project({ carpentry: [0, 1], steel: [0, 1], concrete: [0, 1] });
    assert.deepEqual(planSetAll(p.all, "Concrete", false).floors.map((f) => f.floor), [1]);
});
