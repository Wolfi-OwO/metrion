#!/usr/bin/env node
// Writes one version into every file that records it:  node scripts/set-version.mjs 0.8.0
//
// The release workflow runs this on the tag you publish, so the version in the repo comes from
// the release and is never typed by hand. Before this existed the workspace packages said
// 0.6.5 and 0.8.5 while the tag said v0.7.13, and nothing noticed because the image takes its
// version from the tag. scripts/check-version-sync.mjs reads the same target list.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGES, LOCK, LOCK_ENTRIES } from './version-targets.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const abs = (p) => join(root, p);
const readJson = (p) => JSON.parse(readFileSync(abs(p), 'utf8'));
// npm writes two-space JSON with a trailing newline; keep that so the diff only shows versions.
const writeJson = (p, data) => writeFileSync(abs(p), `${JSON.stringify(data, null, 2)}\n`);

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error('usage: node scripts/set-version.mjs <x.y.z>');
  process.exit(1);
}

const changed = [];
if (readFileSync(abs('version.txt'), 'utf8').trim() !== version) {
  writeFileSync(abs('version.txt'), `${version}\n`);
  changed.push('version.txt');
}
for (const file of PACKAGES) {
  const pkg = readJson(file);
  if (pkg.version !== version) {
    pkg.version = version;
    writeJson(file, pkg);
    changed.push(file);
  }
}
const lock = readJson(LOCK);
let lockTouched = false;
if (lock.version !== version) {
  lock.version = version;
  lockTouched = true;
}
for (const key of LOCK_ENTRIES) {
  if (lock.packages[key] && lock.packages[key].version !== version) {
    lock.packages[key].version = version;
    lockTouched = true;
  }
}
if (lockTouched) {
  writeJson(LOCK, lock);
  changed.push(LOCK);
}

console.log(
  changed.length
    ? `set ${version} in:\n  ${changed.join('\n  ')}`
    : `everything already says ${version}`,
);
