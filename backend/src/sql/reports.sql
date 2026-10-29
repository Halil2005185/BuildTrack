CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    stage_id UUID REFERENCES stages (id) ON DELETE SET NULL,
    author_id UUID REFERENCES users (id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    report_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE INDEX idx_reports_project_date ON reports (project_id, report_date DESC);



SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;