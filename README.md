# BuildTrack

**A web app for managing construction projects, from the first estimate to the finished building.** It tracks costs, floor-by-floor progress, site reports and the daily attendance of the workers, and shows every building in 3D. Several companies can use it, and each one sees only its own data.

![The site in 3D, with the progress of every building](docs/screenshots/model-progress.png)

> **Status:** in active development. The main features work end to end; see [Known limitations](#known-limitations). In the app itself the name is **SITEBOARD**.

**Contents:** [Idea](#the-problem-and-the-idea) · [Features](#features) · [Roles](#roles) · [More screenshots](#more-screenshots) · [Tech stack](#tech-stack) · [Architecture](#architecture) · [Running it locally](#running-it-locally) · [API](#api-overview)

---

## At a glance

| | |
|---|---|
| **Type** | Multi-tenant web app (SaaS-style) |
| **Domain** | Construction project management |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS 4, three.js |
| **Backend** | Node.js, Express 5, TypeScript, REST API |
| **Database** | PostgreSQL, plain SQL (no ORM) |
| **Auth** | JWT and bcrypt, five roles |
| **Team** | 2 developers |

## The problem and the idea

On a construction site, information is usually spread across paper, chat groups and Excel files. It's hard to know what is really finished, how much has been spent, who came to work and whether the project is late.

BuildTrack puts it all in one place:

1. The **engineer** creates the project, by hand or from the IFC file of the design, and adds the bill of quantities.
2. The **workers** scan a QR code when they arrive and when they leave.
3. The **engineer** ticks finished floors, records costs and writes reports.
4. The **system** calculates progress, earned value, forecasts and alerts, and colours the 3D model.
5. The **client** logs in, follows their own project and takes a tour of the building.

```text
Company
├── Accounts
└── Project (site)
    ├── Buildings
    │   ├── Stages
    │   │   ├── Floors (B1, Ground, Floor 1, ...)
    │   │   └── Costs
    │   └── 3D files (IFC model, GLB design)
    ├── Site works (roads, fences, landscaping)
    ├── Estimation items
    ├── Reports
    └── Attendance (one QR code per day)
```

## Features

### 3D model and tour

- **Real designs from IFC files** (Revit, ArchiCAD, Tekla, ...): the server turns the file into a small model that opens in the browser, with the design's own shapes, colours and furniture. Without a file, a simple shape with the right number of floors is shown.
- **A project from one file:** choose the site's IFC file when creating a project, and every building in it is added with its name, floors, basements and stages.
- **Progress in 3D:** the model follows the ticked floors, from formwork and rebar to concrete and finished walls. A timeline shows the site on an earlier day.
- **Look inside:** open any floor from above, and click a wall or a door to see what it is and if its stage is finished.
- **Realistic designs (optional):** a GLB file per building, with real materials and textures.
- **Tour:** a full-screen presentation for clients. The camera goes around the buildings, opens the floors and looks into the rooms by itself.

![The tour, inside an apartment](docs/screenshots/tour.png)

### Attendance with a QR code

- **A new code for each day and project**, shown on a screen or printed. Workers scan it to check in and check out.
- **The name appears on the engineer's screen** within a few seconds, so nobody can check in for someone else unnoticed.
- **Late, left early or missing:** calculated from the work hours of the project.
- **On the clock of the site:** every project has a time zone, so late arrivals are right wherever the server is.
- **By hand:** when the code was forgotten, the times of one employee or of all of them are written together. These rows are marked.
- Search by name, filters and every past day.
- **Employees per project:** an employee only sees, and only checks in on, the projects they were put on. The engineer chooses them on the attendance page, the company admin also in the account.

### Payroll

- **Calculated from the attendance** of all projects, month by month. Only the company admin sees it.
- **Per day or per hour:** chosen for each employee, or for many together. Per hour pays the time between check-in and check-out.
- **Half days:** by default a day under 4 hours is half a day and under 1 hour is not paid. Each company sets its own limits.
- **Close the month** after paying: its numbers are saved and don't change anymore, and the page says when the attendance was changed later.
- **Nobody is paid twice:** a worker can't check in at a second site before leaving the first, and times written by hand can't overlap.
- **A new pay counts from its month on** and never changes the months before.
- Warns about people without a pay and days without check-out, and makes an **Excel file**.

![Attendance of one day](docs/screenshots/attendance.png)

### Progress, costs and reports

- **Buildings and floors:** a project has one or more buildings, each with its own floors and basements.
- **Stages:** every building starts with 11 standard stages (formwork, rebar, concrete, walls, electrical, ...), named in English and Arabic. Stages can be added, edited, deleted and reordered by drag and drop, and each has a weight in the progress.
- **Site works:** work shared by the whole site, such as roads and fences.
- **Cost estimation:** a bill of quantities plus a contingency gives the project budget.
- **Cost tracking:** costs recorded on each stage, compared with the budget.
- **Earned value management:** PV, EV, AC, CPI, SPI, forecast cost and finish date.
- **Alerts:** when the budget is exceeded, a stage falls behind or the finish date is expected to slip.
- **Reports:** site reports linked to stages, with up to 10 photos each, and progress and spending charts.
- **PDF report:** progress of every building and the site reports of chosen dates, with or without photos and costs. The browser saves it as PDF.
- **Plans:** PDF drawings of the project, opened on a computer or on a phone at the site.

### Companies and help

- **Archive:** a project is archived instead of deleted, and can be brought back. A deleted account can't log in anymore, but its name and pay stay in the payroll.
- **Currency:** each company chooses its own for all costs, budgets and pay.
- **Multi-tenant:** each company has its own projects and accounts and can't see another company's data. Stopping an account or a company takes effect immediately.
- **Help chat:** a help button on every page with ready answers for the page and the role of the user. They work without AI; they are in `frontend/src/features/help/helpTopics.ts`.
- **Long lists in pages:** companies, accounts, attendance, payroll and reports are sent 10, 20 or 50 at a time, and the database does the search and the filters. Totals, the Excel file and "select everyone" still count all of them.
- **Three languages:** English, Turkish and Arabic (from right to left), chosen on the login page or next to "Log out". The texts are in `frontend/src/i18n/tr.json` and `ar.json`; English is written in the code with `t('...')`. A test fails when a text has no translation.
- **AI assistant (optional):** with an API key, the chat answers questions in the user's language, also about the project: "who was late today?". Every project has its own chat, and the assistant knows its name, owner, dates and state. It only reads, it gets only the data this user can open, and it refuses other subjects. Without a key, or when the AI fails, the ready answers are used.
- **Speak instead of typing:** the microphone in the chat writes what you say, in English, Turkish or Arabic. The browser does it (Chrome, Safari, sometimes Edge); in other browsers there is no microphone button, so it needs no key; the browser may send the sound to its maker (Google, Apple) for this.
- **Prepaid AI messages:** the platform admin adds a package (for example 1,000 messages for $10) after a company has paid, and sees the payments, the estimated cost and the profit. The company admin sets how many messages each person may use per month, and can give more or reset the count to 0 when they are used up (press the number in **Team**). When a package is used up only the AI stops, not the site.

### Floor order rules

Applied inside each building:

1. On each floor, the structure is finished in order: formwork, then rebar, then concrete.
2. A floor's structure can't start until the concrete of the floor below is done.
3. Finishing stages can be done in any order, but only on floors whose structure is done.
4. A finished floor can't be unticked while other finished work depends on it.

## Roles

Checked on the server on every request, not only hidden in the pages.

| | Platform admin | Company admin | Engineer | Employee | Owner (client) |
|---|:---:|:---:|:---:|:---:|:---:|
| Companies | ✅ | | | | |
| Accounts of the company | | ✅ | | | |
| Create and edit projects, buildings, stages, estimation, 3D files | | ✅ | ✅ | | |
| Tick floors and record costs | | ✅ | ✅ | | |
| See progress, costs, alerts and the 3D model | | ✅ | ✅ | | own projects |
| Read reports and open plans | | ✅ | ✅ | projects they are on | own projects |
| Write reports, with photos | | ✅ | ✅ | | own projects |
| Add plans | | ✅ | ✅ | | |
| Manage the attendance and choose the employees of a project | | ✅ | ✅ | | |
| Payroll | | ✅ | | | |
| Check in and out, see their own days | | | | ✅ | |

The roles in the code are `ADMIN`, `COMPANY_ADMIN`, `ENGINEER`, `EMPLOYEE` and `OWNER`. Employees never receive the project's costs, and only the company admin receives what people earn.

## More screenshots

> All screenshots use made-up demo data. Some were taken before the newest pages were added to the menu.

**Building management:** stages, floors and a Gantt-style schedule.

![Building management](docs/screenshots/management.png)

<table>
  <tr>
    <td width="50%"><b>All projects</b><br><img src="docs/screenshots/dashboard.png" alt="All projects"></td>
    <td width="50%"><b>Cost and quantity estimation</b><br><img src="docs/screenshots/estimation.png" alt="Estimation"></td>
  </tr>
  <tr>
    <td><b>Reports and earned value</b><br><img src="docs/screenshots/reports.png" alt="Reports"></td>
    <td><b>Alerts</b><br><img src="docs/screenshots/alerts.png" alt="Alerts"></td>
  </tr>
  <tr>
    <td><b>Buildings</b><br><img src="docs/screenshots/buildings.png" alt="Buildings"></td>
    <td><b>Team and roles</b><br><img src="docs/screenshots/team.png" alt="Team"></td>
  </tr>
  <tr>
    <td><b>Platform admin: companies</b><br><img src="docs/screenshots/companies.png" alt="Companies"></td>
    <td align="center"><b>Help chat</b><br><img src="docs/screenshots/help.png" alt="Help chat" width="60%"></td>
  </tr>
</table>

## Tech stack

### Frontend

| Library | Used for |
|---|---|
| **React 19, TypeScript** | The user interface |
| **Vite 8** | Dev server and production build |
| **React Router 7** | Pages and nested layouts |
| **TanStack React Query 5** | Fetching, caching and refreshing server data |
| **Zustand 5** | Login session, saved in the browser |
| **Axios** | HTTP client with the JWT token attached |
| **Tailwind CSS 4, Lucide React** | Styling and icons |
| **three.js** | The 3D page and the tour |
| **qrcode.react, jsQR** | Drawing the QR code, and reading it from a phone photo |
| **ESLint, Vitest, Testing Library** | Code quality and tests |

### Backend

| Library | Used for |
|---|---|
| **Node.js, Express 5** | REST API |
| **TypeScript, tsx** | Typed server code, run directly |
| **node-postgres (`pg`)** | Plain SQL and transactions |
| **Zod 4** | Validating every input |
| **jsonwebtoken, bcrypt** | Login tokens and password hashing |
| **web-ifc, meshoptimizer** | Reading IFC files and making them small enough for the browser |
| **dotenv, cors, express-async-handler** | Configuration, cross-origin requests, async errors |

### Database and tools

- **PostgreSQL** (developed on 18, needs 15 or newer): 20 tables, foreign keys, triggers for `updated_at`
- **Git and GitHub**, with GitHub Actions running the lint, tests, build and type checks on every push to `main`
- **VS Code** as the editor
- **AI assistants** for discussion and help during development

## Architecture

The backend is built in layers, each with one job:

```text
Request → Route → Middleware (auth, role) → Controller → Service → Repository → PostgreSQL
```

| Layer | Job |
|---|---|
| Routes | API paths and the roles allowed on each |
| Middlewares | JWT check, role check, central error handler |
| Validators | Zod schemas for every input |
| Controllers | Read the request, send the response |
| Services | Business rules: floor order, progress, earned value, alerts, attendance |
| Repositories | SQL queries |

IFC files are converted in a separate process, so a big or broken file can't slow down or stop the server.

The frontend is organised by feature, with all server calls in `api/` and wrapped in React Query hooks in `hooks/`. The 3D page is loaded only when it is opened.

```text
BuildTrack/
├── backend/src/
│   ├── routes/  controllers/  services/  repositories/
│   ├── validators/  middlewares/  constants/  types/  utils/
│   ├── ifc/            IFC file → small 3D model
│   ├── scripts/        create the platform admin
│   └── sql/            tables and migrations
├── frontend/src/
│   ├── features/       pages: projects, buildings, model, management, estimation,
│   │                   reports, attendance, alerts, accounts, admin, help
│   ├── app/            routes and layouts
│   ├── components/     shared layout and UI
│   └── api/  hooks/  store/  types/  utils/
└── docs/screenshots/
```

### Database tables

| Area | Tables |
|---|---|
| Companies and accounts | `companies` · `users` |
| Projects | `projects` · `buildings` · `stages` · `stage_floors` · `stage_costs` · `cost_items` · `reports` |
| 3D files | `building_models` · `building_designs` |
| Reports and plans | `report_photos` · `project_plans` |
| Attendance and payroll | `attendance_codes` · `attendance` · `project_employees` · `pay_rates` · `payroll_closings` |
| AI assistant | `ai_packages` · `ai_usage` |

### How the numbers are calculated

| Value | Calculation |
|---|---|
| Stage progress | Finished floors ÷ all floors of the stage |
| Project progress | Average of the stages, by their weight and the floors of their building |
| Budget | Estimated cost + contingency |
| Earned value (EV) | Estimated cost × actual progress |
| Planned value (PV) | Estimated cost × progress planned by today |
| Cost index (CPI) | EV ÷ actual cost |
| Schedule index (SPI) | EV ÷ PV |
| Forecast cost (EAC) | Estimated cost ÷ CPI |

A CPI or SPI below 1 means the project is over budget or behind schedule.

## Skills shown in this project

- Designing a relational schema for a real domain, and writing SQL by hand with transactions
- Building a layered REST API with validation, central error handling and role-based access
- Multi-tenant data isolation: every query is scoped to the user's company
- Turning real construction rules into server-side business logic
- Earned value management (CPI, SPI, EAC) and alert rules
- Reading building files (IFC, GLB) and showing them fast in the browser with three.js
- Server state on the frontend with React Query: caching and invalidation
- Working in a team with Git and GitHub

## Running it locally

**Requirements:** Node.js, npm and PostgreSQL 15+.

**1. Database**

```bash
createdb -U postgres buildtrack
psql -U postgres -d buildtrack -f backend/src/sql/schema.sql
psql -U postgres -d buildtrack -f backend/src/sql/stages.sql
psql -U postgres -d buildtrack -f backend/src/sql/cost_items.sql
psql -U postgres -d buildtrack -f backend/src/sql/costs_stage.sql
psql -U postgres -d buildtrack -f backend/src/sql/reports.sql
psql -U postgres -d buildtrack -f backend/src/sql/updated_at_trigger.sql
psql -U postgres -d buildtrack -f backend/src/sql/building_models.sql
psql -U postgres -d buildtrack -f backend/src/sql/building_designs.sql
psql -U postgres -d buildtrack -f backend/src/sql/attendance.sql
psql -U postgres -d buildtrack -f backend/src/sql/ai.sql
psql -U postgres -d buildtrack -f backend/src/sql/site_tools.sql
psql -U postgres -d buildtrack -f backend/src/sql/work_rules.sql
psql -U postgres -d buildtrack -f backend/src/sql/indexes.sql
psql -U postgres -d buildtrack -f backend/src/sql/attendance_periods.sql
```

**Updating an older database?** The last eight files are safe to run on it, also more than once. The `*_migration*.sql` files are only for databases from before those changes. After `site_tools.sql`, employees keep the projects where they already have attendance; put the others on their projects.

**2. Backend:** copy `backend/.env.example` to `backend/.env` and fill in `PGPASSWORD` and `JWT_SECRET` (a long random text).

```bash
cd backend
npm install
npm run create-admin -- admin@example.com "Admin"   # prints the password once
npm run dev
```

**Demo data (optional).** To try the site with a lot of data, run this in `backend` (about a minute, 600 MB):

```bash
npm run demo-data              # 200,000 accounts in 391 companies with 1,990 projects
npm run demo-data -- 20000     # another number of accounts
npm run demo-data -- remove    # deletes the demo data again
```

It prints the accounts to log in with. Your own companies are not touched, and it only runs on a database on your own computer.

**3. Frontend:** create `frontend/.env`

```env
VITE_API_URL=http://localhost:5000/api
```

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>, log in as the platform admin, create a company with its admin, then log in as that admin to create projects.

**4. Trying the QR code with a phone (optional)**

A phone can't open `localhost`. Use `npm run dev:phone` instead of `npm run dev`, and open the **Network** address it prints on the computer and on the phone. Both must be on the same Wi-Fi.

**5. AI assistant (optional)**

Add these lines to `backend/.env` and start the backend again:

```env
AI_PROVIDER=gemini
AI_API_KEY=your_key
```

| `AI_PROVIDER` | Key from | Use it for |
|---|---|---|
| `gemini` | <https://aistudio.google.com> (has a free tier) | Testing with made-up data. On the free tier, Google may use the questions to improve its products |
| `claude` | <https://platform.claude.com> (paid) | Real companies |

The AI stays off for a company until the platform admin adds a package on its page in **Companies** (the price can be 0 for testing). `AI_MODEL` picks another model; then also set its prices in USD per million tokens with `AI_INPUT_PRICE` and `AI_OUTPUT_PRICE`, so the estimated cost is right. The key stays on the server and is never sent to the browser. Also set a monthly spending limit at the provider.

**6. Checks**

```bash
cd backend && npm test
cd frontend && npm run lint && npm test && npm run build
```

The backend tests call the real API on a temporary database (`buildtrack_test_...`) that is made and deleted by the tests. They use the server and password of `backend/.env` and never touch your own data. PostgreSQL has to be running.

### 3D files

| | IFC | GLB |
|---|---|---|
| **For** | Floors, progress and the real shape | Realistic materials (optional) |
| **From** | Revit, ArchiCAD, Tekla, ... | Blender and other 3D programs |
| **Limits** | 200 MB, IFC 2x3 or IFC 4, 50 buildings per file | 60 MB, textures inside the file, no Draco compression or KTX2 textures |

## API overview

All paths start with `/api`. Everything except `/health` and `/auth/login` needs a token.

| Path | Purpose |
|---|---|
| `/auth/login`, `/auth/me` | Log in, get the current user |
| `/admin/companies` | Companies and their accounts (platform admin) |
| `/team` | The company's own accounts |
| `/dashboard` | Summary of all projects |
| `/projects` | Projects |
| `/projects/:id/health` | Forecast and alerts |
| `/projects/:projectId/buildings` | Buildings |
| `/projects/:projectId/stages` | Stages, floors and costs |
| `/projects/:projectId/items` | Estimation items |
| `/projects/:projectId/reports` | Reports and their photos |
| `/projects/:projectId/plans` | PDF plans |
| `/projects/:projectId/employees` | Employees of the project |
| `/projects/:projectId/models` | IFC models |
| `/projects/:projectId/designs` | GLB designs |
| `/projects/:projectId/attendance` | QR code of the day, work hours and records |
| `/attendance/:code` | Check in and out with a scanned code |
| `/plans/:key` | One PDF plan, with a key that works for 5 minutes |
| `/company` | Settings of the own company (company admin) |
| `/payroll` | Payroll of the company (company admin) |
| `/chat` | AI assistant |

## Known limitations

- The AI assistant can be wrong. Its cost is an estimate from the used tokens; the real bill is at the provider.
- AI packages are paid outside the app and added by hand.
- The payroll has no breaks, overtime or taxes.
- A company has one currency, and changing it doesn't convert the amounts.
- Photos, plans and 3D files are kept in the database. A big installation should move them to a file storage.
- The attendance code stays the same for the whole day. Someone has to watch the screen to notice a code that was sent to a friend.
- Scanning inside the app takes a photo. Live video needs the site to run on https.
- Alert limits are set in the backend code and can't be changed from the app yet.
- The frontend still contains an unused mock data layer from early development.
- The automated tests cover login, permissions, company separation, project rules, attendance, payroll, photos, plans, AI messages and the main pages. Reading IFC files, the 3D view and the management pages are still tested by hand.

## Contributors

- [Halil Ismail](https://github.com/Halil2005185)
- [salam-mhimid](https://github.com/salam-mhimid)
