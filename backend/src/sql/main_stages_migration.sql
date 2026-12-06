-- Main stages: run once on an existing database (after custom_stages_migration.sql).
-- Main stages (the structure) must be finished in order, floor by floor:
--   floor N: Carpentry -> Steel -> Concrete, and floor N+1 only starts once floor N's structure is finished.
-- Every other stage can be ticked in any order, but only on floors whose structure is finished.

BEGIN;

ALTER TABLE stages ADD COLUMN IF NOT EXISTS is_main BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE stages SET is_main = TRUE WHERE type IN ('CARPENTRY', 'STEEL', 'CONCRETE');

COMMIT;
