import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { clockIn, dateIn, daysBefore, momentIn, shiftDay } from "../utils/time";
import { addCompany, addPerson, addProject, call, Company, Person, pool, setEmployees, startApp } from "./helpers/app";

await startApp();

let company: Company;
let other: Company;
let khalil: Person;
let project: string;
let code: string;

const day = (ago: number) => daysBefore(dateIn("Europe/Istanbul"), ago);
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

/** Only those who came. */
const recordsOf = (answer: { body: any }) => answer.body.rows.flatMap((row: { record: unknown }) => row.record ?? []);

test("a worker checks in and out, and the engineer sees the name", async () => {
    assert.equal((await call(khalil.token, "GET", `/attendance/${code}`)).body.record, null);
    assert.equal((await scan(khalil, "in")).status, 200);
    const [record] = recordsOf(await engineer("GET", ""));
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
    const write = (checkIn: string, checkOut: string | null) => engineer("PUT", "/records", { day: day(1), workerIds: [khalil.id], periods: [{ checkIn, checkOut }] });
    const read = async () => recordsOf(await engineer("GET", path))[0];

    assert.equal((await write("08:23", "15:30")).status, 204);
    let record = await read();
    assert.deepEqual([record.late_minutes, record.early_minutes, record.by_hand], [23, 90, true]);

    await write("07:50", "17:10");
    record = await read();
    assert.deepEqual([record.late_minutes, record.early_minutes], [0, 0]);
});

test("changing the work hours doesn't change earlier days", async () => {
    await engineer("PUT", "/hours", { workStart: "08:00", workEnd: "17:00" });
    await engineer("PUT", "/records", { day: day(2), workerIds: [khalil.id], periods: [{ checkIn: "08:10", checkOut: "17:00" }] });
    await engineer("PUT", "/hours", { workStart: "07:00", workEnd: "16:00" });
    assert.equal(recordsOf(await engineer("GET", `?day=${day(2)}`))[0].late_minutes, 10);
});

test("the forgotten day of many employees is written together", async () => {
    const workerIds = [khalil.id, company.employee.id, other.employee.id];
    assert.equal((await engineer("PUT", "/records", { day: day(3), workerIds, periods: [{ checkIn: "08:00", checkOut: "17:00" }] })).status, 204);
    const records = recordsOf(await engineer("GET", `?day=${day(3)}`));
    assert.equal(records.length, 2, "the employee of the other company is left out");
});

test("wrong or future times are refused", async () => {
    const body = { day: day(1), workerIds: [khalil.id], periods: [{ checkIn: "08:00", checkOut: "17:00" }] };
    for (const wrong of [{ periods: [{ checkIn: "08:00", checkOut: "07:00" }] }, { periods: [{ checkIn: "25:00", checkOut: null }] }, { periods: [] }, { periods: [{ checkIn: "08:00", checkOut: null }, { checkIn: "13:00", checkOut: "17:00" }] },
        { periods: [{ checkIn: "08:00", checkOut: "12:00" }, { checkIn: "11:00", checkOut: "15:00" }] }, { day: day(-1) }, { day: "2026-02-31x" }, { workerIds: [] }]) {
        assert.equal((await engineer("PUT", "/records", { ...body, ...wrong })).status, 400, JSON.stringify(wrong));
    }
});

test("a wrong record can be deleted, but not from another company", async () => {
    await scan(khalil, "in");
    const [{ id }] = recordsOf(await engineer("GET", ""));
    assert.equal((await call(other.engineer.token, "DELETE", `/projects/${project}/attendance/${id}`)).status, 404);
    assert.equal((await engineer("DELETE", `/${id}`)).status, 204);
    assert.deepEqual(recordsOf(await engineer("GET", "")), []);
});

test("the record stays when the account is deleted", async () => {
    const omar = await addPerson("EMPLOYEE", company.id, "Omar");
    await setEmployees(company, project, [khalil, company.employee, omar]);
    await scan(omar, "in");
    assert.ok((await call(company.admin.token, "DELETE", `/team/${omar.id}`)).status < 300);
    assert.equal(recordsOf(await engineer("GET", ""))[0].worker_name, "Omar");
});

test("only the employees of the project are listed and can scan", async () => {
    const omar = await addPerson("EMPLOYEE", company.id, "Omar");
    const refused = await scan(omar, "in");
    assert.equal(refused.status, 403);
    assert.match(JSON.stringify(refused.body), /not on the project Garden Tower/);
    const names = (await engineer("GET", "")).body.rows.map((row: { name: string }) => row.name);
    assert.deepEqual(names.sort(), ["EMPLOYEE", "Khalil"]);
    assert.equal((await engineer("PUT", "/records", { day: day(1), workerIds: [omar.id], periods: [{ checkIn: "08:00", checkOut: "17:00" }] })).status, 404);
});

