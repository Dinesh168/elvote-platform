-- spec profile-photo B1 (2026-12-06): a person's own profile photo (public file at /files/<random>). Additive, nullable.
ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_url text;
