import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { addCompany, addPerson, addProject, call, Company, Person, pool, setEmployees, startApp } from "./helpers/app";

await startApp();

let company: Company;
let other: Company;
let khalil: Person;
let project: string;
let code: string;

const pad = (n: number) => String(n).padStart(2, "0");
const day = (ago: number) => {
    const d = new Date();
    d.setDate(d.getDate() - ago);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const engineer = (method: Parameters<typeof call>[1], path: string, body?: unknown) => call(company.engineer.token, method, `/projects/${project}/attendance${path}`, body);
const scan = (person: Person, action: "in" | "out", with_ = code) => call(person.token, "POST", `/attendance/${with_}`, { action });

before(async () => {
    company = await addCompany("Noor");
    other = await addCompany("Amal");
    khalil = await addPerson("EMPLOYEE", company.id, "Khalil");
    project = await addProject(company);
    await setEmployees(company, project, [khalil, company.employee]);
});

beforeEach(async () => {
    await pool.query("DELETE FROM attendance");
    code = (await engineer("POST", "/code")).body.code;
});

test("a worker checks in and out, and the engineer sees the name", async () => {
    assert.equal((await call(khalil.token, "GET", `/attendance/${code}`)).body.record, null);
    assert.equal((await scan(khalil, "in")).status, 200);
    const [record] = (await engineer("GET", "")).body.records;
    assert.equal(record.worker_name, "Khalil");
    assert.equal(record.check_out, null);
    assert.ok((await scan(khalil, "out")).body.record.check_out);
});

test("pressing twice keeps the first time", async () => {
    const first = (await scan(khalil, "in")).body.record;
    assert.deepEqual((await scan(khalil, "in")).body.record, first);
    const out = (await scan(khalil, "out")).body.record;
    assert.deepEqual((await scan(khalil, "out")).body.record, out);
});

test("checking out needs a check-in", async () => {
    assert.equal((await scan(khalil, "out")).status, 400);
});

test("only employees of the same company can scan", async () => {
    assert.equal((await scan(other.employee, "in")).status, 404);
    for (const person of [company.admin, company.engineer, company.owner]) assert.equal((await scan(person, "in")).status, 403);
});

test("a replaced code, a wrong code and the code of yesterday don't work", async () => {
    const old = code;
    const fresh = (await engineer("POST", "/code")).body.code;
    assert.equal((await scan(khalil, "in", old)).status, 404);
    assert.equal((await scan(khalil, "in", "AAAAAAAAAAAAAAAAAAAA")).status, 404);
    await pool.query("UPDATE attendance_codes SET day = $1 WHERE code = $2", [day(1), fresh]);
    assert.equal((await scan(khalil, "in", fresh)).status, 410);
});

test("a night shift checks out after midnight with the code of the day before", async () => {
    await pool.query("DELETE FROM attendance_codes");
    await pool.query("INSERT INTO attendance_codes (project_id, day, code) VALUES ($1, $2, 'night-shift-code')", [project, day(1)]);
    await pool.query(
        "INSERT INTO attendance (project_id, user_id, worker_name, day, check_in) VALUES ($1, $2, 'Khalil', $3, NOW() - INTERVAL '8 hours')",
        [project, khalil.id, day(1)]
    );
    assert.ok((await scan(khalil, "out", "night-shift-code")).body.record.check_out);
});

test("late and early are counted from the work hours", async () => {
    assert.equal((await engineer("PUT", "/hours", { workStart: "08:00", workEnd: "17:00" })).status, 204);
    const path = `?day=${day(1)}`;
    const write = (checkIn: string, checkOut: string | null) => engineer("PUT", "/records", { day: day(1), workerIds: [khalil.id], checkIn, checkOut });
    const read = async () => (await engineer("GET", path)).body.records[0];

    assert.equal((await write("08:23", "15:30")).status, 204);
    let record = await read();
    assert.deepEqual([record.late_minutes, record.early_minutes, record.by_hand], [23, 90, true]);

    await write("07:50", "17:10");
    record = await read();
    assert.deepEqual([record.late_minutes, record.early_minutes], [0, 0]);
});

test("changing the work hours doesn't change earlier days", async () => {
    await engineer("PUT", "/hours", { workStart: "08:00", workEnd: "17:00" });
    await engineer("PUT", "/records", { day: day(2), workerIds: [khalil.id], checkIn: "08:10", checkOut: "17:00" });
    await engineer("PUT", "/hours", { workStart: "07:00", workEnd: "16:00" });
    assert.equal((await engineer("GET", `?day=${day(2)}`)).body.records[0].late_minutes, 10);
});

test("the forgotten day of many employees is written together", async () => {
    const workerIds = [khalil.id, company.employee.id, other.employee.id];
    assert.equal((await engineer("PUT", "/records", { day: day(3), workerIds, checkIn: "08:00", checkOut: "17:00" })).status, 204);
    const { records } = (await engineer("GET", `?day=${day(3)}`)).body;
    assert.equal(records.length, 2, "the employee of the other company is left out");
});

test("wrong or future times are refused", async () => {
    const body = { day: day(1), workerIds: [khalil.id], checkIn: "08:00", checkOut: "17:00" };
    for (const wrong of [{ checkOut: "07:00" }, { checkIn: "25:00" }, { day: day(-1) }, { day: "2026-02-31x" }, { workerIds: [] }]) {
        assert.equal((await engineer("PUT", "/records", { ...body, ...wrong })).status, 400, JSON.stringify(wrong));
    }
});

test("a wrong record can be deleted, but not from another company", async () => {
    await scan(khalil, "in");
    const [{ id }] = (await engineer("GET", "")).body.records;
    assert.equal((await call(other.engineer.token, "DELETE", `/projects/${project}/attendance/${id}`)).status, 404);
    assert.equal((await engineer("DELETE", `/${id}`)).status, 204);
    assert.deepEqual((await engineer("GET", "")).body.records, []);
});

test("the record stays when the account is deleted", async () => {
    const omar = await addPerson("EMPLOYEE", company.id, "Omar");
    await setEmployees(company, project, [khalil, company.employee, omar]);
    await scan(omar, "in");
    assert.ok((await call(company.admin.token, "DELETE", `/team/${omar.id}`)).status < 300);
    assert.equal((await engineer("GET", "")).body.records[0].worker_name, "Omar");
});

test("only the employees of the project are listed and can scan", async () => {
    const omar = await addPerson("EMPLOYEE", company.id, "Omar");
    const refused = await scan(omar, "in");
    assert.equal(refused.status, 403);
    assert.match(JSON.stringify(refused.body), /not on the project Garden Tower/);
    const names = (await engineer("GET", "")).body.workers.map((w: { name: string }) => w.name);
    assert.deepEqual(names.sort(), ["EMPLOYEE", "Khalil"]);
    assert.equal((await engineer("PUT", "/records", { day: day(1), workerIds: [omar.id], checkIn: "08:00", checkOut: "17:00" })).status, 404);
});

test("someone taken off the project during the day can still check out", async () => {
    await scan(khalil, "in");
    await setEmployees(company, project, [company.employee]);
    assert.ok((await scan(khalil, "out")).body.record.check_out);
    assert.equal((await scan(khalil, "in")).status, 403);
    assert.equal((await engineer("GET", "")).body.records.length, 1, "the day stays recorded");
    await setEmployees(company, project, [khalil, company.employee]);
});
