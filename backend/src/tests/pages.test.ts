import assert from "node:assert/strict";
import { before, test } from "node:test";
import { addCompany, addPerson, addProject, call, Company, Person, setEmployees, startApp } from "./helpers/app";
import { pool } from "../config/db";

await startApp();

let company: Company;
let project: string;
let platformAdmin: Person;
const workers: Person[] = [];
const names = (rows: { name: string }[]) => rows.map((row) => row.name);
const get = async (path: string, person = company.admin) => {
    const { status, body } = await call(person.token, "GET", path);
    assert.equal(status, 200, JSON.stringify(body));
    return body;
};

// 25 workers on the project. On 2026-03-02, W01-W05 came at 07:55, W06-W08 at 08:30 (late), W09 forgot to check out.
before(async () => {
    company = await addCompany("Noor");
    platformAdmin = await addPerson("ADMIN", null);
    project = await addProject(company);
    for (let i = 1; i <= 25; i++) workers.push(await addPerson("EMPLOYEE", company.id, `W${String(i).padStart(2, "0")}`));
    await setEmployees(company, project, workers);
    await call(company.admin.token, "PUT", `/projects/${project}/attendance/hours`, { workStart: "08:00", workEnd: "17:00" });
    const come = (from: number, to: number, checkIn: string, checkOut: string | null) =>
        call(company.admin.token, "PUT", `/projects/${project}/attendance/records`, { day: "2026-03-02", workerIds: workers.slice(from, to).map((w) => w.id), periods: [{ checkIn, checkOut }] });
    assert.equal((await come(0, 5, "07:55", "17:00")).status, 204);
    assert.equal((await come(5, 8, "08:30", "17:00")).status, 204);
    assert.equal((await come(8, 9, "08:00", null)).status, 204);
});

test("the team comes in pages, with a search and filters", async () => {
    const first = await get("/team?size=10");
    const third = await get("/team?size=10&page=3");
    assert.deepEqual([first.total, first.accounts.length, third.accounts.length], [29, 10, 9]);
    const seen = new Set([...first.accounts, ...(await get("/team?size=10&page=2")).accounts, ...third.accounts].map((a) => a.id));
    assert.equal(seen.size, 29, "nobody twice, nobody missing");
    assert.deepEqual(names((await get("/team?search=w07")).accounts), ["W07"]);
    assert.equal((await get("/team?search=%25")).total, 0, "% is a letter, not everything");
    assert.equal((await get("/team?role=ENGINEER")).total, 1);
    assert.equal((await get(`/team?project=${project}&size=50`)).total, 25);
    assert.equal((await get("/team?status=stopped")).total, 0);
    assert.deepEqual((await get("/team?search=w07")).accounts[0].project_ids, [project]);
    assert.equal((await call(company.admin.token, "GET", "/team?size=5000")).status, 400);
    assert.equal((await call(company.admin.token, "GET", "/team?page=0")).status, 400);
});

test("a day comes in pages, but its numbers count everyone", async () => {
    const path = `/projects/${project}/attendance`;
    const day = await get(`${path}?day=2026-03-02&size=10`);
    assert.deepEqual(day.counts, { all: 25, came: 9, late: 3 });
    assert.equal(day.rows.length, 10);
    assert.deepEqual(names(day.rows.slice(0, 5)), ["W01", "W02", "W03", "W04", "W05"]);
    assert.equal(day.rows[9].record, null);
    const late = await get(`${path}?day=2026-03-02&show=late`);
    assert.deepEqual([names(late.rows), late.total, late.rows[0].record.late_minutes], [["W06", "W07", "W08"], 3, 30]);
    assert.equal((await get(`${path}?day=2026-03-02&show=absent&search=w1`)).total, 10);
    const { ids } = await get(`${path}/ids?day=2026-03-02&show=absent`);
    assert.equal(ids.length, 16, "all pages");
    assert.equal((await call(workers[0].token, "GET", `${path}/ids`)).status, 403);
});

test("names are found however they are written", async () => {
    const people = [await addPerson("EMPLOYEE", company.id, "İbrahim IŞIK"), await addPerson("EMPLOYEE", company.id, "أحمد خليفة")];
    for (const [search, name] of [["ibrahim ışık", "İbrahim IŞIK"], ["IBRAHIM ISIK", "İbrahim IŞIK"], ["احمد خليفه", "أحمد خليفة"]]) {
        const wanted = encodeURIComponent(search);
        assert.deepEqual(names((await get(`/team?search=${wanted}`)).accounts), [name], `team: ${search}`);
        assert.deepEqual(names((await get(`/payroll?month=2026-03&search=${wanted}`)).people), [name], `payroll: ${search}`);
        assert.equal((await get(`/projects/${project}/employees/ids?search=${wanted}`)).ids.length, 1, `employees: ${search}`);
    }
    await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [people.map((person) => person.id)]);
});

