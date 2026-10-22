CREATE TABLE cost_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    quantity NUMERIC(12, 3) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
    unit VARCHAR(200) NOT NULL DEFAULT  'pcs',
    unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
    total NUMERIC(14, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO cost_items (project_id, name, quantity, unit, unit_price)
VALUES ('eabca21f-2735-499d-8ada-0782b7f702ab', 'Cement 50kg bag', 100, 'bag', 7.5);

SELECT name, quantity, unit_price, total FROM cost_items;