-- spec task-visits V1–V4: every task is tracked on its own. A volunteer records a visit for one task (Met ✓, or a group /
-- phone change made inside that task); the first visit of a voter for a task counts. Additive only.
CREATE TABLE IF NOT EXISTS drive_visits (
  drive_id uuid NOT NULL REFERENCES drives(id) ON DELETE CASCADE,
  party_id uuid NOT NULL,
  ac_no smallint NOT NULL,
  voter_id bigint NOT NULL,
  part_no smallint NOT NULL,
  user_id uuid NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (drive_id, voter_id)
);
CREATE INDEX IF NOT EXISTS drive_visits_user ON drive_visits (drive_id, user_id);
ALTER TABLE drive_visits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS party_only ON drive_visits;
CREATE POLICY party_only ON drive_visits USING (party_visible(party_id)) WITH CHECK (party_visible(party_id));

-- Tasks made before this change keep their old rule (any contact during the task dates), so their numbers do not drop:
-- the column is added with 'contacts' for existing rows, then new tasks default to 'visits'. Safe to run again.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'drives' AND column_name = 'progress_mode') THEN
    ALTER TABLE drives ADD COLUMN progress_mode text NOT NULL DEFAULT 'contacts' CHECK (progress_mode IN ('visits','contacts'));
    ALTER TABLE drives ALTER COLUMN progress_mode SET DEFAULT 'visits';
  END IF;
END $$;
