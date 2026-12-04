-- spec booth-issues-events-colours B2 (2026-12-03): team calendar (meetings, outreach, rallies). Scoped by team
-- (party_ac_id) AND party RLS. Reminder sent once by the API timer (remind_at / reminded_at).
CREATE TABLE IF NOT EXISTS team_events (
  id uuid PRIMARY KEY DEFAULT uuid_v7(),
  party_id uuid NOT NULL,
  party_ac_id uuid NOT NULL,
  ac_no smallint NOT NULL,
  kind text NOT NULL CHECK (kind IN ('personal','outreach','rally','door_to_door','other')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  place_level text NOT NULL CHECK (place_level IN ('assembly','zone','booth','village')),
  zone_id uuid REFERENCES zones(id) ON DELETE SET NULL,
  part_no smallint,
  village text CHECK (village IS NULL OR char_length(village) <= 120),
  contact_name text NOT NULL CHECK (char_length(contact_name) BETWEEN 2 AND 80),
  contact_phone text NOT NULL CHECK (contact_phone ~ '^[6-9][0-9]{9}$'),
  remind_min smallint NOT NULL DEFAULT 60 CHECK (remind_min IN (0, 15, 60, 1440)),
  remind_at timestamptz,
  reminded_at timestamptz,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_by uuid NOT NULL,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CHECK (ends_at > starts_at AND ends_at <= starts_at + interval '24 hours'),
  CHECK (place_level <> 'booth' OR part_no IS NOT NULL),
  CHECK (place_level <> 'village' OR village IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS team_events_team_time ON team_events (party_ac_id, starts_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS team_events_due ON team_events (remind_at) WHERE reminded_at IS NULL AND deleted_at IS NULL;

ALTER TABLE team_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS party_only ON team_events;
CREATE POLICY party_only ON team_events USING (party_visible(party_id)) WITH CHECK (party_visible(party_id));
