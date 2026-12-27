-- Time zone and archive of projects, rules of the payroll, closed months, currency and weight of stages.
-- Safe to run on an existing database, also more than once.

-- The clock of the site: when a day starts, who is late and what "08:00" means. A name, because of summer time.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS time_zone VARCHAR(64) NOT NULL DEFAULT 'Europe/Istanbul';

-- A project is archived, not deleted: its attendance is still needed for the payroll. NULL = in use.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- The same for people. The email is removed, so it can be used again.
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- For who is paid per day: below `no_pay_below` minutes a day is not paid, below `half_day_below` it is half a day.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS half_day_below SMALLINT NOT NULL DEFAULT 240;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS no_pay_below SMALLINT NOT NULL DEFAULT 60;

-- The currency of all amounts of the company. Changing it doesn't convert them.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS currency CHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$');

-- How much a stage counts in the progress. A stage with 20 counts twice as much as one with 10.
-- Only the first time, the standard stages get their usual share of the cost of a building.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'stages' AND column_name = 'weight') THEN
        ALTER TABLE stages ADD COLUMN weight NUMERIC(5, 2) NOT NULL DEFAULT 5 CHECK (weight >= 0 AND weight <= 100);
        UPDATE stages SET weight = CASE type
            WHEN 'CARPENTRY' THEN 12
            WHEN 'STEEL' THEN 14
            WHEN 'CONCRETE' THEN 18
            WHEN 'WALLS' THEN 8
            WHEN 'FRAMES' THEN 8
            WHEN 'ELECTRICAL' THEN 9
            WHEN 'WATER' THEN 8
            WHEN 'PLASTER' THEN 6
            WHEN 'FLOORING' THEN 7
            WHEN 'CEILINGS' THEN 3
            WHEN 'FACADES' THEN 7
            ELSE 5 END;
    END IF;
END $$;

-- A closed month keeps its numbers, whatever changes later.
CREATE TABLE IF NOT EXISTS payroll_closings (
    company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
    month DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
    payroll JSONB NOT NULL,          -- the lines of all people, and the rules of that time
    closed_by_name VARCHAR(100) NOT NULL,
    closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (company_id, month)
);
