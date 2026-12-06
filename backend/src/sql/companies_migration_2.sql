-- Companies, step 2 of 2: run once, after companies_migration_1.sql.
--
-- Every project and every account (except the platform admin) now belongs to a company.
--   ADMIN          = platform admin: manages companies, company_id is NULL
--   COMPANY_ADMIN  = manages their company's accounts, and all its projects
--   ENGINEER       = manages all projects of their company
--   EMPLOYEE       = records work (floors, costs, reports) on their company's projects
--   OWNER          = client: views the projects they own
--
-- Existing data: each existing engineer gets their own company and becomes its admin,
-- so nobody suddenly sees someone else's projects.

BEGIN;

CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    name VARCHAR(150) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,     -- a stopped company can't log in
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES companies (id) ON DELETE CASCADE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;   -- a stopped account can't log in
ALTER TABLE projects ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES companies (id) ON DELETE CASCADE;

-- 1. One company per existing engineer; the engineer becomes its admin.
ALTER TABLE companies ADD COLUMN first_admin UUID;
INSERT INTO companies (name, first_admin)
SELECT name || ' company', id FROM users WHERE role = 'ENGINEER' AND manager_id IS NULL;
UPDATE users u SET company_id = c.id, role = 'COMPANY_ADMIN'
FROM companies c WHERE c.first_admin = u.id;
ALTER TABLE companies DROP COLUMN first_admin;

-- 2. Employees join their engineer's company.
UPDATE users e SET company_id = m.company_id FROM users m WHERE e.manager_id = m.id;

-- 3. Projects belong to their creator's company.
UPDATE projects p SET company_id = u.company_id FROM users u WHERE u.id = p.created_by;

-- 4. Owners join the company of a project they own.
UPDATE users o SET company_id = p.company_id
FROM projects p WHERE p.owner_id = o.id AND o.company_id IS NULL;

-- 5. Anyone left over (not the platform admin) goes into one "Other accounts" company.
INSERT INTO companies (name)
SELECT 'Other accounts' WHERE EXISTS (SELECT 1 FROM users WHERE company_id IS NULL AND role <> 'ADMIN');
UPDATE users SET company_id = (SELECT id FROM companies WHERE name = 'Other accounts' LIMIT 1)
WHERE company_id IS NULL AND role <> 'ADMIN';

-- Rules from now on.
ALTER TABLE projects ALTER COLUMN company_id SET NOT NULL;
ALTER TABLE users ADD CONSTRAINT users_company_check CHECK ((role = 'ADMIN') = (company_id IS NULL));

-- Deleting an account no longer blocks on its projects: the project stays with the company.
ALTER TABLE projects ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_created_by_fkey;
ALTER TABLE projects ADD CONSTRAINT projects_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL;

-- Employees now belong to the company, not to one engineer.
DROP INDEX IF EXISTS idx_users_manager;
ALTER TABLE users DROP COLUMN IF EXISTS manager_id;

CREATE INDEX IF NOT EXISTS idx_users_company ON users (company_id);
CREATE INDEX IF NOT EXISTS idx_projects_company ON projects (company_id);

COMMIT;
