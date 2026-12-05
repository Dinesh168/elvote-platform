-- spec booth-address-first-voter F1 (2026-11-27): first time voter band is now 18–22 (was 18–20).
-- Queue every existing counter row for recompute so all teams' dashboards switch over after deploy.
INSERT INTO stats_dirty (party_id, booth_id) SELECT party_id, booth_id FROM stats_booth ON CONFLICT DO NOTHING;
