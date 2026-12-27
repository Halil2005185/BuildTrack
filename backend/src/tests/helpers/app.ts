import "./env";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { after } from "node:test";
import pg from "pg";
import app from "../../app";
import { pool } from "../../config/db";
import type { UserRole } from "../../types/user.types";
import { signToken } from "../../utils/jwt";

// The tests delete data. If the database was opened before env.ts ran (a test file that imports it by itself),
// this stops the file before its first query. Test files must take `pool` from here.
const DATABASE = pool.options.database ?? "";
if (!DATABASE.startsWith("buildtrack_test_")) throw new Error(`The tests must not run on the database "${DATABASE}"`);
export { pool };

// The order of the README.
const SQL_FILES = ["schema", "stages", "cost_items", "costs_stage", "reports", "updated_at_trigger", "building_models", "building_designs", "attendance", "ai", "site_tools", "work_rules", "indexes", "attendance_periods"];

let address = "";

async function onServer(sql: string) {
    const client = new pg.Client({ database: "postgres" });   // the rest comes from the PG... variables
    await client.connect();
    await client.query(sql);
    await client.end();
}

/** Await this at the top of a test file: it makes an empty database and starts the API for its tests. */
export async function startApp() {
    await onServer(`CREATE DATABASE ${DATABASE}`);
    let server: ReturnType<typeof app.listen> | undefined;
    after(async () => {
        server?.closeAllConnections();
        server?.close();
        await pool.end();
        await onServer(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
    });

    for (const file of SQL_FILES) await pool.query(readFileSync(new URL(`../../sql/${file}.sql`, import.meta.url), "utf8"));
    await new Promise<void>((ready) => { server = app.listen(0, "127.0.0.1", () => ready()); });
    address = `http://127.0.0.1:${(server!.address() as AddressInfo).port}/api`;
}

// ----- Calling the API -----

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function call(token: string | null, method: Method, path: string, body?: unknown): Promise<{ status: number; body: any }> {
    const res = await fetch(address + path, {
        method,
        headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
}

/** Sends a file, or opens one: the answer is not changed. */
export async function callFile(token: string | null, method: Method, path: string, file?: { type: string; data: string | Buffer }) {
    return fetch(address + path, {
        method,
        headers: { ...(file && { "Content-Type": file.type }), ...(token && { Authorization: `Bearer ${token}` }) },
        body: file && new Uint8Array(Buffer.from(file.data)),
    });
}

// ----- Test data -----

export interface Person {
    id: string;
    email: string;
    token: string;
}

let count = 0;

export async function addPerson(role: UserRole, companyId: string | null, name: string = role): Promise<Person> {
    const email = `person${++count}@example.com`;
    const { rows } = await pool.query(
        `INSERT INTO users (name, email, password_hash, role, company_id) VALUES ($1, $2, 'x', $3, $4) RETURNING id`,
        [name, email, role, companyId]
    );
    return { id: rows[0].id, email, token: signToken({ userId: rows[0].id, role, companyId }) };
}

/** A company with one account of each role. */
export async function addCompany(name: string) {
    const { rows } = await pool.query(`INSERT INTO companies (name) VALUES ($1) RETURNING id`, [name]);
    const id: string = rows[0].id;
    return {
        id,
        admin: await addPerson("COMPANY_ADMIN", id),
        engineer: await addPerson("ENGINEER", id),
        employee: await addPerson("EMPLOYEE", id),
        owner: await addPerson("OWNER", id),
    };
}

export type Company = Awaited<ReturnType<typeof addCompany>>;

/** A project of the company with one building (3 floors), owned by the company's owner account, with its employee on it. */
export async function addProject(company: Company, name = "Garden Tower") {
    const project = await call(company.engineer.token, "POST", "/projects", {
        name, location: "Istanbul", client: "Client", startDate: "2026-01-01", endDate: "2027-01-01", contingency: 10, ownerEmail: company.owner.email,
    });
    if (project.status !== 201) throw new Error(JSON.stringify(project.body));
    const id: string = project.body.project.id;
    const building = await call(company.engineer.token, "POST", `/projects/${id}/buildings`, { name: "Tower A", floors: 3, basements: 0 });
    if (building.status !== 201) throw new Error(JSON.stringify(building.body));
    await setEmployees(company, id, [company.employee]);
    return id;
}

export const setEmployees = (company: Company, projectId: string, employees: Person[]) =>
    call(company.engineer.token, "PUT", `/projects/${projectId}/employees`, { employeeIds: employees.map((person) => person.id) });
