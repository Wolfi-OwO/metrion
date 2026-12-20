// The one list of files that record the version, shared by set-version and check-version-sync.
export const PACKAGES = [
  'package.json',
  'applications/agent/package.json',
  'applications/evaluator/package.json',
  'applications/ingest/package.json',
  'applications/viewer/package.json',
  'applications/viewer/client/package.json',
  'packages/db/package.json',
  'packages/shared/package.json',
];
export const LOCK = 'package-lock.json';
// Workspace entries inside the lockfile ('' is the root package).
export const LOCK_ENTRIES = [
  '',
  'applications/agent',
  'applications/evaluator',
  'applications/ingest',
  'applications/viewer',
  'applications/viewer/client',
  'packages/db',
  'packages/shared',
];
