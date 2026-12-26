import assert from "node:assert/strict";
import { before, test } from "node:test";
import { addCompany, addPerson, call, Company, Person, startApp } from "./helpers/app";

await startApp();

let company: Company;
let platformAdmin: Person;
const password = "a-good-password";

before(async () => {
    company = await addCompany("Noor");
    platformAdmin = await addPerson("ADMIN", null);
    await call(company.admin.token, "POST", "/team", { name: "Khalil", email: "khalil@example.com", password, role: "EMPLOYEE" });
});

const login = (email: string, pass: string) => call(null, "POST", "/auth/login", { email, password: pass });

test("a person logs in with their email and password", async () => {
    const { status, body } = await login("  Khalil@Example.com ", password);
    assert.equal(status, 200);
    assert.equal(body.user.role, "EMPLOYEE");
    assert.equal(body.user.password_hash, undefined, "the password hash is never sent");
    assert.equal((await call(body.token, "GET", "/auth/me")).status, 200);
});

test("a wrong password and an unknown email get the same answer", async () => {
    const wrong = await login("khalil@example.com", "wrong-password");
    const unknown = await login("nobody@example.com", password);
    assert.equal(wrong.status, 401);
    assert.deepEqual(unknown, wrong);
});

test("nothing opens without a valid token", async () => {
    for (const path of ["/projects", "/dashboard", "/team", "/admin/companies", "/auth/me"]) {
        assert.equal((await call(null, "GET", path)).status, 401, path);
        assert.equal((await call("not-a-token", "GET", path)).status, 401, path);
    }
});

test("a stopped account is out right away, also with its old token", async () => {
    const { body } = await login("khalil@example.com", password);
    await call(company.admin.token, "PATCH", `/team/${body.user.id}`, { isActive: false });
    assert.equal((await call(body.token, "GET", "/projects")).status, 401);
    assert.notEqual((await login("khalil@example.com", password)).status, 200);
    await call(company.admin.token, "PATCH", `/team/${body.user.id}`, { isActive: true });
    assert.equal((await login("khalil@example.com", password)).status, 200);
});

test("a stopped company is out right away", async () => {
    const other = await addCompany("Stopped");
    assert.equal((await call(other.engineer.token, "GET", "/projects")).status, 200);
    await call(platformAdmin.token, "PATCH", `/admin/companies/${other.id}`, { isActive: false });
    assert.equal((await call(other.engineer.token, "GET", "/projects")).status, 401);
});

test("the last company admin can't be lost", async () => {
    const { id, token } = company.admin;
    assert.equal((await call(token, "PATCH", `/team/${id}`, { role: "EMPLOYEE" })).status, 400);
    assert.equal((await call(token, "DELETE", `/team/${id}`)).status, 400);
});
