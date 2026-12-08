-- The demo's first numbers were too regular and read as fake. The viewer
-- refills three days of the new shape when it starts. Runs as the migration
-- owner: the app role can only SELECT and INSERT on metrics, and has no
-- business deleting. Only the demo user's project is touched, never a real
-- project that happens to be called "demo"; a no-op where there is no demo.
DELETE FROM metrics
 WHERE project_id IN (
   SELECT p.id FROM projects p JOIN users u ON u.id = p.owner_user_id
    WHERE p.slug = 'demo' AND u.is_demo
 );
