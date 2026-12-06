-- Companies, step 1 of 2: run once on an existing database (after employees_migration.sql).
-- A new role must be saved on its own before step 2 can use it.

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'COMPANY_ADMIN';
