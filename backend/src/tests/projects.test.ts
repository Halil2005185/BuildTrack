import assert from "node:assert/strict";
import { before, test } from "node:test";
import { dateIn, daysBefore } from "../utils/time";
import { addCompany, addPerson, addProject, call, callFile, Company, startApp } from "./helpers/app";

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

test("recorded money can't disappear with a stage or a building", async () => {
    const site = await addProject(company, "Costly Tower");
    const base = `/projects/${site}`;
    const { stages: [first, second], buildings: [building] } = (await engineer("GET", `${base}/stages`)).body;
    const costs = `${base}/stages/${first.id}/costs`;
    const { cost } = (await engineer("POST", costs, { amount: 700 })).body;
    assert.equal((await engineer("DELETE", `${base}/buildings/${building.id}`)).status, 409);
    assert.equal((await engineer("DELETE", `${base}/stages/${first.id}`)).status, 409);
    assert.equal((await engineer("GET", base)).body.project.spent, 700);
    assert.ok((await engineer("DELETE", `${base}/stages/${second.id}`)).status < 300, "a stage without costs");

    const colleague = await addPerson("ENGINEER", company.id);
    assert.equal((await call(colleague.token, "DELETE", `${costs}/${cost.id}`)).status, 403, "someone else recorded it");
    assert.equal((await engineer("DELETE", `${costs}/${cost.id}`)).status, 200);
    const again = (await engineer("POST", costs, { amount: 5 })).body.cost;
    assert.equal((await call(company.admin.token, "DELETE", `${costs}/${again.id}`)).status, 200);
    assert.ok((await engineer("DELETE", `${base}/buildings/${building.id}`)).status < 300);
});

test("deleting a project removes everything in it", async () => {
    const id = await addProject(company, "Short Life");
    assert.ok((await engineer("DELETE", `/projects/${id}`)).status < 300);
    assert.equal((await engineer("GET", `/projects/${id}/stages`)).status, 404);
});

test("there is no forecast and no alert about it before 10% is done", async () => {
    const early = await addProject(company, "Early Tower");
    await engineer("POST", `/projects/${early}/items`, { name: "All", quantity: 1, unit: "pcs", unitPrice: 1000 });
    const { stages: [first] } = (await engineer("GET", `/projects/${early}/stages`)).body;
    await engineer("POST", `/projects/${early}/stages/${first.id}/costs`, { amount: 1500, description: "Machines" });
    const { forecast, alerts } = (await engineer("GET", `/projects/${early}/health`)).body;
    assert.equal(forecast.actualCost, 1500);
    assert.deepEqual([forecast.forecastCost, forecast.forecastFinish, forecast.slipDays], [null, null, null]);
    const types = alerts.map((alert: { type: string }) => alert.type);
    assert.ok(types.includes("OVER_BUDGET"), "what is really spent still counts");
    assert.ok(!types.includes("FORECAST_OVER_BUDGET") && !types.includes("FINISH_SLIPPING"));

    for (const type of ["CARPENTRY", "STEEL"]) {
        const { stages: all } = (await engineer("GET", `/projects/${early}/stages`)).body;
        await engineer("PATCH", `/projects/${early}/stages/${all.find((s: { type: string }) => s.type === type).id}/floors/0`, { isDone: true });
    }
    const { stages: all } = (await engineer("GET", `/projects/${early}/stages`)).body;
    await engineer("PATCH", `/projects/${early}/stages/${all.find((s: { type: string }) => s.type === "CONCRETE").id}/floors`, { isDone: true });
    const later = (await engineer("GET", `/projects/${early}/health`)).body.forecast;
    assert.ok(later.overallProgress >= 10 && later.forecastCost > 1500, JSON.stringify(later));
});

