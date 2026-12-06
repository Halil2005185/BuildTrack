-- Employees: run once on an existing database.
-- An engineer can add employee accounts (site workers). An employee sees all the projects of
-- the engineer who added them (manager_id), and can tick floors, add costs and write reports.

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'EMPLOYEE';

-- The engineer who added this employee. NULL for everyone else.
-- If the engineer's account is deleted, their employee accounts are deleted too.
ALTER TABLE users ADD COLUMN IF NOT EXISTS manager_id UUID REFERENCES users (id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_users_manager ON users (manager_id);
