-- Owners can rename and delete a group. Delete is a soft delete: the keys stop working and the group leaves every list,
-- but no stored row is erased (a DELETE on compressed `metrics` chunks fails, see 0025; raw metrics age out after 90
-- days, `uptime_samples` is kept). The viewer's role had SELECT and INSERT on `projects` only.
ALTER TABLE projects ADD COLUMN deleted_at timestamptz;

GRANT UPDATE (name, hidden, deleted_at, alerts_enabled, public_status_enabled) ON projects TO metrion_app;
