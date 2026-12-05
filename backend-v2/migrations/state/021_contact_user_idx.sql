-- spec volunteer-summary: per-person counts (volunteer summary, Team list) bounded by party + AC + user.
CREATE INDEX IF NOT EXISTS contact_events_user ON contact_events (party_id, ac_no, user_id, at);
