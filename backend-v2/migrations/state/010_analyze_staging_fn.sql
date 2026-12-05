-- The API role does not own import_staging, so its plain `ANALYZE import_staging` is skipped. This owner-run function
-- refreshes the row counts after a roll is staged, so the preview / merge joins are planned on real numbers
-- (a re-upload of a 144k-voter assembly otherwise ran for 10+ minutes; with fresh stats ~1 s). 2026-11-27.
CREATE OR REPLACE FUNCTION analyze_import_staging() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  ANALYZE import_staging;
$$;
