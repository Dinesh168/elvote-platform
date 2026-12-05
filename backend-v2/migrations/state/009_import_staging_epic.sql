-- Roll re-upload preview / merge match staging rows to voters by EPIC (spec strength-by-share D3, 2026-11-27).
-- Without this index the "not in this roll" check on an assembly that already has 144k voters ran for 10+ minutes.
CREATE INDEX IF NOT EXISTS import_staging_epic ON import_staging (job_id, (data->>'epic'));
