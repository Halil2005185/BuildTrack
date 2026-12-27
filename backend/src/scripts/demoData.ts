// Fills the database with made-up companies, people and projects, to try the site with a lot of data.
//
//   npm run demo-data                 200,000 accounts
//   npm run demo-data -- 20000        another number of accounts (1,000 to 1,000,000)
//   npm run demo-data -- remove       deletes the demo data again
//
// Your own companies are not touched: all demo companies, accounts and projects have an id that starts with "dede0000".
// The accounts get one random password, printed at the end. Running it again replaces the old demo data.
import "dotenv/config";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { readFileSync } from "fs";
import type pg from "pg";
import { pool, withTransaction } from "../config/db";
import { STAGES } from "../constants/stages";

const PEOPLE_IN_COMPANY = 500;
const PROJECTS = 5;
const BIG_COMPANY_PROJECTS = 40;
const BIG_COMPANY_PEOPLE = 5000;

const FIRST_NAMES = ["Ahmad", "Mehmet", "Khalil", "Mustafa", "Omar", "Ali", "Yusuf", "Hasan", "Emre", "Samir", "Lina", "Ayşe", "Fatma", "Nour", "Zeynep", "Bilal", "Tarek", "Murat", "Ibrahim", "Can", "Rami", "Burak", "Maya", "Elif", "Karim", "Serkan", "Huda", "Deniz", "Walid", "Onur"];
const LAST_NAMES = ["Saleh", "Yılmaz", "Haddad", "Demir", "Darwish", "Kaya", "Khoury", "Çelik", "Masri", "Şahin", "Nasser", "Aydın", "Halabi", "Öztürk", "Hamdan", "Arslan", "Issa", "Doğan", "Mansour", "Koç", "Najjar", "Kurt", "Sabbagh", "Özdemir", "Shami", "Polat", "Hariri", "Aksoy", "Zein", "Güneş"];
const COMPANY_NAMES = ["Atlas", "Cedar", "Bosphorus", "Horizon", "Anatolia", "Summit", "Levant", "Marmara", "Granite", "Orient", "Pearl", "Delta", "Falcon", "Olive", "Taurus", "Nova", "Skyline", "Phoenix", "Harbor", "Crescent"];
const PROJECT_NAMES = ["Garden", "Marina", "Park", "Sunset", "Central", "Green Valley", "Lake", "Hill", "City", "Riverside"];
const PROJECT_KINDS = ["Residence", "Towers", "Offices", "Compound", "Hospital", "School", "Plaza", "Hotel"];
const CITIES = ["Istanbul", "Ankara", "Izmir", "Bursa", "Gaziantep", "Antalya", "Mersin", "Konya", "Adana", "Hatay"];
// name, unit, quantity for each floor, price
const ITEMS: [string, string, number, number][] = [
    ["Ready-mix concrete C30", "m3", 95, 110], ["Rebar B500", "ton", 11, 780], ["Formwork", "m2", 620, 14], ["Blockwork 20 cm", "m2", 410, 22],
    ["Doors and windows", "pcs", 34, 260], ["Electrical installation", "m2", 450, 24], ["Plumbing and sanitary", "m2", 450, 21], ["Plaster and paint", "m2", 1100, 9],
    ["Floor tiles", "m2", 430, 27], ["Facade cladding", "m2", 210, 65],
];
const REPORTS: [string, string][] = [
    ["Concrete poured", "The slab was poured today without problems. The next floor starts after curing."],
    ["Material delivery", "Rebar and blocks arrived on time and are stored next to the crane."],
    ["Safety check", "All workers had helmets and vests. Two loose guard rails were fixed."],
    ["Rain delay", "Outside work stopped for half a day because of the rain. Inside work continued."],
    ["Electrical work", "Cables on the lower floors are finished and tested."],
    ["Visit of the client", "The client walked through the site and approved the samples of the tiles."],
];