test("new dates move the stages that have not started, when it is wanted", async () => {
    const id = await addProject(company, "Moving Tower");   // 2026-01-01 to 2027-01-01
    const dates = async () => Object.fromEntries((await engineer("GET", `/projects/${id}/stages`)).body.stages.map((s: { type: string; start_date: string; end_date: string }) => [s.type, [s.start_date, s.end_date]]));
    const { stages: [first, second] } = (await engineer("GET", `/projects/${id}/stages`)).body;
    await engineer("PATCH", `/projects/${id}/stages/${first.id}/floors/0`, { isDone: true });
    await engineer("POST", `/projects/${id}/stages/${second.id}/costs`, { amount: 5 });
    const before = await dates();
    await engineer("PATCH", `/projects/${id}`, { startDate: "2026-01-21", endDate: "2027-01-21", fitStages: true });
    const moved = await dates();
    assert.deepEqual([moved.CARPENTRY, moved.STEEL], [before.CARPENTRY, before.STEEL], "these have started");
    assert.deepEqual(moved.CONCRETE, before.CONCRETE.map((date: string) => daysBefore(date, -20)), "the same length: all by the same days");

    await engineer("PATCH", `/projects/${id}`, { endDate: "2026-07-21" });
    assert.deepEqual(await dates(), moved, "not asked for");
    const alert = async () => (await engineer("GET", `/projects/${id}/health`)).body.alerts.find((a: { type: string }) => a.type === "STAGES_AFTER_END");
    assert.match((await alert()).detail, /^The project ends 2026-07-21/);
    await engineer("PATCH", `/projects/${id}`, { endDate: "2026-12-21", fitStages: true });
    for (const [type, [start, end]] of Object.entries(await dates()) as [string, string[]][]) assert.ok(start <= end && end <= "2026-12-21", type);
    assert.equal(await alert(), undefined);
});

test("without a cost estimate the finish still follows the progress", async () => {
    const id = await addProject(company, "No Estimate");
    const year = Number(dateIn("Europe/Istanbul").slice(0, 4));
    await engineer("PATCH", `/projects/${id}`, { startDate: `${year - 1}-01-01`, endDate: `${year + 1}-12-31`, fitStages: true });
    const { stages: all } = (await engineer("GET", `/projects/${id}/stages`)).body;
    const of = (type: string) => all.find((s: { type: string }) => s.type === type).id;
    for (const type of ["CARPENTRY", "STEEL"]) await engineer("PATCH", `/projects/${id}/stages/${of(type)}/floors/0`, { isDone: true });
    await engineer("POST", `/projects/${id}/stages/${of("STEEL")}/costs`, { amount: 100 });
    await engineer("PATCH", `/projects/${id}/stages/${of("CONCRETE")}/floors`, { isDone: true });
    const { forecast } = (await engineer("GET", `/projects/${id}/health`)).body;
    assert.ok(forecast.overallProgress >= 10 && forecast.overallProgress < forecast.plannedProgress, JSON.stringify(forecast));
    assert.deepEqual([forecast.cpi, forecast.forecastCost], [null, null]);
    assert.ok(forecast.spi < 1 && forecast.slipDays > 0, "late, although no money is planned");
});

test("dates that don't exist and broken requests are the mistake of the request, not of the server", async () => {
    const good = { name: "Villa", location: "Izmir", client: "Client", startDate: "2026-01-01", endDate: "2026-06-01" };
    for (const wrong of [{ startDate: "2026-02-31" }, { endDate: "2026-13-01" }, { endDate: "2026-02-29" }]) {
        const { status, body } = await engineer("POST", "/projects", { ...good, ...wrong });
        assert.deepEqual([status, body.errors[0].message], [400, "This date does not exist"], JSON.stringify(wrong));
    }
    assert.equal((await engineer("POST", "/projects", { ...good, endDate: "2028-02-29" })).status, 201, "a leap year");
    assert.equal((await engineer("GET", `/projects/${project}/attendance?day=2026-02-30`)).status, 400);
    assert.equal((await callFile(company.engineer.token, "POST", "/projects", { type: "application/json", data: "{ broken" })).status, 400);
    assert.equal((await engineer("GET", "/projects/%E0%A4%A")).status, 400);
});

