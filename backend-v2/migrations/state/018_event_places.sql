-- spec trend-meetings-places B2 (2026-12-04): meetings may also be set for a block or an area. Additive only:
-- existing rows (assembly / zone / booth / village) are not touched.
ALTER TABLE team_events ADD COLUMN IF NOT EXISTS block text CHECK (block IS NULL OR char_length(block) <= 80);
ALTER TABLE team_events ADD COLUMN IF NOT EXISTS area text CHECK (area IS NULL OR char_length(area) <= 120);
ALTER TABLE team_events DROP CONSTRAINT IF EXISTS team_events_place_level_check;
ALTER TABLE team_events ADD CONSTRAINT team_events_place_level_check CHECK (place_level IN ('assembly','zone','booth','village','block','area'));
ALTER TABLE team_events DROP CONSTRAINT IF EXISTS team_events_block_place;
ALTER TABLE team_events ADD CONSTRAINT team_events_block_place CHECK (place_level <> 'block' OR block IS NOT NULL);
ALTER TABLE team_events DROP CONSTRAINT IF EXISTS team_events_area_place;
ALTER TABLE team_events ADD CONSTRAINT team_events_area_place CHECK (place_level <> 'area' OR area IS NOT NULL);
-- A1 summary: counts per team include cancelled rows.
CREATE INDEX IF NOT EXISTS team_events_team_all ON team_events (party_ac_id, ends_at);
