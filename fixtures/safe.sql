-- Safe-ish additive change
ALTER TABLE users ADD COLUMN IF NOT EXISTS nickname text;

CREATE INDEX CONCURRENTLY IF NOT EXISTS users_email_idx ON users (email);
