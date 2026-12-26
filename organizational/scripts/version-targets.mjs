// The one list of files that record the version, shared by set-version and check-version-sync.
export const PACKAGES = [
  'package.json',
  'application/agent/package.json',
  'application/evaluator/package.json',
  'application/ingest/package.json',
  'application/viewer/package.json',
  'application/viewer/client/package.json',
  'packages/db/package.json',
  'packages/shared/package.json',
];
export const LOCK = 'package-lock.json';
// Workspace entries inside the lockfile ('' is the root package).
export const LOCK_ENTRIES = [
  '',
  'application/agent',
  'application/evaluator',
  'application/ingest',
  'application/viewer',
  'application/viewer/client',
  'packages/db',
  'packages/shared',
];