// Ids that can be calculated: kind 1 = company, 2 = user, 3 = project, 4 = building, 5 = stage
const id = (kind: number, n: string) => `('dede0000-000${kind}-4000-8000-' || lpad(to_hex((${n})::bigint), 12, '0'))::uuid`;
const isDemo = (column: string, kind: number) =>
    `${column} BETWEEN 'dede0000-000${kind}-4000-8000-000000000000' AND 'dede0000-000${kind}-4000-8000-ffffffffffff'`;
const list = (values: string[]) => `(ARRAY[${values.map((v) => `'${v.replace(/'/g, "''")}'`).join(",")}])`;
const pick = (values: string[], n: string) => `${list(values)}[1 + mod((${n})::int, ${values.length})]`;

async function step(text: string, run: () => Promise<unknown>) {
    const start = Date.now();
    process.stdout.write(`${text}... `);
    await run();
    console.log(`${((Date.now() - start) / 1000).toFixed(1)} s`);
}

async function remove(client: pg.PoolClient) {
    // Projects first: their attendance, floors and costs go with them.
    await client.query(`DELETE FROM projects WHERE ${isDemo("company_id", 1)}`);
    await client.query(`DELETE FROM companies WHERE ${isDemo("id", 1)}`);
}

async function fill(client: pg.PoolClient, people: number, passwordHash: string) {
    const big = Math.min(BIG_COMPANY_PEOPLE, Math.floor(people / 2));
    const others = Math.max(1, Math.round((people - big) / PEOPLE_IN_COMPANY));
    const companies = others + 1;

    await step("Companies", async () => {
        await client.query(
            `INSERT INTO companies (id, name, currency, created_at)
            SELECT ${id(1, "n")},
                CASE WHEN n = 1 THEN 'Demo Big Construction' ELSE 'Demo ' || ${pick(COMPANY_NAMES, "n")} || ' Construction ' || n END,
                (ARRAY['USD','TRY','EUR'])[1 + mod(n - 1, 3)], NOW() - make_interval(days => 400) - make_interval(mins => n)
            FROM generate_series(1, $1::int) n`, [companies]);
        await client.query(
            `INSERT INTO ai_packages (company_id, messages, price)
            SELECT ${id(1, "n")}, 1000, 25 FROM generate_series(1, $1::int) n`, [companies]);
    });

    // In every company: person 1 is the admin, 2-6 are engineers, 7-10 are owners, the rest are employees.
    await step("Accounts", async () => {
        await client.query(
            `CREATE TEMP TABLE demo_people ON COMMIT DROP AS
            SELECT n, company, place, ${id(2, "n")} AS id,
                (CASE WHEN place = 1 THEN 'COMPANY_ADMIN' WHEN place <= 6 THEN 'ENGINEER' WHEN place <= 10 THEN 'OWNER' ELSE 'EMPLOYEE' END)::user_role AS role,
                ${pick(FIRST_NAMES, "floor(random() * 1000)")} || ' ' || ${pick(LAST_NAMES, "floor(random() * 1000)")} AS name
            FROM (
                SELECT n,
                    CASE WHEN n <= $2 THEN 1 ELSE 2 + mod(n - $2 - 1, $3) END AS company,
                    CASE WHEN n <= $2 THEN n ELSE 1 + (n - $2 - 1) / $3 END AS place
                FROM generate_series(1, $1::int) n
            ) p`, [people, big, others]);
        await client.query(
            `INSERT INTO users (id, name, email, password_hash, role, company_id, created_at)
            SELECT id, name, lower(replace(role::text, 'COMPANY_', '')) || place || '.company' || company || '@demo.test', $1, role, ${id(1, "company")},
                NOW() - make_interval(days => 390) + make_interval(mins => place)
            FROM demo_people`, [passwordHash]);
        await client.query("CREATE INDEX ON demo_people (company, place)");
        await client.query(
            `INSERT INTO pay_rates (user_id, month, pay_type, rate)
            SELECT id, (date_trunc('month', NOW()) - INTERVAL '6 months')::date, CASE WHEN mod(n, 3) = 0 THEN 'HOUR' ELSE 'DAY' END,
                CASE WHEN mod(n, 3) = 0 THEN 6 + mod(n, 7) ELSE 50 + 5 * mod(n, 9) END
            FROM demo_people WHERE role = 'EMPLOYEE'`);
    });

    await step("Projects and buildings", async () => {
        // pace: the speed of the work against the plan. 1 = as planned.
        await client.query(
            `CREATE TEMP TABLE demo_projects ON COMMIT DROP AS
            SELECT n, company, place, ${id(3, "n")} AS id, CURRENT_DATE - (120 + floor(random() * 400))::int AS start_date,
                500 + floor(random() * 300)::int AS span, 0.9 + random() * 0.35 AS pace, 0.85 + random() * 0.3 AS price
            FROM (
                SELECT row_number() OVER (ORDER BY company, place) AS n, company, place
                FROM generate_series(1, $1::int) company, LATERAL generate_series(1, CASE WHEN company = 1 THEN $2::int ELSE $3::int END) place
            ) p`, [companies, BIG_COMPANY_PROJECTS, PROJECTS]);
        await client.query(
            `INSERT INTO projects (id, name, location, client, start_date, end_date, contingency, company_id, owner_id, created_by, created_at, work_start, work_end)
            SELECT p.id, ${pick(PROJECT_NAMES, "p.n * 7 + p.place")} || ' ' || ${pick(PROJECT_KINDS, "p.n * 3 + p.place")} || ' ' || p.place,
                ${pick(CITIES, "p.n")}, owner.name, p.start_date, p.start_date + p.span, 10, ${id(1, "p.company")}, owner.id, engineer.id,
                NOW() - make_interval(mins => p.place), '08:00', '17:00'
            FROM demo_projects p
            LEFT JOIN demo_people owner ON owner.company = p.company AND owner.place = 7 + mod(p.place, 4)
            LEFT JOIN demo_people engineer ON engineer.company = p.company AND engineer.place = 2 + mod(p.place, 5)`);
        await client.query(
            `CREATE TEMP TABLE demo_buildings ON COMMIT DROP AS
            SELECT p.n * 10 + b AS n, ${id(4, "p.n * 10 + b")} AS id, p.n AS project, b,
                3 + floor(random() * 10)::int AS floors, floor(random() * 3)::int AS basements
            FROM demo_projects p, LATERAL generate_series(1, 1 + mod(p.n, 4)::int) b`);
        await client.query(
            `INSERT INTO buildings (id, project_id, name, floors, basements)
            SELECT id, ${id(3, "project")}, 'Block ' || chr(64 + b), floors, basements FROM demo_buildings`);
    });

    await step("Stages and floors", async () => {
        await client.query(
            `CREATE TEMP TABLE demo_stages ON COMMIT DROP AS
            SELECT b.n * 100 + s.place AS n, b.id AS building, b.project, b.floors, b.basements, s.*
            FROM demo_buildings b, jsonb_to_recordset($1::jsonb)
                AS s(place int, type text, en text, ar text, "from" float, "to" float, weight float, main boolean)`,
            [JSON.stringify(STAGES.map((stage, i) => ({ ...stage, place: i + 1 })))]);
        await client.query(
            `INSERT INTO stages (id, project_id, building_id, type, name_en, name_ar, is_main, stage_order, start_date, end_date, weight)
            SELECT ${id(5, "s.n")}, p.id, s.building, s.type::stage_type, s.en, s.ar, COALESCE(s.main, FALSE), s.place,
                p.start_date + round(p.span * s."from")::int, p.start_date + round(p.span * s."to")::int, s.weight
            FROM demo_stages s JOIN demo_projects p ON p.n = s.project`);
        // The part of the project after which a floor is finished. The main stages follow each other, floor by floor.
        await client.query(
            `INSERT INTO stage_floors (stage_id, building_id, floor_number, is_done, done_at, done_by)
            SELECT stage, building, floor, done_day <= CURRENT_DATE - 1, CASE WHEN done_day <= CURRENT_DATE - 1 THEN done_day + TIME '15:00' END,
                CASE WHEN done_day <= CURRENT_DATE - 1 THEN engineer END
            FROM (
                SELECT ${id(5, "s.n")} AS stage, s.building, f - s.basements AS floor, e.id AS engineer,
                    p.start_date + ceil(p.span / p.pace * CASE WHEN s.main
                        THEN 0.06 + 0.54 * (f + s.place / 3.0) / (s.floors + s.basements)
                        ELSE s."from" + (s."to" - s."from") * (f + 1.0) / (s.floors + s.basements) END)::int AS done_day
                FROM demo_stages s
                JOIN demo_projects p ON p.n = s.project
                LEFT JOIN demo_people e ON e.company = p.company AND e.place = 2 + mod(p.place, 5),
                LATERAL generate_series(0, s.floors + s.basements - 1) f
            ) x`);
    });

    await step("Estimates and costs", async () => {
        await client.query(
            `INSERT INTO cost_items (project_id, name, unit, quantity, unit_price)
            SELECT p.id, i.name, i.unit, round((i.amount * b.floors)::numeric, 1), round((i.price * p.price)::numeric, 2)
            FROM demo_projects p
            JOIN (SELECT project, SUM(floors + basements) AS floors FROM demo_buildings GROUP BY project) b ON b.project = p.n,
            (SELECT x->>0 AS name, x->>1 AS unit, (x->>2)::float AS amount, (x->>3)::float AS price FROM jsonb_array_elements($1::jsonb) x) i`,
            [JSON.stringify(ITEMS)]);
        // The money of a stage follows its finished floors, a bit cheaper or more expensive than planned.
        await client.query("ANALYZE stage_floors, stages, cost_items");
        await client.query(
            `INSERT INTO stage_costs (stage_id, amount, note, cost_date, created_by)
            SELECT s.id, round((e.total * s.weight / 100 * d.done / w.floors * (0.8 + random() * 0.45) / 2)::numeric, 2), CASE part WHEN 1 THEN 'Materials' ELSE 'Labor' END,
                GREATEST(s.start_date, d.last_day - part * 6), p.created_by
            FROM stages s
            JOIN projects p ON p.id = s.project_id
            JOIN (SELECT stage_id, COUNT(*) AS done, MAX(done_at)::date AS last_day FROM stage_floors WHERE is_done AND ${isDemo("stage_id", 5)} GROUP BY stage_id) d ON d.stage_id = s.id
            JOIN (SELECT project, SUM(floors + basements) AS floors FROM demo_buildings GROUP BY project) w ON ${id(3, "w.project")} = p.id
            JOIN (SELECT project_id, SUM(total)::float AS total FROM cost_items GROUP BY project_id) e ON e.project_id = p.id,
            generate_series(1, 2) part
            WHERE GREATEST(s.start_date, d.last_day - part * 6) <= CURRENT_DATE`);
    });

    await step("Site reports", () => client.query(
        `INSERT INTO reports (project_id, stage_id, author_id, title, content, report_date, created_at)
        SELECT p.id, ${id(5, "(p.n * 10 + 1) * 100 + 1 + mod(r, 6)")}, e.id, x.item->>0, x.item->>1, CURRENT_DATE - r * 4, NOW() - make_interval(days => r * 4)
        FROM demo_projects p
        LEFT JOIN demo_people e ON e.company = p.company AND e.place = 2 + mod(p.place, 5),
        generate_series(1, 10) r, LATERAL (SELECT $1::jsonb -> mod(p.n + r, ${REPORTS.length})::int AS item) x`, [JSON.stringify(REPORTS)]));

    // The big company has the attendance of this month and the month before, the others of the last 3 work days.
    await step("Attendance", async () => {
        await client.query(
            `CREATE TEMP TABLE demo_work ON COMMIT DROP AS
            SELECT w.id AS user_id, w.name, w.n, w.company, p.id AS project_id
            FROM demo_people w
            JOIN demo_projects p ON p.company = w.company AND p.place = 1 + mod(w.place, CASE WHEN w.company = 1 THEN $1::int ELSE $2::int END)
            WHERE w.role = 'EMPLOYEE'`, [BIG_COMPANY_PROJECTS, PROJECTS]);
        await client.query("INSERT INTO project_employees (project_id, user_id) SELECT project_id, user_id FROM demo_work");
        // Nine of ten come each day, some of them late. A few forget to check out.
        await client.query(
            `INSERT INTO attendance (project_id, user_id, worker_name, day, check_in, check_out, work_start, work_end)
            SELECT project_id, user_id, name, day,
                (day + TIME '07:45' + make_interval(mins => CASE WHEN chance < 0.85 THEN floor(random() * 15)::int ELSE 16 + floor(random() * 60)::int END)) AT TIME ZONE 'Europe/Istanbul',
                CASE WHEN random() > 0.01 THEN (day + CASE WHEN random() < 0.04 THEN TIME '11:00' ELSE TIME '17:00' END + make_interval(mins => floor(random() * 40)::int)) AT TIME ZONE 'Europe/Istanbul' END,
                '08:00', '17:00'
            FROM (
                SELECT w.*, d.day::date AS day, random() AS chance
                FROM demo_work w
                JOIN (
                    SELECT day, row_number() OVER (ORDER BY day DESC) AS back
                    FROM generate_series(date_trunc('month', NOW()) - INTERVAL '1 month', CURRENT_DATE - 1, INTERVAL '1 day') day
                    WHERE EXTRACT(isodow FROM day) < 7
                ) d ON w.company = 1 OR d.back <= 3
                WHERE random() < 0.9
            ) x`);
    });
}

