-- Realistic designs (GLB files) shown on the 3D page as "Finished building". One per building, optional.
-- Safe to run on an existing database (it only adds a table).

CREATE TABLE IF NOT EXISTS building_designs (
    building_id UUID PRIMARY KEY REFERENCES buildings (id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    data BYTEA NOT NULL,
    size INTEGER NOT NULL,               -- bytes
    uploaded_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
