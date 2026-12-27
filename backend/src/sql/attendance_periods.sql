-- Someone can leave and come back on the same day: a day can have more than one row.
-- Safe to run on an existing database, also more than once.

ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_project_id_user_id_day_key;

-- Only one of them can be open, so two scans at the same moment don't start two periods.
CREATE UNIQUE INDEX IF NOT EXISTS unique_open_period ON attendance (project_id, user_id, day) WHERE check_out IS NULL;
