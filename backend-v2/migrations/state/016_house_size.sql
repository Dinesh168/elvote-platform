-- spec house-size B1 (2026-12-03): houses by size per booth (10+, 5–9, 3–4, 1–2), with NA family groups for missing house numbers.
ALTER TABLE stats_booth
  ADD COLUMN IF NOT EXISTS houses_xl int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS houses_l int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS houses_m int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS houses_s int NOT NULL DEFAULT 0;
-- Existing data: every booth with counters is recomputed by the stats worker (new house grouping + the 4 counts).
INSERT INTO stats_dirty (party_id, booth_id) SELECT party_id, booth_id FROM stats_booth ON CONFLICT DO NOTHING;
