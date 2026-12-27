import assert from "node:assert/strict";
import { before, test } from "node:test";
import { addCompany, addPerson, addProject, call, Company, Person, setEmployees, startApp } from "./helpers/app";

await startApp();

let company: Company;
let other: Company;
let platformAdmin: Person;
let project: string;
let otherProject: string;

before(async () => {
    company = await addCompany("Noor");
    other = await addCompany("Amal");
    platformAdmin = await addPerson("ADMIN", null);
    project = await addProject(company);
    otherProject = await addProject(other, "Secret Villa");
});

const report = { title: "Slab poured", content: "Floor 1 is done", reportDate: "2026-03-01" };

test("what each role can open", async () => {
    const pages = [`/projects/${project}/stages`, `/projects/${project}/items`, `/projects/${project}/health`, `/projects/${project}/models`, `/projects/${project}/designs`, "/dashboard"];
    for (const path of pages) {
        assert.equal((await call(company.admin.token, "GET", path)).status, 200, `company admin ${path}`);
        assert.equal((await call(company.engineer.token, "GET", path)).status, 200, `engineer ${path}`);
        assert.equal((await call(company.owner.token, "GET", path)).status, 200, `owner ${path}`);
        assert.equal((await call(company.employee.token, "GET", path)).status, 403, `employee ${path}`);
    }
    const attendance = `/projects/${project}/attendance`;
    assert.equal((await call(company.engineer.token, "GET", attendance)).status, 200);
    assert.equal((await call(company.owner.token, "GET", attendance)).status, 403);
    assert.equal((await call(company.employee.token, "GET", attendance)).status, 403);
    assert.equal((await call(company.employee.token, "GET", `${attendance}/me`)).status, 200);
});

test("only engineers and company admins change a project", async () => {
    const changes = [
        ["PATCH", `/projects/${project}`, { name: "Changed" }],
        ["DELETE", `/projects/${project}`, undefined],
        ["POST", "/projects", {}],
        ["POST", `/projects/${project}/buildings`, { name: "B", floors: 1, basements: 0 }],
        ["POST", `/projects/${project}/stages`, {}],
        ["POST", `/projects/${project}/items`, { name: "Cement", unitPrice: 5 }],
        ["PUT", `/projects/${project}/attendance/hours`, { workStart: "08:00", workEnd: "17:00" }],
    ] as const;
    for (const [method, path, body] of changes) {
        assert.equal((await call(company.employee.token, method, path, body)).status, 403, `employee ${method} ${path}`);
        assert.equal((await call(company.owner.token, method, path, body)).status, 403, `owner ${method} ${path}`);
    }
});

test("employees never get the money of a project", async () => {
    const one = await call(company.employee.token, "GET", `/projects/${project}`);
    const all = await call(company.employee.token, "GET", "/projects");
    assert.equal(one.body.project.name, "Garden Tower");
    for (const seen of [one.body.project, all.body.projects[0]]) {
        for (const field of ["budget", "spent", "estimated_cost", "contingency"]) assert.equal(field in seen, false, field);
    }
});

test("employees read reports, the others also write them", async () => {
    const path = `/projects/${project}/reports`;
    for (const person of [company.admin, company.engineer, company.owner]) {
        assert.equal((await call(person.token, "POST", path, report)).status, 201);
    }
    assert.equal((await call(company.employee.token, "POST", path, report)).status, 403);
    assert.equal((await call(company.employee.token, "GET", path)).body.reports.length, 3);
});

test("nobody deletes the report of someone else, except the company admin", async () => {
    const path = `/projects/${project}/reports`;
    const { id } = (await call(company.engineer.token, "POST", path, report)).body.report;
    assert.equal((await call(company.owner.token, "DELETE", `${path}/${id}`)).status, 403);
    assert.equal((await call(company.admin.token, "DELETE", `${path}/${id}`)).status < 300, true);
});

test("a company never sees or changes the data of another company", async () => {
    for (const person of [company.admin, company.engineer]) {
        const list = await call(person.token, "GET", "/projects");
        assert.deepEqual(list.body.projects.map((p: { name: string }) => p.name), ["Garden Tower"]);
        for (const path of ["", "/stages", "/items", "/health", "/reports", "/attendance", "/models", "/designs"]) {
            assert.equal((await call(person.token, "GET", `/projects/${otherProject}${path}`)).status, 404, path);
        }
        assert.equal((await call(person.token, "PATCH", `/projects/${otherProject}`, { name: "Stolen" })).status, 404);
        assert.equal((await call(person.token, "DELETE", `/projects/${otherProject}`)).status, 404);
        assert.equal((await call(person.token, "POST", `/projects/${otherProject}/reports`, report)).status, 404);
        assert.equal((await call(person.token, "POST", `/projects/${otherProject}/attendance/code`)).status, 404);
    }
    assert.equal((await call(company.employee.token, "GET", `/projects/${otherProject}/reports`)).status, 404);
    assert.equal(JSON.stringify((await call(company.admin.token, "GET", "/dashboard")).body).includes("Secret Villa"), false);
});

