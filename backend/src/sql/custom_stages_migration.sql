-- Custom stages: run once on an existing database (created from stages.sql before this change).
-- Stages keep their own name, so a project can have stages beyond the 11 defaults.
-- `type` stays only to mark the 11 default stages; custom stages have type = NULL.

BEGIN;

ALTER TABLE stages ADD COLUMN IF NOT EXISTS name_en VARCHAR(100);
ALTER TABLE stages ADD COLUMN IF NOT EXISTS name_ar VARCHAR(100) NOT NULL DEFAULT '';

UPDATE stages SET
    name_en = CASE type
        WHEN 'CARPENTRY'  THEN 'Carpentry (formwork)'
        WHEN 'STEEL'      THEN 'Steel fixing (rebar)'
        WHEN 'CONCRETE'   THEN 'Concrete'
        WHEN 'WALLS'      THEN 'Walls (blockwork)'
        WHEN 'FRAMES'     THEN 'Frames (doors & windows)'
        WHEN 'ELECTRICAL' THEN 'Electrical'
        WHEN 'WATER'      THEN 'Water & plumbing'
        WHEN 'PLASTER'    THEN 'Gypsum or plaster'
        WHEN 'FLOORING'   THEN 'Flooring'
        WHEN 'CEILINGS'   THEN 'Ceilings'
        WHEN 'FACADES'    THEN 'Facades'
    END,
    name_ar = CASE type
        WHEN 'CARPENTRY'  THEN 'النجارين'
        WHEN 'STEEL'      THEN 'الحدادين'
        WHEN 'CONCRETE'   THEN 'الباطون'
        WHEN 'WALLS'      THEN 'الجدران'
        WHEN 'FRAMES'     THEN 'البرواز'
        WHEN 'ELECTRICAL' THEN 'الكهرباء'
        WHEN 'WATER'      THEN 'الماء'
        WHEN 'PLASTER'    THEN 'جبس أو زريقة'
        WHEN 'FLOORING'   THEN 'الأرضيات'
        WHEN 'CEILINGS'   THEN 'الأسقف'
        WHEN 'FACADES'    THEN 'الواجهات'
    END
WHERE name_en IS NULL;

ALTER TABLE stages ALTER COLUMN name_en SET NOT NULL;
ALTER TABLE stages ALTER COLUMN type DROP NOT NULL;

-- No more 1..11 limit.
ALTER TABLE stages DROP CONSTRAINT IF EXISTS stages_stage_order_check;
ALTER TABLE stages ADD CONSTRAINT stages_stage_order_check CHECK (stage_order >= 1);

-- Checked at the end of each statement, so two stages can swap places in one UPDATE.
ALTER TABLE stages DROP CONSTRAINT IF EXISTS unique_stage_order;
ALTER TABLE stages ADD CONSTRAINT unique_stage_order
    UNIQUE (project_id, stage_order) DEFERRABLE INITIALLY IMMEDIATE;

COMMIT;
