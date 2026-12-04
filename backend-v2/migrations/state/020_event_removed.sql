-- spec phones-meetings-search A3 (2026-12-04): an admin may delete a meeting. Additive only: the row is kept (audit/undo),
-- removed_at hides it from the calendar, lists, counts and the map. Cancel (deleted_at) is unchanged.
ALTER TABLE team_events ADD COLUMN IF NOT EXISTS removed_at timestamptz;
ALTER TABLE team_events ADD COLUMN IF NOT EXISTS removed_by uuid;