async function main() {
    // Never on the database of the real site.
    if (!["localhost", "127.0.0.1", "::1"].includes(process.env.PGHOST ?? "localhost") || process.env.NODE_ENV === "production") {
        throw new Error("Demo data is only for the database on your own computer (PGHOST=localhost).");
    }
    const wanted = process.argv[2] ?? "200000";
    const people = Number(wanted);
    if (wanted !== "remove" && !(Number.isInteger(people) && people >= 1000 && people <= 1_000_000)) {
        throw new Error("Write a number of accounts from 1000 to 1000000, or: remove");
    }

    await pool.query(readFileSync(new URL("../sql/indexes.sql", import.meta.url), "utf8"));
    if (wanted === "remove") {
        await step("Removing the demo data", () => withTransaction(remove));
        await pool.query("VACUUM ANALYZE");
        return;
    }

    const password = crypto.randomBytes(9).toString("base64url");
    const hash = await bcrypt.hash(password, 10);
    await withTransaction(async (client) => {
        await step("Removing old demo data", () => remove(client));
        await fill(client, people, hash);
    });
    await step("Finishing", () => pool.query("VACUUM ANALYZE"));

    const { rows: [n] } = await pool.query(
        `SELECT (SELECT COUNT(*) FROM users WHERE ${isDemo("id", 2)}) AS users, (SELECT COUNT(*) FROM companies WHERE ${isDemo("id", 1)}) AS companies,
            (SELECT COUNT(*) FROM projects WHERE ${isDemo("company_id", 1)}) AS projects`);
    console.log(`\n${Number(n.users).toLocaleString("en-US")} accounts in ${n.companies} companies with ${n.projects} projects.`);
    console.log(`\nLog in to the big company with one of these. The password is the same for all demo accounts:\n`);
    console.log(`  Password:       ${password}`);
    console.log("  Company admin:  admin1.company1@demo.test");
    console.log("  Engineer:       engineer2.company1@demo.test");
    console.log("  Owner:          owner7.company1@demo.test");
    console.log("  Employee:       employee11.company1@demo.test");
    console.log("\nA normal company: admin1.company2@demo.test, admin1.company3@demo.test, ...");
}

main()
    .catch((error) => {
        console.error(`\n${error instanceof Error ? error.message : error}`);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
