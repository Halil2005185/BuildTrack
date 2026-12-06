-- Buildings: run once on an existing database.
-- A project is a site. A site has one or more buildings, and each building has its own floors.
-- Every stage is tracked floor by floor in every building.
-- Site stages (roads, fences, landscaping, ...) belong to the whole site and have one checkbox.
--
-- Floor levels:  -2 = B2, -1 = B1 (basements),  0 = Ground,  1 = floor 1, 2 = floor 2, ...

BEGIN;

CREATE TABLE IF NOT EXISTS buildings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    floors SMALLINT NOT NULL CHECK (floors BETWEEN 1 AND 200),       -- above ground, ground included
    basements SMALLINT NOT NULL DEFAULT 0 CHECK (basements BETWEEN 0 AND 10),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_buildings_project ON buildings (project_id);

-- A site stage has one checkbox for the whole site instead of floors.
ALTER TABLE stages ADD COLUMN IF NOT EXISTS is_site BOOLEAN NOT NULL DEFAULT FALSE;

-- Every existing project gets one building with its old number of floors.
INSERT INTO buildings (project_id, name, floors)
SELECT p.id, 'Main building', p.floors
FROM projects p
WHERE NOT EXISTS (SELECT 1 FROM buildings b WHERE b.project_id = p.id);

-- Floor rows now belong to a building (NULL = the one row of a site stage).
ALTER TABLE stage_floors ADD COLUMN IF NOT EXISTS building_id UUID REFERENCES buildings (id) ON DELETE CASCADE;

UPDATE stage_floors f
SET building_id = b.id
FROM stages s
JOIN buildings b ON b.project_id = s.project_id
WHERE f.stage_id = s.id AND f.building_id IS NULL;

-- Old floors were 1, 2, 3, ...  The first one is the ground floor (level 0).
ALTER TABLE stage_floors DROP CONSTRAINT IF EXISTS stage_floors_floor_number_check;
ALTER TABLE stage_floors DROP CONSTRAINT IF EXISTS unique_floor_per_stage;
UPDATE stage_floors SET floor_number = floor_number - 1;

ALTER TABLE stage_floors ADD CONSTRAINT unique_floor_per_stage
    UNIQUE NULLS NOT DISTINCT (stage_id, building_id, floor_number);

CREATE INDEX IF NOT EXISTS idx_stage_floors_building ON stage_floors (building_id);

-- The project's number of floors is now worked out from its buildings.
ALTER TABLE projects DROP COLUMN IF EXISTS floors;

COMMIT;
