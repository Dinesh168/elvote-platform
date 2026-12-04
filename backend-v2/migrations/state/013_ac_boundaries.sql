-- spec assembly-boundary B1 (2026-11-29): assembly outlines for the admin map. Public map data: no party column, no RLS.
CREATE TABLE IF NOT EXISTS ac_boundaries (
  ac_no smallint PRIMARY KEY CHECK (ac_no BETWEEN 1 AND 999),
  name text,
  geometry jsonb NOT NULL,
  points int NOT NULL DEFAULT 0,
  loaded_by uuid,
  loaded_at timestamptz NOT NULL DEFAULT now()
);
