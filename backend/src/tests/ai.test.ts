import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { addCompany, addPerson, addProject, apiAddress, call, Company, Person, pool, startApp } from "./helpers/app";

await startApp();

// ----- A pretend AI: keeps what it was sent and answers -----

let sent: string[] = [];
let broken = false;
let heard = "";
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith("https://")) return realFetch(url, init);
    sent.push(String(init?.body));
    await new Promise((done) => setTimeout(done, 20));
    if (broken) return new Response("overloaded", { status: 529 });
    if (String(url).includes("googleapis")) return Response.json({ candidates: [{ content: { parts: [{ text: heard }] } }] });
    return Response.json({ content: [{ type: "text", text: "Four floors are done." }], usage: { input_tokens: 10_000, output_tokens: 200 } });
};

let company: Company;
let other: Company;
let platformAdmin: Person;
let project: string;

const ask = (person: Person, projectId: string | undefined = project) => call(person.token, "POST", "/chat", { question: "How is it going?", projectId, guide: "", history: [] });
const buy = (messages: number, price = 10, to = company) => call(platformAdmin.token, "POST", `/admin/companies/${to.id}/ai-packages`, { messages, price });
const balance = async () => (await call(company.admin.token, "GET", "/team/ai")).body;
const setLimit = (person: Person, aiMonthlyMessages: number) => call(company.admin.token, "PATCH", `/team/${person.id}`, { aiMonthlyMessages });

before(async () => {
    company = await addCompany("Noor");
    other = await addCompany("Amal");
    platformAdmin = await addPerson("ADMIN", null);
    project = await addProject(company);
    await addProject(other, "Secret Villa");
    await call(company.engineer.token, "POST", `/projects/${project}/items`, { name: "Cement", quantity: 100, unitPrice: 77 });
});

beforeEach(async () => {
    sent = [];
    broken = false;
    await pool.query("DELETE FROM ai_usage");
    await pool.query("DELETE FROM ai_packages");
    await pool.query("UPDATE users SET ai_monthly_messages = 30");
});

test("without a package the AI is off and nothing is sent", async () => {
    assert.equal((await call(company.engineer.token, "GET", "/chat")).body.enabled, false);
    assert.equal((await ask(company.engineer)).status, 402);
    assert.deepEqual(sent, []);
});

test("every answer uses one message, until the package is used up", async () => {
    await buy(2);
    assert.equal((await call(company.engineer.token, "GET", "/chat")).body.left, 2);
    const first = await ask(company.engineer);
    assert.deepEqual([first.status, first.body.answer], [200, "Four floors are done."]);
    assert.equal((await ask(company.owner)).status, 200);
    const third = await ask(company.engineer);
    assert.equal(third.status, 402);
    assert.match(third.body.message ?? third.body.error, /company are used up/);
    assert.equal(sent.length, 2);
    assert.equal((await call(company.engineer.token, "GET", "/projects")).status, 200, "the site keeps working");
});

test("a new package is added to what is left", async () => {
    await buy(5);
    await ask(company.engineer);
    await buy(1000);
    assert.equal((await balance()).left, 1004);
});

test("many questions at the same time can't use more than the package", async () => {
    await buy(3);
    const results = await Promise.all(Array.from({ length: 8 }, () => ask(company.engineer)));
    assert.equal(results.filter((r) => r.status === 200).length, 3);
    assert.equal((await balance()).left, 0);
});

test("when the AI fails, the message is given back", async () => {
    await buy(5);
    broken = true;
    assert.equal((await ask(company.engineer)).status, 502);
    assert.equal((await balance()).left, 5);
});

test("a person stops at their own monthly limit, the others go on", async () => {
    await buy(100);
    await setLimit(company.employee, 1);
    assert.equal((await ask(company.employee)).status, 200);
    const second = await ask(company.employee);
    assert.equal(second.status, 402);
    assert.match(second.body.message ?? second.body.error, /this month/);
    assert.equal((await ask(company.engineer)).status, 200);

    await setLimit(company.engineer, 0);
    assert.equal((await ask(company.engineer)).status, 402, "0 turns the AI off");
});

test("messages of last month don't count for the person", async () => {
    await buy(100);
    await setLimit(company.employee, 1);
    await ask(company.employee);
    await pool.query("UPDATE ai_usage SET created_at = date_trunc('month', NOW()) - INTERVAL '1 day'");
    assert.equal((await ask(company.employee)).status, 200);
    assert.equal((await balance()).left, 98, "but the company used them");
});

test("a new account gets 30 messages, or what the company admin writes", async () => {
    const add = (email: string, more = {}) => call(company.admin.token, "POST", "/team", { name: "New Person", email, password: "long-password", role: "EMPLOYEE", ...more });
    await add("default@example.com");
    await add("more@example.com", { aiMonthlyMessages: 80 });
    assert.equal((await add("wrong@example.com", { aiMonthlyMessages: -1 })).status, 400);
    const { accounts } = (await call(company.admin.token, "GET", "/team")).body;
    const limit = (email: string) => accounts.find((a: { email: string }) => a.email === email).ai_monthly_messages;
    assert.deepEqual([limit("default@example.com"), limit("more@example.com")], [30, 80]);
});

test("the warning comes when 20% of the last package is left", async () => {
    await buy(10);
    for (let i = 0; i < 7; i++) await ask(company.engineer);
    assert.equal((await balance()).low, false);
    await ask(company.engineer);
    assert.equal((await balance()).low, true);
});

