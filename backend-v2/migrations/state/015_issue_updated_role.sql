-- spec booth-issues-events-colours A3 (2026-12-03): volunteers may change status in their booths; show who changed it.
ALTER TABLE issues ADD COLUMN IF NOT EXISTS updated_role text CHECK (updated_role IS NULL OR updated_role IN ('volunteer','admin','super_admin'));
UPDATE issues SET updated_role = created_role WHERE updated_role IS NULL AND updated_by = created_by;
