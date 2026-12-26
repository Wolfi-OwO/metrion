#!/usr/bin/env node
// Fails when the files that record the version disagree with the root package.json, so a hand edit or a
// bad merge cannot bring back the drift set-version.mjs removes.  node organizational/scripts/check-version-sync.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGES, LOCK, LOCK_ENTRIES } from './version-targets.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const expected = JSON.parse(read('package.json')).version;
if (!/^\d+\.\d+\.\d+/.test(expected)) {
  console.error(`error: package.json says "${expected}", which is not semver.`);
  process.exit(1);
}

const actual = [];
for (const file of PACKAGES) actual.push([file, JSON.parse(read(file)).version]);
const lock = JSON.parse(read(LOCK));
actual.push([`${LOCK} (top level)`, lock.version]);
for (const key of LOCK_ENTRIES)
  actual.push([`${LOCK} (packages["${key}"])`, lock.packages[key]?.version]);

const drifted = actual.filter(([, v]) => v !== expected);
if (drifted.length) {
  console.error(`package.json says ${expected}, but:`);
  for (const [label, v] of drifted) console.error(`  ${label}: ${v ?? 'missing'}`);
  console.error('Run: node organizational/scripts/set-version.mjs ' + expected);
  process.exit(1);
}
console.log(`all ${actual.length} version records say ${expected}`);
