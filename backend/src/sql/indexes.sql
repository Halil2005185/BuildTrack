-- Indexes for many accounts. Safe to run more than once.
-- Without them, deleting a user and the pages of one worker read the whole table.
CREATE INDEX IF NOT EXISTS idx_attendance_user ON attendance(user_id, day);
CREATE INDEX IF NOT EXISTS idx_projects_company ON projects(company_id);
CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);
CREATE INDEX IF NOT EXISTS idx_cost_items_project ON cost_items(project_id);
CREATE INDEX IF NOT EXISTS idx_reports_author ON reports(author_id);
CREATE INDEX IF NOT EXISTS idx_reports_stage ON reports(stage_id);
CREATE INDEX IF NOT EXISTS idx_stage_costs_created_by ON stage_costs(created_by);
CREATE INDEX IF NOT EXISTS idx_stage_floors_done_by ON stage_floors(done_by);
CREATE INDEX IF NOT EXISTS idx_stage_floors_building ON stage_floors(building_id);
