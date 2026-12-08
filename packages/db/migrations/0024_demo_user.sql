-- The public demo: one user flagged is_demo owns one project filled with
-- synthetic metrics, and "Try the demo" on the landing page signs a visitor in
-- as that user. The partial unique index is the guarantee there is never a
-- second demo user; a flag on users (not a magic email) keeps the read-only
-- guard from depending on a string someone could register through OAuth.
ALTER TABLE users ADD COLUMN is_demo boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX users_one_demo_idx ON users (is_demo) WHERE is_demo;
