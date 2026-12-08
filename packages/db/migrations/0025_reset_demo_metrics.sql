-- The demo's first numbers were too regular and read as fake. Instead of
-- deleting them, the old demo project is renamed and hidden, and the viewer
-- creates a fresh `demo` project with the new shape on its next start.
-- A DELETE on `metrics` was tried first and failed in production: the old
-- rows sit in compressed chunks, and TimescaleDB refuses to decompress more
-- than 100000 tuples in one statement. This touches only the small `projects`
-- table, and only the demo user's project, never a real project called "demo".
-- The old rows age out with the normal retention policy. A no-op where there is no demo.
UPDATE projects p
   SET slug = 'demo-v1', hidden = true
  FROM users u
 WHERE u.id = p.owner_user_id AND u.is_demo AND p.slug = 'demo';