test("a report or a cost can't be in the future of the site", async () => {
    const reports = `/projects/${project}/reports`;
    const today = dateIn("Europe/Istanbul");
    const write = (reportDate?: string) => engineer("POST", reports, { title: "Slab poured", content: "Done", reportDate });
    assert.equal((await write("2035-01-01")).status, 400);
    assert.equal((await write(daysBefore(today, -1))).status, 400, "tomorrow");
    const { report } = (await write()).body;
    assert.equal(report.report_date, today);
    assert.equal((await engineer("PATCH", `${reports}/${report.id}`, { reportDate: "2035-01-01" })).status, 400);
    const first = (await stages())[0];
    assert.equal((await engineer("POST", `/projects/${project}/stages/${first.id}/costs`, { amount: 5, description: "Nails", costDate: "2035-01-01" })).status, 400);
});

test("the amounts are in the currency of the company", async () => {
    const set = (token: string, currency: string) => call(token, "PATCH", "/company", { currency });
    assert.equal((await set(company.engineer.token, "TRY")).status, 403);
    assert.equal((await set(company.admin.token, "GOLD")).status, 400);
    assert.equal((await set(company.admin.token, "TRY")).status, 204);
    assert.equal((await call(company.engineer.token, "GET", "/auth/me")).body.user.company_currency, "TRY");
    const rich = await addProject(company, "Lira House");
    const [first] = (await engineer("GET", `/projects/${rich}/stages`)).body.stages;
    await engineer("POST", `/projects/${rich}/stages/${first.id}/costs`, { amount: 1234, description: "Machines" });
    const { alerts } = (await engineer("GET", `/projects/${rich}/health`)).body;
    assert.match(alerts.find((alert: { type: string }) => alert.type === "NO_ESTIMATE").detail, /^₺1,234/);
    await set(company.admin.token, "USD");
});

test("a stage counts with its weight and the size of its building", async () => {
    const site = await addProject(company, "Weights");   // Tower A: 3 floors, 11 stages with 100 together
    const progress = async () => (await engineer("GET", `/projects/${site}/stages`)).body.summary.overallProgress;
    const list = async (): Promise<(Stage & { weight: number })[]> => (await engineer("GET", `/projects/${site}/stages`)).body.stages;
    assert.equal((await list()).reduce((sum, s) => sum + s.weight, 0), 100);
    const formwork = (await list()).find((s) => s.type === "CARPENTRY")!;
    await engineer("PATCH", `/projects/${site}/stages/${formwork.id}/floors/0`, { isDone: true });
    assert.equal(await progress(), 4, "one of 3 floors of a stage with weight 12");

    await engineer("PATCH", `/projects/${site}/stages/${formwork.id}`, { weight: 62 });
    assert.equal(await progress(), 13.8, "62 of 150, a third of it");
    await engineer("PATCH", `/projects/${site}/stages/${formwork.id}`, { nameAr: "x" });
    assert.equal((await list()).find((s) => s.id === formwork.id)!.weight, 62, "another change keeps it");
    await engineer("PATCH", `/projects/${site}/stages/${formwork.id}`, { weight: 12 });
    assert.equal((await engineer("PATCH", `/projects/${site}/stages/${formwork.id}`, { weight: -1 })).status, 400);

    await engineer("POST", `/projects/${site}/buildings`, { name: "Tower B", floors: 9, basements: 0 });
    assert.equal(await progress(), 1, "the other building is 3 times as big");
    await engineer("POST", `/projects/${site}/stages`, { nameEn: "Fence", weight: 100, startDate: "2026-01-01", endDate: "2026-02-01" });
    const fence = (await list()).find((s) => s.building_id === null)!;
    await engineer("PATCH", `/projects/${site}/stages/${fence.id}/floors/0`, { isDone: true });
    assert.equal(await progress(), 50.5, "as much as all the stages of all buildings");

    const card = (await engineer("GET", "/dashboard")).body.projects.find((p: { id: string }) => p.id === site);
    assert.equal(card.progress, 50.5, "every page has the same number");
    assert.equal((await engineer("GET", `/projects/${site}/health`)).body.forecast.overallProgress, 50.5);
});
