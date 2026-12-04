-- spec disable-volunteer D1/D2 (2026-11-29): who paused a membership. An admin cannot undo a super-admin pause.
ALTER TABLE memberships ADD COLUMN IF NOT EXISTS paused_by text CHECK (paused_by IN ('admin','super_admin'));
UPDATE memberships SET paused_by = 'super_admin' WHERE paused AND paused_by IS NULL;
