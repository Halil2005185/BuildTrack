import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, beforeEach, test } from "node:test";
import { addCompany, addPerson, addProject, call, callFile, Company, Person, pool, setEmployees, startApp } from "./helpers/app";

await startApp();

let company: Company;
let other: Company;
let khalil: Person;
let project: string;
let otherProject: string;

before(async () => {
    company = await addCompany("Noor");
    other = await addCompany("Amal");
    khalil = await addPerson("EMPLOYEE", company.id, "Khalil");
    project = await addProject(company);
    otherProject = await addProject(other, "Secret Villa");
    await setEmployees(company, project, [company.employee, khalil]);
});

// ----- Payroll -----

beforeEach(async () => {
    await pool.query("DELETE FROM attendance");
    await pool.query("DELETE FROM pay_rates");
});

const worked = (person: Person, day: string, from: string, to: string | null, on = project) =>
    pool.query(
        `INSERT INTO attendance (project_id, user_id, worker_name, day, check_in, check_out) VALUES ($1, $2, 'Worker', $3, $4, $5)`,
        [on, person.id, day, `${day} ${from}`, to && `${day} ${to}`]
    );
const setPay = (person: Person, month: string, payType: string, rate: number, by = company.admin) =>
    call(by.token, "PUT", "/payroll/rates", { month, userIds: [person.id], payType, rate });
async function payOf(person: Person, month: string) {
    const { body } = await call(company.admin.token, "GET", `/payroll?month=${month}`);
    return body.people.find((row: { user_id: string }) => row.user_id === person.id);
}

test("pay per hour counts the time, pay per day counts the days", async () => {
    await worked(khalil, "2026-03-02", "08:00", "16:30");
    await worked(khalil, "2026-03-03", "08:00", "12:00");
    await worked(khalil, "2026-04-01", "08:00", "12:00");   // another month
    await setPay(khalil, "2026-03", "HOUR", 10);
    let row = await payOf(khalil, "2026-03");
    assert.deepEqual([row.days, row.minutes, row.amount], [2, 750, 125]);

    await setPay(khalil, "2026-03", "DAY", 99.99);
    row = await payOf(khalil, "2026-03");
    assert.deepEqual([row.pay_type, row.amount], ["DAY", 199.98]);
});

test("two sites on one day are one day of work, with the hours of both", async () => {
    const second = await addProject(company, "Second Site");
    await worked(khalil, "2026-03-02", "08:00", "12:00");
    await worked(khalil, "2026-03-02", "13:00", "17:00", second);
    await setPay(khalil, "2026-03", "DAY", 100);
    const row = await payOf(khalil, "2026-03");
    assert.deepEqual([row.days, row.minutes, row.amount], [1, 480, 100]);
});

test("a day without check-out is shown, and has no paid hours", async () => {
    await worked(khalil, "2026-03-02", "08:00", null);
    await setPay(khalil, "2026-03", "HOUR", 10);
    const row = await payOf(khalil, "2026-03");
    assert.deepEqual([row.days, row.no_check_out, row.amount], [1, 1, 0]);
});

test("a raise doesn't change the months before it", async () => {
    await worked(khalil, "2026-03-02", "08:00", "16:00");
    await worked(khalil, "2026-05-04", "08:00", "16:00");
    await setPay(khalil, "2026-03", "DAY", 100);
    await setPay(khalil, "2026-05", "DAY", 150);
    assert.equal((await payOf(khalil, "2026-03")).amount, 100);
    assert.equal((await payOf(khalil, "2026-04")).rate, 100);
    assert.equal((await payOf(khalil, "2026-05")).amount, 150);
    assert.equal((await payOf(khalil, "2026-02")).amount, null, "no pay was set yet");
});

test("only the company admin sees and sets the pay, and only of the own company", async () => {
    for (const person of [company.engineer, company.employee, company.owner]) {
        assert.equal((await call(person.token, "GET", "/payroll?month=2026-03")).status, 403);
        assert.equal((await setPay(khalil, "2026-03", "DAY", 1000, person)).status, 403);
    }
    assert.equal((await setPay(khalil, "2026-03", "DAY", 1, other.admin)).status, 404);
    const { body } = await call(other.admin.token, "GET", "/payroll?month=2026-03");
    assert.equal(body.people.some((row: { name: string }) => row.name === "Khalil"), false);
    assert.equal((await setPay(khalil, "2026-03", "DAY", -5)).status, 400);
    assert.equal((await setPay(khalil, "2026-13", "DAY", 5)).status, 400);
});

// ----- Photos of reports -----

const jpeg = { type: "image/jpeg", data: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]) };
async function addReport(person: Person) {
    const { body } = await call(person.token, "POST", `/projects/${project}/reports`, { title: "Slab poured", content: "Done", reportDate: "2026-03-01" });
    return `/projects/${project}/reports/${body.report.id}`;
}

