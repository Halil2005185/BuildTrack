-- أدوار المستخدمين
--   ADMIN          = platform admin: manages companies (no company)
--   COMPANY_ADMIN  = manages their company's accounts and all its projects
--   ENGINEER       = manages all projects of their company
--   EMPLOYEE       = records work (floors, costs, reports) on their company's projects
--   OWNER          = client: views the projects they own
CREATE TYPE user_role AS ENUM ('ADMIN', 'ENGINEER', 'OWNER', 'EMPLOYEE', 'COMPANY_ADMIN');

CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    name VARCHAR(150) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,     -- a stopped company can't log in
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'ENGINEER',
    company_id UUID REFERENCES companies (id) ON DELETE CASCADE,   -- NULL only for the platform admin
    is_active BOOLEAN NOT NULL DEFAULT TRUE,                       -- a stopped account can't log in
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_company_check CHECK ((role = 'ADMIN') = (company_id IS NULL))
);

CREATE INDEX idx_users_company ON users (company_id);

-- The first account is the platform admin. Create it with:
--   npm run create-admin -- admin@buildtrack.com
SELECT * FROM projects;
INSERT INTO projects (
    name,
    location,
    client,
    start_date,
    end_date,
    contingency,
    owner_id,
    created_by
)
VALUES (
    'BuildTrack Project',
    'Istanbul, Turkey',
    'ABC Construction',
    '2026-11-01',
    '2027-11-01',
    10,
    NULL,
    'b5c3ab32-01d4-4321-a58d-fa288e153706'
);

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    location VARCHAR(200) NOT NULL,
    client VARCHAR(150) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    contingency NUMERIC(5, 2) NOT NULL DEFAULT 10
        CHECK (contingency >= 0 AND contingency <= 50),
    company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
    owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT end_after_start CHECK (end_date > start_date)
);

-- A project is a site with one or more buildings.
-- Floor levels of a building: -2 = B2, -1 = B1 (basements), 0 = Ground, 1, 2, ...
CREATE TABLE buildings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    floors SMALLINT NOT NULL CHECK (floors BETWEEN 1 AND 200),       -- above ground, ground included
    basements SMALLINT NOT NULL DEFAULT 0 CHECK (basements BETWEEN 0 AND 10),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_buildings_project ON buildings (project_id);

SELECT * FROM projects;


SELECT id, name, email, role, password_hash FROM users;

SELECT stage_order, type, start_date, end_date
FROM stages WHERE project_id = 'PROJECT_ID' ORDER BY stage_order;

SELECT COUNT(*) FROM stage_floors f
JOIN stages s ON s.id = f.stage_id
WHERE s.project_id = '0040b2a3-f0c5-4446-bfdf-c22d20ff3d04';