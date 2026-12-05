-- spec booth-issues-events-colours A7 (2026-12-03): each party's own colour, used in trend charts and maps.
-- Real colours from Wikipedia "Module:Political party" (checked 2026-12-03), matched on short name.
ALTER TABLE parties ADD COLUMN IF NOT EXISTS colour char(7) CHECK (colour IS NULL OR colour ~ '^#[0-9A-F]{6}$');
UPDATE parties p SET colour = v.colour
  FROM (VALUES ('BJP', '#FF9933'), ('INC', '#00BFFF'), ('AAP', '#0072B0'), ('SAD', '#0F204A'), ('SP', '#FF2222'), ('BSP', '#22409A')) AS v(short, colour)
 WHERE upper(trim(p.short_name)) = v.short AND p.colour IS NULL AND p.deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS parties_colour_unique ON parties (colour) WHERE deleted_at IS NULL AND colour IS NOT NULL;
