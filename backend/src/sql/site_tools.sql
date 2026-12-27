-- Employees of a project, pay rates, photos on reports and PDF plans.
-- Safe to run on an existing database, also more than once (it only adds tables).

-- Which employees work on which project. An employee only sees the projects they are on.
DO $$
BEGIN
    IF to_regclass('project_employees') IS NULL THEN
        CREATE TABLE project_employees (
            project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
            user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            PRIMARY KEY (project_id, user_id)
        );
        CREATE INDEX idx_project_employees_user ON project_employees (user_id);

        -- Only the first time: whoever already worked on a project stays on it.
        INSERT INTO project_employees (project_id, user_id)
        SELECT DISTINCT a.project_id, a.user_id FROM attendance a JOIN users u ON u.id = a.user_id WHERE u.role = 'EMPLOYEE';
    END IF;
END $$;

-- What a worker earns, per hour or per day. It counts from `month` on, until the next row:
-- a raise in January doesn't change the payroll of December.
CREATE TABLE IF NOT EXISTS pay_rates (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    month DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
    pay_type VARCHAR(4) NOT NULL CHECK (pay_type IN ('HOUR', 'DAY')),
    rate NUMERIC(12, 2) NOT NULL CHECK (rate >= 0),
    PRIMARY KEY (user_id, month)
);

-- Photos of a site report (JPEG, already made smaller by the browser).
CREATE TABLE IF NOT EXISTS report_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    report_id UUID NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_report_photos_report ON report_photos (report_id, created_at);

-- PDF plans of a project.
CREATE TABLE IF NOT EXISTS project_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    data BYTEA NOT NULL,
    size INTEGER NOT NULL,
    uploaded_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_project_plans_project ON project_plans (project_id, name);
