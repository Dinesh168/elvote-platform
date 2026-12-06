-- Owner 2026-12-06: no separate personal profile photo (one leader photo per team instead). users.photo_url (017) was
-- never used (0 values) and is dropped.
ALTER TABLE users DROP COLUMN IF EXISTS photo_url;