test("someone taken off the project during the day can still check out", async () => {
    await scan(khalil, "in");
    await setEmployees(company, project, [company.employee]);
    assert.ok((await scan(khalil, "out")).body.record.check_out);
    assert.equal((await scan(khalil, "in")).status, 403);
    assert.equal(recordsOf(await engineer("GET", "")).length, 1, "the day stays recorded");
    await setEmployees(company, project, [khalil, company.employee]);
});

// ----- Time zones: the server of the tests is on UTC, the site in Istanbul -----

test("the clock of the site counts, not the one of the server", async () => {
    await engineer("PUT", "/hours", { workStart: "08:00", workEnd: "17:00" });
    await engineer("PUT", "/records", { day: day(1), workerIds: [khalil.id], periods: [{ checkIn: "09:00", checkOut: "17:00" }] });
    const answer = await engineer("GET", `?day=${day(1)}`);
    const [record] = recordsOf(answer);
    const { timeZone } = answer.body;
    assert.equal(record.check_in, `${day(1)}T06:00:00.000Z`);
    assert.deepEqual([record.late_minutes, record.early_minutes, record.time_zone, timeZone], [60, 0, "Europe/Istanbul", "Europe/Istanbul"]);
});

test("each project has its own time zone", async () => {
    const path = `/projects/${project}`;
    assert.equal((await call(company.engineer.token, "PATCH", path, { timeZone: "Mars/Base" })).status, 400);
    await call(company.engineer.token, "PATCH", path, { timeZone: "Pacific/Kiritimati" });
    assert.equal((await engineer("GET", "")).body.today, dateIn("Pacific/Kiritimati"));
    await call(company.engineer.token, "PATCH", path, { name: "Garden Tower" });
    assert.equal((await engineer("GET", "")).body.timeZone, "Pacific/Kiritimati", "another change keeps it");
    await call(company.engineer.token, "PATCH", path, { timeZone: "Europe/Istanbul" });
});

test("clocks that change in summer", () => {
    assert.equal(momentIn("Europe/Berlin", "2026-01-15", "08:00").toISOString(), "2026-01-15T07:00:00.000Z");
    assert.equal(momentIn("Europe/Berlin", "2026-07-15", "08:00").toISOString(), "2026-07-15T06:00:00.000Z");
    assert.equal(momentIn("Europe/Berlin", "2026-03-29", "08:00").toISOString(), "2026-03-29T06:00:00.000Z");
    assert.equal(clockIn("Asia/Kolkata", new Date("2026-01-01T20:00:00Z")), "01:30");
    assert.equal(dateIn("Asia/Kolkata", new Date("2026-01-01T20:00:00Z")), "2026-01-02");
    assert.equal(daysBefore("2026-03-01", 1), "2026-02-28");
});

// ----- Nobody works at two sites at the same time -----

test("a worker can't check in at a second site before leaving the first", async () => {
    const second = await addProject(company, "Sea Villa");
    await setEmployees(company, second, [khalil]);
    const { code: secondCode } = (await call(company.engineer.token, "POST", `/projects/${second}/attendance/code`)).body;
    await scan(khalil, "in");
    const refused = await scan(khalil, "in", secondCode);
    assert.equal(refused.status, 409);
    assert.match(refused.body.message, /still checked in at Garden Tower/);
    await scan(khalil, "out");
    assert.equal((await scan(khalil, "in", secondCode)).status, 200);
    assert.equal((await scan(khalil, "in")).status, 409, "back at the first site only after leaving the second");

    // Two sites at exactly the same moment: one wins.
    await pool.query("DELETE FROM attendance");
    const both = await Promise.all([scan(khalil, "in"), scan(khalil, "in", secondCode)]);
    assert.deepEqual(both.map((answer) => answer.status).sort(), [200, 409]);
    await call(company.engineer.token, "DELETE", `/projects/${second}`);
});

test("times by hand can't overlap with another site", async () => {
    const second = await addProject(company, "Hill House");
    await setEmployees(company, second, [khalil, company.employee]);
    const write = (on: string, checkIn: string, checkOut: string | null, people = [khalil]) =>
        call(company.engineer.token, "PUT", `/projects/${on}/attendance/records`, { day: day(1), workerIds: people.map((p) => p.id), periods: [{ checkIn, checkOut }] });
    assert.equal((await write(project, "08:00", "12:00")).status, 204);
    const refused = await write(second, "11:00", "15:00", [company.employee, khalil]);
    assert.equal(refused.status, 409);
    assert.match(refused.body.message, /Khalil already worked at Garden Tower at this time \(08:00 to 12:00\)/);
    assert.deepEqual(recordsOf(await call(company.engineer.token, "GET", `/projects/${second}/attendance?day=${day(1)}`)), [], "nobody is saved");
    assert.equal((await write(second, "12:00", "15:00")).status, 204, "right after it is fine");
    assert.equal((await write(project, "08:00", "11:30")).status, 204, "the same day is corrected, not compared with itself");
    assert.equal((await write(project, "08:00", "12:30")).status, 409);
});

