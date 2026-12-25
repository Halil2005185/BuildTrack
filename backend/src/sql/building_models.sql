-- 3D models: one per building, made from the IFC file the engineer uploads.
-- Safe to run on an existing database (it only adds a table).
--
-- `data` is the small converted model shown on the 3D page (gzip), not the original IFC file.

CREATE TABLE IF NOT EXISTS building_models (
    building_id UUID PRIMARY KEY REFERENCES buildings (id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    data BYTEA NOT NULL,
    summary JSONB NOT NULL,              -- floors, basements and elements found in the file
    uploaded_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
