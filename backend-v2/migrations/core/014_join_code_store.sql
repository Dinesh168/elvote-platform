-- spec booth-issues-events-colours A4/B1 (2026-12-03): keep the team code (encrypted, AES-256-GCM) so every admin of the
-- team sees the same code on every device. code_hash stays the lookup key for joining.
ALTER TABLE join_codes ADD COLUMN IF NOT EXISTS code_enc text;