// ----- More than one period on a day -----

const HOUR = 3_600_000;
const inPast = (hours: number) => new Date(Date.now() - hours * HOUR);
const insert = (person: Person, on: string, checkIn: Date, checkOut: Date | null) => pool.query(
    "INSERT INTO attendance (project_id, user_id, worker_name, day, check_in, check_out) VALUES ($1, $2, 'Khalil', $3, $4, $5)", [project, person.id, on, checkIn, checkOut]);

test("someone who leaves and comes back is paid for both times, not for the break", async () => {
    await scan(khalil, "in");
    await scan(khalil, "out");
    const back = await scan(khalil, "in");
    assert.equal(back.status, 200);
    assert.equal(back.body.record.check_out, null);
    assert.equal(back.body.record.periods.length, 2);
    await scan(khalil, "in");
    assert.equal((await scan(khalil, "out")).body.record.periods.length, 2, "pressing twice doesn't start a third time");

    const { body } = await engineer("GET", "");
    assert.deepEqual([body.counts.came, recordsOf({ body }).length, body.lastScan.action], [1, 1, "out"], "one person, not two");

    await engineer("PUT", "/hours", { workStart: "08:00", workEnd: "17:00" });
    const periods = [{ checkIn: "08:00", checkOut: "12:00" }, { checkIn: "13:00", checkOut: "17:00" }];
    assert.equal((await engineer("PUT", "/records", { day: day(1), workerIds: [khalil.id], periods })).status, 204);
    const [record] = recordsOf(await engineer("GET", `?day=${day(1)}`));
    assert.deepEqual([record.minutes, record.late_minutes, record.early_minutes, record.periods.length], [480, 0, 0, 2]);
    const { people } = (await call(company.admin.token, "GET", `/payroll?month=${day(1).slice(0, 7)}&search=khalil`)).body;
    assert.ok(people[0].minutes >= 480 && people[0].minutes < 540, `the hour between is not work: ${people[0].minutes}`);

    assert.equal((await engineer("DELETE", `/${record.id}`)).status, 204);
    assert.deepEqual(recordsOf(await engineer("GET", `?day=${day(1)}`)), [], "the whole day is deleted");
});

test("two scans at the same moment start one period", async () => {
    await scan(khalil, "in");
    await scan(khalil, "out");
    await Promise.all([scan(khalil, "in"), scan(khalil, "in"), scan(khalil, "in")]);
    assert.equal(recordsOf(await engineer("GET", ""))[0].periods.length, 2);
});

test("a night shift is written by hand, and its hours belong to the day it started", async () => {
    await engineer("PUT", "/hours", { workStart: "20:00", workEnd: "04:00" });
    const write = (periods: unknown) => engineer("PUT", "/records", { day: day(3), workerIds: [khalil.id], periods });
    assert.equal((await write([{ checkIn: "20:15", checkOut: "03:30" }])).status, 204);
    let [record] = recordsOf(await engineer("GET", `?day=${day(3)}`));
    assert.deepEqual([record.minutes, record.late_minutes, record.early_minutes], [435, 15, 30]);
    assert.equal(dateIn("Europe/Istanbul", new Date(record.check_out)), day(2));

    assert.equal((await write([{ checkIn: "20:00", checkOut: "23:30" }, { checkIn: "00:30", checkOut: "04:00" }])).status, 204, "with a break over midnight");
    [record] = recordsOf(await engineer("GET", `?day=${day(3)}`));
    assert.deepEqual([record.minutes, record.early_minutes], [420, 0]);
    assert.equal((await write([{ checkIn: "17:00", checkOut: "10:00" }])).status, 400, "17 hours is a mistake");
    await engineer("PUT", "/hours", { workStart: "08:00", workEnd: "17:00" });
});

test("after a night shift the code of today also checks out", async () => {
    await insert(khalil, day(1), inPast(9), null);
    const out = await scan(khalil, "out");
    assert.deepEqual([out.body.record.day, out.body.record.check_out !== null], [day(1), true]);
    assert.equal((await call(khalil.token, "GET", `/attendance/${code}`)).body.record, null, "today did not start yet");
});

