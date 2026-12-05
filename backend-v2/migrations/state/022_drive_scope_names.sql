-- spec drive-places D2: remember what a task was set for (Zones / Blocks / Areas / Booths / Whole assembly + the picked names).
-- Additive only: existing rows keep their scope; scope_kind stays NULL and scope_names empty for them.
ALTER TABLE drives ADD COLUMN IF NOT EXISTS scope_kind text CHECK (scope_kind IS NULL OR scope_kind IN ('all','zones','blocks','areas','booths'));
ALTER TABLE drives ADD COLUMN IF NOT EXISTS scope_names text[] NOT NULL DEFAULT '{}';
