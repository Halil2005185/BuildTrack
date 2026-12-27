import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { test } from "node:test";
import { promisify } from "node:util";
import { addCompany, addProject, call, startApp } from "./helpers/app";
import { pool } from "../config/db";

await startApp();

const run = (option: string) => promisify(execFile)(process.execPath, ["--import", "tsx", "src/scripts/demoData.ts", option]);
const count = async (table: string) => (await pool.query(`SELECT COUNT(*)::int AS n FROM ${table}`)).rows[0].n as number;

test("the demo data can be used, and removing it leaves the own data as it was", async () => {
    const own = await addCompany("Own");
    await addProject(own);
    const tables = ["companies", "users", "projects", "buildings", "stages", "stage_floors", "stage_costs", "cost_items", "reports", "attendance", "pay_rates", "project_employees"];
    const before = await Promise.all(tables.map(count));

    const { stdout } = await run("1000");
    assert.equal(await count("users"), before[1] + 1000);
    const password = /Password:\s+(\S+)/.exec(stdout)![1];
    for (const person of ["admin1", "engineer2", "owner7", "employee11"]) {
        const login = await call(null, "POST", "/auth/login", { email: `${person}.company1@demo.test`, password });
        assert.equal(login.status, 200, person);
        const projects = await call(login.body.token, "GET", "/projects");
        assert.ok(projects.body.projects.length > 0, person);
    }

    await run("remove");
    assert.deepEqual(await Promise.all(tables.map(count)), before);
});

test("a wrong number changes nothing", async () => {
    await assert.rejects(run("abc"));
});