test("who is at work can still leave when the project is archived, but nobody can come", async () => {
    const path = `/projects/${project}`;
    await scan(khalil, "in");
    assert.equal((await engineer("GET", "/at-work")).body.count, 1);
    assert.ok((await call(company.admin.token, "DELETE", path)).status < 300);
    assert.equal((await scan(company.employee, "in")).status, 404);
    assert.ok((await scan(khalil, "out")).body.record.check_out);
    assert.equal((await scan(khalil, "in")).status, 404);
    assert.ok((await call(company.admin.token, "POST", `${path}/restore`)).status < 300);
});

// ----- Night shifts that start after midnight -----

test("on a site with night shifts, after midnight is still the shift of the evening before", () => {
    const night = { workStart: "22:00", workEnd: "06:00" };
    const at = (time: string) => shiftDay("Europe/Istanbul", night, momentIn("Europe/Istanbul", "2026-03-10", time));
    assert.deepEqual([at("00:30"), at("05:59"), at("06:00"), at("21:30")], ["2026-03-09", "2026-03-09", "2026-03-10", "2026-03-10"]);
    assert.equal(shiftDay("Europe/Istanbul", { workStart: "08:00", workEnd: "17:00" }, momentIn("Europe/Istanbul", "2026-03-10", "00:30")), "2026-03-10");
    assert.equal(shiftDay("Europe/Istanbul", { workStart: null, workEnd: null }, momentIn("Europe/Istanbul", "2026-03-10", "00:30")), "2026-03-10");
});

test("who scans late in the night is on the shift of yesterday", async () => {
    // A place where it is morning now, with a shift that ends in an hour.
    const zone = [...Array(24).keys()].map((i) => `Etc/GMT${i < 12 ? "+" : "-"}${i < 12 ? i : i - 11}`).find((name) => /^0[3-9]/.test(clockIn(name, new Date())))!;
    const hour = Number(clockIn(zone, new Date()).slice(0, 2));
    await call(company.engineer.token, "PATCH", `/projects/${project}`, { timeZone: zone });
    await engineer("PUT", "/hours", { workStart: "22:00", workEnd: `${String(hour + 1).padStart(2, "0")}:00` });
    const today = dateIn(zone);
    const night = (await engineer("POST", "/code")).body.code;
    const { record } = (await scan(khalil, "in", night)).body;
    assert.equal(record.day, daysBefore(today, 1));
    assert.ok(record.late_minutes >= 300 && record.at_work, JSON.stringify(record));
    const page = (await engineer("GET", "?show=late")).body;
    assert.deepEqual([page.today, page.counts.late, page.rows.length, page.lastScan.name], [daysBefore(today, 1), 1, 1, "Khalil"], "the page shows the shift that is going on");
    assert.equal((await scan(khalil, "out", night)).body.record.day, daysBefore(today, 1));
    assert.equal((await scan(khalil, "in", night)).body.record.periods.length, 2, "back after a break, still the same shift");
    await call(company.engineer.token, "PATCH", `/projects/${project}`, { timeZone: "Europe/Istanbul" });
    await engineer("PUT", "/hours", { workStart: "08:00", workEnd: "17:00" });
});

test("two night shifts are two days of pay, also when one started after midnight", async () => {
    await engineer("PUT", "/hours", { workStart: "22:00", workEnd: "06:00" });
    const write = (ago: number, checkIn: string) => engineer("PUT", "/records", { day: day(ago), workerIds: [khalil.id], periods: [{ checkIn, checkOut: "06:00" }] });
    assert.equal((await write(4, "00:30")).status, 204);
    assert.equal((await write(3, "22:00")).status, 204);
    const [late] = recordsOf(await engineer("GET", `?day=${day(4)}`));
    assert.deepEqual([late.minutes, late.late_minutes, dateIn("Europe/Istanbul", new Date(late.check_in))], [330, 150, day(3)]);
    const { rows: [{ days }] } = await pool.query("SELECT COUNT(DISTINCT day)::int AS days FROM attendance WHERE user_id = $1", [khalil.id]);
    assert.equal(days, 2);
    await engineer("PUT", "/hours", { workStart: "08:00", workEnd: "17:00" });
});

test("times that overlap say so", async () => {
    const write = async (...periods: string[]) => (await engineer("PUT", "/records", {
        day: day(3), workerIds: [khalil.id], periods: periods.map((period) => ({ checkIn: period.slice(0, 5), checkOut: period.slice(6) })),
    })).body.message;
    assert.equal(await write("08:00-12:00", "11:00-15:00"), "These times overlap: 11:00 is before 12:00");
    assert.equal(await write("20:00-04:00", "03:00-05:00"), "These times overlap: 03:00 is before 04:00");
});
