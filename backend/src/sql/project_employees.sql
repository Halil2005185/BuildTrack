-- Which employees work on which project. An employee only sees the projects they are on.
-- Safe to run on an existing database, also more than once.

CREATE TABLE IF NOT EXISTS project_employees (
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_project_employees_user ON project_employees (user_id);
