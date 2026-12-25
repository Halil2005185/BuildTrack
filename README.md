# BuildTrack

**A full-stack web app for managing construction projects.** It tracks cost estimation, floor-by-floor progress in every building, spending, site reports and alerts. Several companies can use it, and each one sees only its own data.

![Dashboard](docs/screenshots/dashboard.png)

> **Status:** in active development. The main features work end to end; see [Known limitations](#known-limitations).

---

## At a glance

| | |
|---|---|
| **Type** | Multi-tenant web app (SaaS-style) |
| **Domain** | Construction project management |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS 4 |
| **Backend** | Node.js, Express 5, TypeScript, REST API |
| **Database** | PostgreSQL, plain SQL (no ORM) |
| **Auth** | JWT and bcrypt, five roles |
| **Languages** | TypeScript, SQL, HTML, CSS |
| **Team** | 2 developers |

## The problem and the idea

On a construction site, information is usually spread across paper, chat groups and Excel files. It's hard to know what is really finished, how much has been spent and whether the project is late.

BuildTrack puts it all in one place:

1. The **engineer** sets up the project, its buildings, the stages and the bill of quantities.
2. The **engineer** ticks finished floors, records costs and writes the reports, which the site team can read.
3. The **system** calculates progress, earned value, forecasts and alerts.
4. The **client** logs in to see the progress of their own project.

```text
Company
└── Project (site)
    ├── Buildings
    │   └── Stages
    │       ├── Floors (B1, Ground, Floor 1, ...)
    │       └── Costs
    ├── Site works (roads, fences, landscaping)
    ├── Estimation items
    └── Reports
```

## Screenshots

> The screenshots use made-up demo data.

### Building management: stages, floors and schedule
Each building has its own stages with planned dates, money spent, progress and status, plus a Gantt-style schedule.

![Building management](docs/screenshots/management.png)

### Cost and quantity estimation
A bill of quantities (quantity × unit cost) plus a contingency percentage gives the project budget.

![Estimation](docs/screenshots/estimation.png)

### Reports and earned value
Site reports for the client, with planned vs. actual progress, CPI/SPI and a forecast finish date.

![Reports](docs/screenshots/reports.png)

<table>
  <tr>
    <td width="50%"><b>Buildings</b><br><img src="docs/screenshots/buildings.png" alt="Buildings"></td>
    <td width="50%"><b>Alerts</b><br><img src="docs/screenshots/alerts.png" alt="Alerts"></td>
  </tr>
  <tr>
    <td><b>Team and roles</b><br><img src="docs/screenshots/team.png" alt="Team"></td>
    <td><b>Platform admin: companies</b><br><img src="docs/screenshots/companies.png" alt="Companies"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><b>Login</b><br><img src="docs/screenshots/login.png" alt="Login" width="60%"></td>
  </tr>
</table>

## Features

- **Multi-tenant companies:** each company has its own projects and accounts and can't see another company's data. Stopping an account or a company takes effect immediately.
- **Role-based access:** five roles, from platform admin to read-only client, checked on every API request.
- **Buildings and floors:** a project has one or more buildings, each with its own floors and basements.
- **Stages:** every building starts with 11 standard stages (formwork, rebar, concrete, walls, electrical, ...). Stages can be added, edited, deleted and reordered by drag and drop.
- **Floor order rules:** the server enforces real construction order (see below), so the data stays realistic.
- **Site works:** work shared by the whole site, such as roads and fences.
- **Cost estimation:** bill of quantities with contingency, giving the project budget.
- **Cost tracking:** costs recorded on each stage, compared with the budget.
- **Earned value management:** PV, EV, AC, CPI, SPI and forecast cost and finish date.
- **Alerts:** warnings when the budget is exceeded, a stage falls behind or the finish date is expected to slip.
- **Reports:** site reports linked to stages, with progress and spending views.
- **3D model:** every building in 3D, floor by floor, following the ticked floors. Upload a building's IFC file (Revit, ArchiCAD, ...) to see its real design; the server turns it into a small model and suggests its floors. Without a file, a simple shape with the right floors is shown.
- **Attendance with a QR code:** a new code for each day and project; workers scan it when they arrive and leave, and their name appears on the engineer's screen right away. It shows who is late or missing, and times can be written by hand when the code was forgotten.
- **Help chat:** a help button on every page with ready answers, searched in the browser (no AI, no API key). The answers are in `frontend/src/features/help/helpTopics.ts`.
- **Tour:** a full-screen presentation for clients: the camera goes around the buildings, opens the floors and looks into the rooms by itself.
- **Realistic designs (optional):** a GLB file per building, with real materials, shown as the finished building.
- **Start from an IFC file (optional):** choose it when creating a project, or later on the Buildings page, and every building in it is added with its name, floors, basements and stages.
- **Bilingual stage names:** English and Arabic.

### Floor order rules

Applied inside each building:

1. On each floor, the structure is finished in order: formwork, then rebar, then concrete.
2. A floor's structure can't start until the concrete of the floor below is done.
3. Finishing stages can be done in any order, but only on floors whose structure is done.
4. A finished floor can't be unticked while other finished work depends on it.

### Roles

| Role | Can do |
|---|---|
| `ADMIN` | Platform admin: manages companies and their admins, sees no project data |
| `COMPANY_ADMIN` | Manages the company's accounts and all its projects |
| `ENGINEER` | Manages projects, buildings, stages and the estimation, ticks floors, records costs, writes reports |
| `EMPLOYEE` | Site worker: checks in and out with the QR code, reads the project reports |
| `OWNER` | The client: views only the projects they own and can write reports on them |

## Tech stack

### Frontend

| Library | Used for |
|---|---|
| **React 19** | Component-based UI |
| **TypeScript** | Static typing |
| **Vite 8** | Dev server and production build |
| **React Router 7** | Page routing and nested layouts |
| **TanStack React Query 5** | Fetching, caching and refreshing server data |
| **Zustand 5** | Login session state, saved in the browser |
| **Axios** | HTTP client with the JWT token attached |
| **Tailwind CSS 4** | Styling |
| **Lucide React** | Icons |
| **three.js** | The 3D page |
| **ESLint** | Code quality |

### Backend

| Library | Used for |
|---|---|
| **Node.js** | Server runtime |
| **Express 5** | REST API |
| **TypeScript and tsx** | Typed server code, run directly in development |
| **node-postgres (`pg`)** | Database access with plain SQL and transactions |
| **Zod 4** | Validating request bodies and URL parameters |
| **jsonwebtoken** | Stateless authentication |
| **bcrypt** | Password hashing |
| **web-ifc, meshoptimizer** | Reading IFC files and making them small enough for the browser |
| **dotenv, cors, express-async-handler** | Configuration, cross-origin requests, async error handling |

### Database and tools

- **PostgreSQL** (developed on 18, needs 15 or newer): 13 tables, foreign keys, triggers for `updated_at`
- **Git and GitHub** for version control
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
| Services | Business rules: floor order, progress, earned value, alerts |
| Repositories | SQL queries |

The frontend is organised by feature (`features/management`, `features/reports`, ...), with all server calls in `api/` and wrapped in React Query hooks in `hooks/`.

```text
BuildTrack/
├── backend/src/
│   ├── routes/  controllers/  services/  repositories/
│   ├── validators/  middlewares/  constants/
│   ├── scripts/        create the platform admin
│   └── sql/            tables and migrations
├── frontend/src/
│   ├── features/       pages, grouped by feature
│   ├── components/     shared layout and UI
│   ├── api/  hooks/  store/  types/  utils/
└── docs/screenshots/
```

### Database tables

`companies` · `users` · `projects` · `buildings` · `stages` · `stage_floors` · `stage_costs` · `cost_items` · `reports` · `building_models` · `building_designs` · `attendance_codes` · `attendance`

### How the numbers are calculated

| Value | Calculation |
|---|---|
| Stage progress | Finished floors ÷ all floors of the stage |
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
- Server state on the frontend with React Query: caching, invalidation and optimistic UI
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
```

For the 3D page and the attendance, also run these three (on a new or an existing database):

```bash
psql -U postgres -d buildtrack -f backend/src/sql/building_models.sql
psql -U postgres -d buildtrack -f backend/src/sql/building_designs.sql
psql -U postgres -d buildtrack -f backend/src/sql/attendance.sql
```

The `*_migration*.sql` files only update an older database.

**2. Backend:** create `backend/.env`

```env
PORT=5000
PGHOST=localhost
PGPORT=5432
PGDATABASE=buildtrack
PGUSER=postgres
PGPASSWORD=your_password
JWT_SECRET=a_long_random_secret
JWT_EXPIRES_IN=7d
```

```bash
cd backend
npm install
npm run create-admin -- admin@example.com "Admin"   # prints the password once
npm run dev
```

**3. Frontend:** create `frontend/.env` with `VITE_API_URL=http://localhost:5000/api`, then:

```bash
cd frontend
npm install
npm run dev
```

To try the QR code with a phone on the same Wi-Fi, use `npm run dev:phone` and open the Network address it prints.

Open <http://localhost:5173>, log in as the platform admin, create a company with its admin, then log in as that admin to create projects.

**4. Tests**

```bash
cd backend
npm test
```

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
| `/projects/:projectId/reports` | Reports |

## Known limitations

- Alert limits are set in the backend code and can't be changed from the app yet.
- The frontend still contains an unused mock data layer from early development.
- Automated tests cover the floor-order rules and the SQL files only; the API and the frontend have none yet.

## Contributors

- [Halil Ismail](https://github.com/Halil2005185)
- [salam-mhimid](https://github.com/salam-mhimid)
