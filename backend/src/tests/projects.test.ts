import assert from "node:assert/strict";
import { before, test } from "node:test";
import { addCompany, addProject, call, Company, startApp } from "./helpers/app";

await startApp();

let company: Company;
let project: string;
const engineer = (method: Parameters<typeof call>[1], path: string, body?: unknown) => call(company.engineer.token, method, path, body);

interface Stage { id: string; type: string; building_id: string; progress: number; spent: number; floors: { floor: number; isDone: boolean }[] }
const stages = async (): Promise<Stage[]> => (await engineer("GET", `/projects/${project}/stages`)).body.stages;
const stage = async (type: string) => (await stages()).find((s) => s.type === type)!;
const tick = async (type: string, floor: number, isDone = true) => engineer("PATCH", `/projects/${project}/stages/${(await stage(type)).id}/floors/${floor}`, { isDone });

before(async () => {
    company = await addCompany("Noor");
    project = await addProject(company);
});

test("wrong project data is refused", async () => {
    const good = { name: "Villa", location: "Izmir", client: "Client", startDate: "2026-01-01", endDate: "2026-06-01" };
    for (const wrong of [{ name: "" }, { endDate: "2025-01-01" }, { startDate: "01/01/2026" }, { contingency: 80 }]) {
        assert.equal((await engineer("POST", "/projects", { ...good, ...wrong })).status, 400, JSON.stringify(wrong));
    }
    assert.equal((await engineer("GET", "/projects/not-an-id")).status, 400);
});

test("a new building gets the 11 stages with all its floors", async () => {
    const all = await stages();
    assert.equal(all.length, 11);
    for (const s of all) assert.deepEqual(s.floors.map((f) => f.floor).sort(), [0, 1, 2]);
});

test("the budget is all items plus the contingency", async () => {
    await engineer("POST", `/projects/${project}/items`, { name: "Cement", quantity: 100, unit: "bag", unitPrice: 5 });
    await engineer("POST", `/projects/${project}/items`, { name: "Steel", quantity: 2, unit: "ton", unitPrice: 750 });
    const { body } = await engineer("GET", `/projects/${project}`);
    assert.equal(body.project.estimated_cost, 2000);
    assert.equal(body.project.budget, 2200);
});

test("floors are finished in the order of the building work", async () => {
    assert.equal((await tick("CONCRETE", 0)).status, 409, "concrete before the formwork");
    assert.equal((await tick("PLASTER", 0)).status, 409, "plaster before the structure");
    for (const type of ["CARPENTRY", "STEEL", "CONCRETE"]) assert.equal((await tick(type, 0)).status, 200, type);
    assert.equal((await tick("PLASTER", 0)).status, 200);
    assert.equal((await tick("CARPENTRY", 2)).status, 409, "floor 2 before floor 1");
    assert.equal((await tick("CONCRETE", 0, false)).status, 409, "the plaster stands on it");
});

test("ticked floors change the progress", async () => {
    assert.ok(Math.abs((await stage("CONCRETE")).progress - 100 / 3) < 1);
    const { body } = await engineer("GET", `/projects/${project}/health`);
    assert.ok(body.forecast.overallProgress > 0);
});

test("costs are added to the stage and the project", async () => {
    const concrete = await stage("CONCRETE");
    const path = `/projects/${project}/stages/${concrete.id}/costs`;
    assert.equal((await engineer("POST", path, { amount: 1500, note: "Pump" })).status, 201);
    assert.equal((await engineer("POST", path, { amount: -5 })).status, 400);
    assert.equal((await stage("CONCRETE")).spent, 1500);
    assert.equal((await engineer("GET", `/projects/${project}`)).body.project.spent, 1500);
});

test("spending more than the budget gives a critical alert", async () => {
    const concrete = await stage("CONCRETE");
    await engineer("POST", `/projects/${project}/stages/${concrete.id}/costs`, { amount: 5000 });
    const { alerts } = (await engineer("GET", `/projects/${project}/health`)).body;
    assert.ok(alerts.some((a: { severity: string; title: string }) => a.severity === "CRITICAL" && /budget/i.test(a.title)), JSON.stringify(alerts));
});

test("deleting a project removes everything in it", async () => {
    const id = await addProject(company, "Short Life");
    assert.ok((await engineer("DELETE", `/projects/${id}`)).status < 300);
    assert.equal((await engineer("GET", `/projects/${id}/stages`)).status, 404);
});
