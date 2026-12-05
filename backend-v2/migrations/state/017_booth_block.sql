-- spec block-ac50-meta K1 (2026-12-03): Block (a group of booths like area) and regional names for area and block.
ALTER TABLE booths
  ADD COLUMN IF NOT EXISTS block text,
  ADD COLUMN IF NOT EXISTS block_local text,
  ADD COLUMN IF NOT EXISTS area_local text;
CREATE INDEX IF NOT EXISTS booths_block ON booths (ac_no, block) WHERE block IS NOT NULL;