test("a worker sees their own days in pages", async () => {
    const mine = await get(`/projects/${project}/attendance/me?size=10`, workers[0]);
    assert.deepEqual([mine.total, mine.records.length], [1, 1]);
});

test("the payroll comes in pages, but its total counts everyone", async () => {
    await call(company.admin.token, "PUT", "/payroll/rates", { month: "2026-03", userIds: workers.slice(0, 7).map((w) => w.id), payType: "DAY", rate: 10 });
    const payroll = await get("/payroll?month=2026-03&size=10&page=2");
    assert.equal(payroll.people.length, 10);
    assert.deepEqual(payroll.summary, { people: 26, amount: 70, notSet: 1, noCheckOut: 1, shortDays: 0 });
    assert.deepEqual(names((await get("/payroll?month=2026-03&show=no-check-out")).people), ["W09"]);
    assert.equal((await get("/payroll/ids?month=2026-03&show=not-set")).ids.length, 19);
    assert.equal((await get("/payroll/all?month=2026-03")).people.length, 26);
    for (const path of ["/payroll/ids", "/payroll/all"]) assert.equal((await call(company.engineer.token, "GET", `${path}?month=2026-03`)).status, 403);
});

test("the employees to choose come in pages", async () => {
    const path = `/projects/${project}/employees`;
    const page = await get(`${path}?size=10`);
    assert.deepEqual([page.employees.length, page.total], [10, 26]);
    assert.equal((await get(`${path}/ids`)).ids.length, 26);
    assert.equal((await get(`${path}/ids?chosen=true`)).ids.length, 25);
    assert.equal((await call(company.owner.token, "GET", `${path}/ids`)).status, 403);
});

test("reports are found by text, date, stage and author", async () => {
    const path = `/projects/${project}/reports`;
    const { stages } = await get(`/projects/${project}/stages`);
    const write = (person: Person, title: string, reportDate: string, stageId: string | null = null) =>
        call(person.token, "POST", path, { title, content: "Text", reportDate, stageId });
    for (let i = 1; i <= 12; i++) await write(company.engineer, `Day ${i}`, `2026-02-${String(i).padStart(2, "0")}`);
    await write(company.owner, "Slab 100%", "2026-02-20", stages[0].id);
    const all = await get(`${path}?size=10`);
    assert.deepEqual([all.total, all.reports.length, all.reports[0].title], [13, 10, "Slab 100%"]);
    assert.deepEqual([all.authors.length, all.stages.length], [2, 1]);
    assert.equal((await get(`${path}?from=2026-02-03&to=2026-02-05`)).total, 3);
    assert.equal((await get(`${path}?stage=${stages[0].id}`)).total, 1);
    assert.equal((await get(`${path}?stage=general`)).total, 12);
    assert.equal((await get(`${path}?author=${company.owner.id}`)).total, 1);
    assert.equal((await get(`${path}?search=${encodeURIComponent("100%")}`)).total, 1);
    assert.equal((await get(`${path}/between?from=2026-02-01&to=2026-02-28`)).reports.length, 13, "the PDF has all of them");
});

test("the platform admin finds companies", async () => {
    await addCompany("Amal");
    const stopped = await addCompany("Closed one");
    await pool.query("UPDATE companies SET is_active = FALSE WHERE id = $1", [stopped.id]);
    await pool.query("INSERT INTO ai_packages (company_id, messages, price) VALUES ($1, 5, 1)", [company.id]);
    await pool.query("INSERT INTO ai_usage (company_id, user_id, model) SELECT $1, $2, 'x' FROM generate_series(1, 5)", [company.id, company.admin.id]);
    const path = "/admin/companies";
    assert.deepEqual([(await get(path, platformAdmin)).total, (await get(path, platformAdmin)).low], [3, ["Noor"]]);
    assert.deepEqual(names((await get(`${path}?search=ama`, platformAdmin)).companies), ["Amal"]);
    assert.deepEqual(names((await get(`${path}?status=stopped`, platformAdmin)).companies), ["Closed one"]);
    assert.deepEqual(names((await get(`${path}?status=low`, platformAdmin)).companies), ["Noor"]);
});
