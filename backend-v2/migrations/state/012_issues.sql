-- spec issues B1 (2026-11-29): booth issues reported by volunteers / admins. Scoped by team (party_ac_id) AND party RLS:
-- one party can have several assemblies in a state, so RLS alone does not separate teams.
CREATE TABLE IF NOT EXISTS issues (
  id uuid PRIMARY KEY DEFAULT uuid_v7(),
  party_id uuid NOT NULL,
  party_ac_id uuid NOT NULL,
  ac_no smallint NOT NULL,
  part_no smallint NOT NULL,
  category text NOT NULL CHECK (category IN ('road','water','electricity','sanitation','health','welfare','other')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  details text CHECK (details IS NULL OR char_length(details) <= 1000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
  created_by uuid NOT NULL,
  created_role text NOT NULL CHECK (created_role IN ('volunteer','admin','super_admin')),
  client_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  resolved_at timestamptz,
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS issues_team ON issues (party_ac_id, created_at DESC, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS issues_team_booth ON issues (party_ac_id, part_no, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS issues_creator_day ON issues (created_by, created_at);

ALTER TABLE issues ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS party_only ON issues;
CREATE POLICY party_only ON issues USING (party_visible(party_id)) WITH CHECK (party_visible(party_id));
