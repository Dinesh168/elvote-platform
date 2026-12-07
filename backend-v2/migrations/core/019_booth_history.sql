-- spec admin-booths AB1 / AB11: when each volunteer held each booth (from / to). Used to accept offline work made
-- before a booth was removed (14-day grace) and to answer "who had booth 33 last Tuesday". Additive only.
CREATE TABLE IF NOT EXISTS membership_booth_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  membership_id uuid NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
  part_no smallint NOT NULL,
  from_at timestamptz NOT NULL DEFAULT now(),
  to_at timestamptz,
  added_by uuid,
  removed_by uuid,
  CHECK (to_at IS NULL OR to_at >= from_at)
);
CREATE INDEX IF NOT EXISTS membership_booth_history_m ON membership_booth_history (membership_id, part_no);
CREATE UNIQUE INDEX IF NOT EXISTS membership_booth_history_open ON membership_booth_history (membership_id, part_no) WHERE to_at IS NULL;

-- Every booth an approved person holds today gets an open row (from = when the membership was decided or made).
INSERT INTO membership_booth_history (membership_id, part_no, from_at, added_by)
SELECT mb.membership_id, mb.part_no, COALESCE(m.decided_at, m.created_at), mb.approved_by
  FROM membership_booths mb JOIN memberships m ON m.id = mb.membership_id
 WHERE m.status = 'approved' AND NOT mb.requested
   AND NOT EXISTS (SELECT 1 FROM membership_booth_history h WHERE h.membership_id = mb.membership_id AND h.part_no = mb.part_no AND h.to_at IS NULL);
