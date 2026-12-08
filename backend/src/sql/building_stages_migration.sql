-- Stages per building: run once on an existing database (after buildings_migration.sql).
-- Each building has its own stages (own dates, own order, own custom stages).
-- Site stages (roads, fences, ...) belong to the whole site: building_id is NULL.

BEGIN;

ALTER TABLE stages ADD COLUMN IF NOT EXISTS building_id UUID REFERENCES buildings (id) ON DELETE CASCADE;
ALTER TABLE stages DROP CONSTRAINT IF EXISTS unique_stage_per_type;
ALTER TABLE stages DROP CONSTRAINT IF EXISTS unique_stage_order;

-- Until now all buildings shared the same stages.
-- The first building keeps each stage; every other building gets its own copy,
-- and its ticked floors move to that copy.
DO $$
DECLARE
    st RECORD;
    b RECORD;
    is_first BOOLEAN;
    copy_id UUID;
BEGIN
    FOR st IN SELECT * FROM stages WHERE NOT is_site AND building_id IS NULL LOOP
        is_first := TRUE;
        FOR b IN SELECT id FROM buildings WHERE project_id = st.project_id ORDER BY created_at, name LOOP
            IF is_first THEN
                UPDATE stages SET building_id = b.id WHERE id = st.id;
                is_first := FALSE;
            ELSE
                INSERT INTO stages (project_id, building_id, type, name_en, name_ar, is_main, is_site, stage_order, start_date, end_date)
                VALUES (st.project_id, b.id, st.type, st.name_en, st.name_ar, st.is_main, FALSE, st.stage_order, st.start_date, st.end_date)
                RETURNING id INTO copy_id;
                UPDATE stage_floors SET stage_id = copy_id WHERE stage_id = st.id AND building_id = b.id;
            END IF;
        END LOOP;
    END LOOP;
END $$;

-- Projects without buildings: their stages had no floors. Stages now come with each building.
DELETE FROM stages WHERE NOT is_site AND building_id IS NULL;

-- Number the site stages of each project 1, 2, 3, ...
UPDATE stages s
SET stage_order = n.new_order
FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY project_id ORDER BY stage_order) AS new_order
    FROM stages WHERE is_site
) n
WHERE s.id = n.id;

-- A site stage has no building, every other stage has one.
ALTER TABLE stages ADD CONSTRAINT stage_place_check CHECK (is_site = (building_id IS NULL));
-- Each default stage once per building.
ALTER TABLE stages ADD CONSTRAINT unique_stage_per_type UNIQUE (building_id, type);
-- Order numbers are counted per building (and separately for the site stages).
ALTER TABLE stages ADD CONSTRAINT unique_stage_order
    UNIQUE NULLS NOT DISTINCT (project_id, building_id, stage_order) DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX IF NOT EXISTS idx_stages_building ON stages (building_id);

COMMIT;
