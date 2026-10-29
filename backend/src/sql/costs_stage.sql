CREATE TABLE stage_costs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    stage_id UUID NOT NULL REFERENCES stages (id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    note VARCHAR(300),
    cost_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

SELECT * FROM stage_costs;
CREATE INDEX idx_stage_costs_stage ON stage_costs (stage_id);