test("the author adds photos, everyone on the project sees them", async () => {
    const path = await addReport(company.engineer);
    const added = await callFile(company.engineer.token, "POST", `${path}/photos`, jpeg);
    assert.equal(added.status, 201);
    const { id } = await added.json() as { id: string };

    const { body } = await call(company.employee.token, "GET", `/projects/${project}/reports`);
    assert.deepEqual(body.reports.find((report: { id: string }) => path.endsWith(report.id)).photo_ids, [id]);
    const seen = await callFile(company.employee.token, "GET", `${path}/photos/${id}`);
    assert.equal(seen.headers.get("content-type"), "image/jpeg");
    assert.deepEqual(Buffer.from(await seen.arrayBuffer()), jpeg.data);

    assert.equal((await callFile(other.admin.token, "GET", `${path}/photos/${id}`)).status, 404);
    assert.equal((await callFile(other.admin.token, "GET", `/projects/${otherProject}/reports/${path.split("/").at(-1)}/photos/${id}`)).status, 404);
    assert.equal((await callFile(company.owner.token, "POST", `${path}/photos`, jpeg)).status, 403, "not the author");
    assert.equal((await callFile(company.employee.token, "DELETE", `${path}/photos/${id}`)).status, 403);
    assert.equal((await callFile(company.engineer.token, "DELETE", `${path}/photos/${id}`)).status, 204);
});

test("only JPEG photos, not too big and not more than 10", async () => {
    const path = `${await addReport(company.engineer)}/photos`;
    const send = async (data: Buffer | string, type = "image/jpeg") => (await callFile(company.engineer.token, "POST", path, { type, data })).status;
    assert.equal(await send("<script>"), 422);
    assert.equal(await send(jpeg.data, "image/png"), 422);
    assert.equal(await send(Buffer.alloc(6 * 1024 * 1024, 0xff)), 413);
    for (let i = 0; i < 10; i++) assert.equal(await send(jpeg.data), 201);
    assert.equal(await send(jpeg.data), 400);
});

// ----- Plans -----

const pdf = { type: "application/pdf", data: "%PDF-1.4 the plan" };

test("engineers add plans, and everyone on the project opens them without a login", async () => {
    const path = `/projects/${project}/plans`;
    assert.equal((await callFile(company.employee.token, "POST", `${path}?name=A`, pdf)).status, 403);
    assert.equal((await callFile(company.owner.token, "POST", `${path}?name=A`, pdf)).status, 403);
    assert.equal((await callFile(company.engineer.token, "POST", `${path}?name=A`, { ...pdf, data: "a photo" })).status, 422);
    const added = await callFile(company.engineer.token, "POST", `${path}?name=${encodeURIComponent("مخطط الطابق")}`, pdf);
    assert.equal(added.status, 201);

    const { body } = await call(company.employee.token, "GET", path);
    assert.equal(body.plans[0].name, "مخطط الطابق");
    const { body: { key } } = await call(company.employee.token, "POST", `${path}/${body.plans[0].id}/key`);
    const file = await callFile(null, "GET", `/plans/${key}`);
    assert.equal(file.headers.get("content-type"), "application/pdf");
    assert.equal(await file.text(), pdf.data);

    assert.equal((await call(key, "GET", "/projects")).status, 401, "the key of a plan is not a login");
    assert.equal((await callFile(null, "GET", `/plans/${company.engineer.token}`)).status, 404, "a login is not the key of a plan");
    assert.equal((await call(other.admin.token, "POST", `${path}/${body.plans[0].id}/key`)).status, 404);
    assert.equal((await call(other.admin.token, "POST", `/projects/${otherProject}/plans/${body.plans[0].id}/key`)).status, 404);

    assert.equal((await call(company.employee.token, "DELETE", `${path}/${body.plans[0].id}`)).status, 403);
    assert.equal((await call(company.engineer.token, "DELETE", `${path}/${body.plans[0].id}`)).status, 204);
    assert.equal((await callFile(null, "GET", `/plans/${key}`)).status, 404);
});

test("an employee who is not on the project sees nothing of it", async () => {
    const stranger = await addPerson("EMPLOYEE", company.id);
    for (const page of ["", "/reports", "/plans", "/attendance/me"]) {
        assert.equal((await call(stranger.token, "GET", `/projects/${project}${page}`)).status, 404, page);
    }
    assert.deepEqual((await call(stranger.token, "GET", "/projects")).body.projects, []);
});

// ----- Updating an older database -----

test("employees who already worked on a project stay on it after the update, only the first time", async () => {
    const sql = readFileSync(new URL("../sql/site_tools.sql", import.meta.url), "utf8");
    const seen = async () => (await call(khalil.token, "GET", "/projects")).body.projects.length;
    await worked(khalil, "2026-03-02", "08:00", "16:00");
    await pool.query("DROP TABLE project_employees");
    await pool.query(sql);
    assert.equal(await seen(), 1);
    await setEmployees(company, project, []);
    await pool.query(sql);
    assert.equal(await seen(), 0, "running it again doesn't put them back");
});
