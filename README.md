# BuildTrack

A web app for managing construction projects: cost estimation, floor-by-floor progress in every building, reports and alerts.

> **Status:** in development, not finished yet. See [Known issues and unfinished work](#known-issues-and-unfinished-work).

## The idea

On a construction site, information is usually spread across paper, chats and Excel files. That makes it hard to know what is really finished, how much has been spent, and whether the project is late.

BuildTrack keeps it all in one place. The engineer sets up the estimation and the stages, the site team ticks finished floors and records costs, and the system works out progress, forecasts and alerts.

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

## Features

- **Companies and accounts:** each company has its own projects and accounts and cannot see another company's data. Stopping an account or a company takes effect immediately.
- **Buildings:** a project has one or more buildings, each with its own name, floors and basements.
- **Separate management per building:** every building has its own stages, dates, floors, costs and schedule.
- **Stages:** each building starts with 11 standard stages. Stages can be added, edited, deleted and reordered.
- **Site works:** work shared by the whole site, such as roads and fences. Each one has a single "finished" checkbox instead of floors.
- **Cost estimation:** a bill of quantities (quantity × unit cost) plus a contingency percentage gives the project budget.
- **Reports:** site reports linked to stages, with progress and spending views.
- **Alerts:** warnings when the budget is exceeded, a stage falls behind or the finish date is expected to slip.
- **Dashboard:** a summary of all projects and the state of their stages.

### Standard stages

| Type | Stages |
|---|---|
| Main (structure) | Carpentry (formwork), Steel fixing (rebar), Concrete |
| Other | Walls, Frames (doors and windows), Electrical, Water and plumbing, Gypsum or plaster, Flooring, Ceilings, Facades |

### Floor order rules

The rules apply inside each building separately:

1. On each floor, the main stages are finished in order: Carpentry, then Steel, then Concrete.
2. The structure of a floor can't start until the concrete of the floor below is finished.
3. The other stages can be done in any order, but only on floors whose structure is finished.
4. A finished floor can't be unticked while other finished work depends on it.

## Roles

| Role | What they can do |
|---|---|
| `ADMIN` | Platform admin: manages companies and their accounts, sees no project data |
| `COMPANY_ADMIN` | Manages the company's accounts and all its projects |
| `ENGINEER` | Manages projects, buildings, stages and the estimation |
| `EMPLOYEE` | Ticks floors, records costs and writes reports |
| `OWNER` | The client: views only the projects they own |

There is no public sign-up. The platform admin creates a company with its first company admin, who then creates the other accounts.

## Tools and technologies

### Frontend

| Tool | What we use it for |
|---|---|
| React 19 | Building the interface from components |
| TypeScript | Catching type errors before running the code |
| Vite | Development server and production build |
| React Router 7 | Moving between pages |
| TanStack React Query | Loading, caching and refreshing server data |
| Zustand | Keeping the login session in the browser |
| Axios | Sending requests with the login token attached |
| Tailwind CSS 4 | Styling |
| Lucide React | Icons |
| ESLint | Checking code quality |

### Backend

| Tool | What we use it for |
|---|---|
| Node.js | Running the server |
| Express 5 | Building the REST API |
| TypeScript and tsx | Writing the server and running it directly during development |
| node-postgres (`pg`) | Connecting to the database with plain SQL, without an ORM |
| Zod | Validating the data users send |
| JSON Web Token | Proving who the user is after login |
| bcrypt | Hashing passwords |
| dotenv | Reading settings from the `.env` file |
| cors | Letting the frontend call the API |
| express-async-handler | Passing errors from async code to the error handler |

### Database and other tools

- **Database:** PostgreSQL. The project is developed on version 18 and needs version 15 or newer.
- **Version control:** Git and GitHub.
- **AI:** used for discussion and for help during development. It did not build the whole project.

## Project structure

```text
BuildTrack/
├── backend/src/
│   ├── routes/         API paths and permissions
│   ├── controllers/    read the request, send the response
│   ├── services/       business rules
│   ├── repositories/   SQL queries
│   ├── validators/     Zod schemas
│   ├── middlewares/    authentication and error handling
│   ├── constants/      roles, default stages, alert rules
│   ├── scripts/        create the platform admin
│   └── sql/            tables and migrations
└── frontend/src/
    ├── features/       pages, grouped by feature
    ├── components/     shared layout and UI
    ├── api/            calls to the backend
    ├── hooks/          React Query hooks and permissions
    ├── store/          login session
    ├── types/          TypeScript types
    └── utils/          formatting and floor helpers
```

Every request goes through the backend in this order:

```text
Route → Controller → Service → Repository → PostgreSQL
```

### Database tables

| Table | What it stores |
|---|---|
| `companies` | Companies |
| `users` | Accounts and roles |
| `projects` | Projects |
| `buildings` | The buildings of each project |
| `stages` | The stages of each building, and site works |
| `stage_floors` | Whether each floor is finished, per stage |
| `stage_costs` | Costs recorded on stages |
| `cost_items` | Estimation items |
| `reports` | Site reports |

## How the numbers are calculated

| Value | Calculation |
|---|---|
| Stage progress | Finished floors ÷ all floors of the stage |
| Budget | Estimated cost + contingency percentage |
| Earned value (EV) | Estimated cost × actual progress |
| Planned value (PV) | Estimated cost × progress planned by today |
| Cost index (CPI) | EV ÷ money spent |
| Schedule index (SPI) | EV ÷ PV |
| Forecast cost | Estimated cost ÷ CPI |

A CPI below 1 means the work is costing more than planned. An SPI below 1 means the project is behind schedule.

## Running it locally

**Requirements:** Node.js, npm and PostgreSQL 15 or newer.

### 1. Get the code

```bash
git clone https://github.com/Halil2005185/BuildTrack.git
cd BuildTrack
```

### 2. Create the database

First add the missing semicolon in `stages.sql`, as described in [Known issues](#known-issues-and-unfinished-work). Then run the files in this order:

```bash
createdb -U postgres buildtrack
psql -U postgres -d buildtrack -f backend/src/sql/schema.sql
psql -U postgres -d buildtrack -f backend/src/sql/stages.sql
psql -U postgres -d buildtrack -f backend/src/sql/cost_items.sql
psql -U postgres -d buildtrack -f backend/src/sql/costs_stage.sql
psql -U postgres -d buildtrack -f backend/src/sql/reports.sql
psql -U postgres -d buildtrack -f backend/src/sql/updated_at_trigger.sql
```

The `*_migration*.sql` files are only for updating an older database. A new install doesn't need them.

### 3. Start the backend

Create `backend/.env`:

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

Then install the packages, create the platform admin and start the server:

```bash
cd backend
npm install
npm run create-admin -- admin@example.com "Admin"
npm run dev
```

The admin password is printed only once, so save it.

### 4. Start the frontend

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Then, in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>, log in as the platform admin and create a company with its admin. Then log in as that company admin to create projects.

Never push the `.env` files to GitHub: they contain secrets.

## API overview

All paths start with `/api`. Everything except `/health` and `/auth/login` requires a login.

| Path | Purpose |
|---|---|
| `/health` | Check the server and the database |
| `/auth/login`, `/auth/me` | Log in, get the current user |
| `/admin/companies` | Companies and their accounts |
| `/team` | The company's own accounts |
| `/dashboard` | Summary of all projects |
| `/projects` | Projects |
| `/projects/:id/health` | Forecast and alerts |
| `/projects/:projectId/buildings` | Buildings |
| `/projects/:projectId/stages` | Stages, floors and costs |
| `/projects/:projectId/items` | Estimation items |
| `/projects/:projectId/reports` | Reports |

## Known issues and unfinished work

- **Missing semicolon in `backend/src/sql/stages.sql`:** the statement that creates `stage_floors` has no semicolon at the end, so a new install doesn't get that table. Until it is fixed, change the last `)` before `SELECT * FROM stage_floors;` to `);`.
- **Test queries left in the SQL files:** `schema.sql` and `cost_items.sql` print some errors because of them. The tables are still created.
- **Fixed alert rules:** the limits are written in the backend code and can't be changed from the app yet.
- **Old mock code:** the frontend still contains a mock data layer from the start of the project. The current pages don't use it.
- **No automated tests** in the repository yet.

## Contributors

- [Halil Ismail](https://github.com/Halil2005185)
- [salam-mhimid](https://github.com/salam-mhimid)
