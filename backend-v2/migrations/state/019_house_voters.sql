-- spec trend-meetings-places B4 (2026-12-04): voters living in each house-size band (for "% of voters").
ALTER TABLE stats_booth
  ADD COLUMN IF NOT EXISTS house_voters_xl int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS house_voters_l int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS house_voters_m int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS house_voters_s int NOT NULL DEFAULT 0;
-- Existing data: recomputed by the stats worker.
INSERT INTO stats_dirty (party_id, booth_id) SELECT party_id, booth_id FROM stats_booth ON CONFLICT DO NOTHING;
