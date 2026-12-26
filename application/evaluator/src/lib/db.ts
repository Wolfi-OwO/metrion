import { createPool } from '@metrion/db/dist/pool.js';
import type { Pool } from 'pg';

/**
 * One pool for the process, same lazy-singleton wrapper
 * `applications/ingest/src/lib/db.ts` uses - `@metrion/db` exports
 * `createPool()`, not an instance, so every consumer gets exactly one.
 */
let pool: Pool | null = null;

export function getPool(): Pool {
  // Share of the connection budget, see `packages/db/src/pool.ts`. A cycle is in no hurry, so it queues longer
  // than a web request would.
  pool ??= createPool(undefined, { max: 2, queueTimeoutMs: 30_000 });
  return pool;
}