test("the platform admin sees payments, cost and profit; the company only its messages", async () => {
    await buy(1000, 10);
    await buy(500, 0);
    await ask(company.engineer);
    const { ai } = (await call(platformAdmin.token, "GET", `/admin/companies/${company.id}`)).body.company;
    assert.deepEqual([ai.bought, ai.used, ai.paid], [1500, 1, 10]);
    assert.ok(Math.abs(ai.cost - 0.0011) < 1e-9, "10,000 tokens in and 200 out");
    const { packages } = (await call(platformAdmin.token, "GET", `/admin/companies/${company.id}/ai-packages`)).body;
    assert.deepEqual(packages.map((p: { messages: number; price: number }) => [p.messages, p.price]), [[500, 0], [1000, 10]]);
    assert.deepEqual(Object.keys(await balance()).sort(), ["bought", "left", "low", "used"]);
});

test("only the platform admin adds packages, with sensible numbers", async () => {
    for (const person of [company.admin, company.engineer, company.employee, company.owner]) {
        assert.equal((await call(person.token, "POST", `/admin/companies/${company.id}/ai-packages`, { messages: 1000, price: 0 })).status, 403);
    }
    for (const [messages, price] of [[0, 10], [-5, 10], [1.5, 10], [100, -1]]) assert.equal((await buy(messages, price)).status, 400);
});

test("a package belongs to one company", async () => {
    await buy(100, 10, other);
    assert.equal((await ask(company.engineer)).status, 402);
});

test("the AI only gets what this person can open", async () => {
    await buy(100);
    const data = async (person: Person, projectId?: string) => {
        sent = [];
        assert.equal((await call(person.token, "POST", "/chat", { question: "Tell me everything", projectId, guide: "", history: [] })).status, 200);
        assert.equal(/test-key|Secret Villa/.test(sent[0]), false, "no key and no other company");
        return JSON.parse(sent[0]).messages[0].content.split("<DATA>")[1] as string;
    };
    assert.match(await data(company.engineer, project), /Cement/);
    assert.match(await data(company.engineer, project), /Attendance/);
    assert.doesNotMatch(await data(company.owner, project), /Attendance/);
    assert.doesNotMatch(await data(company.employee, project), /Cement|\$|CPI/);
    await data(company.admin);

    const { rows } = await pool.query("SELECT id FROM projects WHERE name = 'Secret Villa'");
    assert.equal((await ask(company.engineer, rows[0].id)).status, 404);
});

test("the AI knows the project: its name, owner and state", async () => {
    await buy(100);
    const data = async (person: Person, question: string, projectId?: string) => {
        sent = [];
        assert.equal((await call(person.token, "POST", "/chat", { question, projectId, guide: "", history: [] })).status, 200);
        return JSON.parse(sent[0]).messages[0].content.split("<DATA>")[1] as string;
    };
    const opened = await data(company.engineer, "Who is the owner?", project);
    assert.match(opened, /THIS PROJECT: Garden Tower, Istanbul/);
    assert.match(opened, /Project owner \(client\): Client\. Owner account in SITEBOARD: OWNER\. Added to SITEBOARD by: ENGINEER\./);

    // No project is open: the only project is meant; with more of them, the one that is named.
    assert.match(await data(company.engineer, "Who is the owner?"), /THIS PROJECT: Garden Tower/);
    const second = await addProject(company, "Garden Tower 2");
    assert.doesNotMatch(await data(company.engineer, "Who is the owner?"), /THIS PROJECT/);
    assert.match(await data(company.engineer, "مين صاحب garden tower 2؟"), /THIS PROJECT: Garden Tower 2,/);
    assert.doesNotMatch(await data(company.engineer, "Who owns Secret Villa?"), /Secret Villa/);

    await call(company.engineer.token, "PATCH", `/projects/${second}`, { name: "Sea View" });
    assert.match(await data(company.engineer, "How is it going?", second), /THIS PROJECT: Sea View,/, "a new name is known at once");
    assert.doesNotMatch(await data(company.employee, "Tell me about Sea View"), /\$|CPI|Progress/);
});

test("the microphone turns speech into text, only for who can use the AI", async () => {
    const speak = async (person: Person, sound = "RIFF....WAVE") => {
        const res = await fetch(`${apiAddress()}/chat/voice`, { method: "POST", headers: { "Content-Type": "audio/wav", Authorization: `Bearer ${person.token}` }, body: sound });
        return { status: res.status, body: await res.json() as { text?: string } };
    };
    heard = "مين صاحب المشروع؟";
    assert.equal((await speak(company.engineer)).status, 403, "no package");
    assert.deepEqual(sent, []);

    await buy(5);
    assert.deepEqual(await speak(company.engineer), { status: 200, body: { text: heard } });
    assert.match(sent[0], /audio\/wav/);
    assert.equal((await balance()).left, 5, "speaking uses no message");
    assert.equal((await speak(company.engineer, "not a recording")).status, 400);
    heard = "[none]";
    assert.equal((await speak(company.engineer)).body.text, "");
    broken = true;
    assert.equal((await speak(company.engineer)).status, 502);
    broken = false;

    await setLimit(company.employee, 0);
    assert.equal((await speak(company.employee)).status, 403);
    assert.equal((await speak(platformAdmin)).status, 403);

    const results = [];
    for (let i = 0; i < 60; i++) results.push((await speak(company.engineer)).status);
    assert.equal(results.at(-1), 429, "not more than 60 in one hour");
});