test("a company admin can't touch the accounts of another company", async () => {
    const path = `/team/${other.engineer.id}`;
    assert.equal((await call(company.admin.token, "PATCH", path, { name: "Changed" })).status, 404);
    assert.equal((await call(company.admin.token, "PATCH", `${path}/password`, { password: "new-password-1" })).status, 404);
    assert.equal((await call(company.admin.token, "DELETE", path)).status, 404);
    for (const person of [company.engineer, company.employee, company.owner]) assert.equal((await call(person.token, "GET", "/team")).status, 403);
});

test("an account can't be made a platform admin", async () => {
    const account = { name: "Sneaky", email: "sneaky@example.com", password: "long-password", role: "ADMIN" };
    assert.equal((await call(company.admin.token, "POST", "/team", account)).status, 400);
    assert.equal((await call(company.admin.token, "PATCH", `/team/${company.employee.id}`, { role: "ADMIN" })).status, 400);
});

test("an owner only sees the projects they own", async () => {
    const second = await addPerson("OWNER", company.id);
    assert.deepEqual((await call(second.token, "GET", "/projects")).body.projects, []);
    assert.equal((await call(second.token, "GET", `/projects/${project}/reports`)).status, 404);
    assert.equal((await call(second.token, "POST", `/projects/${project}/reports`, report)).status, 404);
});

test("the platform admin manages companies but not their projects", async () => {
    assert.equal((await call(platformAdmin.token, "GET", "/admin/companies")).status, 200);
    assert.equal((await call(platformAdmin.token, "GET", `/projects/${project}`)).status, 404);
    for (const person of [company.admin, company.engineer]) assert.equal((await call(person.token, "GET", "/admin/companies")).status, 403);
});

test("an employee only sees the projects they are on", async () => {
    const second = await addProject(company, "Second Site");
    const omar = await addPerson("EMPLOYEE", company.id, "Omar");
    const seen = async () => (await call(omar.token, "GET", "/projects")).body.projects.map((p: { name: string }) => p.name).sort();

    assert.deepEqual(await seen(), []);
    for (const path of ["", "/reports", "/attendance/me"]) assert.equal((await call(omar.token, "GET", `/projects/${second}${path}`)).status, 404, path);

    await setEmployees(company, second, [omar]);
    assert.deepEqual(await seen(), ["Second Site"]);
    assert.equal((await call(omar.token, "GET", `/projects/${second}/reports`)).status, 200);
    assert.equal((await call(omar.token, "GET", `/projects/${project}/reports`)).status, 404);

    await setEmployees(company, second, []);
    assert.deepEqual(await seen(), []);
    await call(company.engineer.token, "DELETE", `/projects/${second}`);
});

test("the company admin chooses the projects with the account", async () => {
    const account = { name: "Yusuf", email: "yusuf@example.com", password: "long-password", role: "EMPLOYEE", projectIds: [project, otherProject] };
    const { id } = (await call(company.admin.token, "POST", "/team", account)).body.account;
    const projects = async () => (await call(company.admin.token, "GET", "/team")).body.accounts.find((a: { id: string }) => a.id === id).project_ids;
    assert.deepEqual(await projects(), [project], "the project of the other company is left out");
    await call(company.admin.token, "PATCH", `/team/${id}`, { name: "Yusuf K" });
    assert.deepEqual(await projects(), [project], "another change keeps the projects");
    await call(company.admin.token, "PATCH", `/team/${id}`, { projectIds: [] });
    assert.deepEqual(await projects(), []);
});

test("only managers of the same company choose the employees of a project", async () => {
    for (const person of [company.employee, company.owner]) {
        assert.equal((await call(person.token, "PUT", `/projects/${project}/employees`, { employeeIds: [] })).status, 403);
    }
    assert.equal((await call(other.admin.token, "PUT", `/projects/${project}/employees`, { employeeIds: [] })).status, 404);
    await setEmployees(company, project, [company.employee, other.employee, company.engineer]);
    const { employees } = (await call(company.admin.token, "GET", `/projects/${project}/employees`)).body;
    assert.deepEqual(employees.filter((e: { on_project: boolean }) => e.on_project).map((e: { id: string }) => e.id), [company.employee.id]);
});
