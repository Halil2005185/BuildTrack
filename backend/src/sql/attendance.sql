-- Daily attendance of the site workers with a QR code.
-- Safe to run on an existing database, also more than once (it only adds two tables and some columns).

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

-- Work hours of the project: whoever checks in after work_start is late. NULL = not set.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS work_start TIME;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS work_end TIME;

-- The work hours of that day are kept with the row, so changing them later doesn't change old days.
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS work_start TIME;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS work_end TIME;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS by_hand BOOLEAN NOT NULL DEFAULT FALSE;   -- written by the engineer, not scanned
