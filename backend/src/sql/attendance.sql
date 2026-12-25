-- Daily attendance of the site workers with a QR code.
-- Safe to run on an existing database (it only adds two tables).

-- The QR code of a project for one day. A new code replaces the old one.
CREATE TABLE IF NOT EXISTS attendance_codes (
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    day DATE NOT NULL,
    code VARCHAR(40) NOT NULL UNIQUE,
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, day)
);

-- One row per worker, project and day.
CREATE TABLE IF NOT EXISTS attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    user_id UUID REFERENCES users (id) ON DELETE SET NULL,   -- the row is kept when the account is deleted
    worker_name VARCHAR(100) NOT NULL,
    day DATE NOT NULL,
    check_in TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    check_out TIMESTAMPTZ,                                   -- NULL = still at work, or forgot to check out
    UNIQUE (project_id, user_id, day),
    CHECK (check_out >= check_in)
);

CREATE INDEX IF NOT EXISTS idx_attendance_project_day ON attendance (project_id, day);
