import { Pool } from 'pg';

// Matches the `db` service credentials in docker-compose.dev.yml exactly -
// the fallback for local dev only, so `npm run migrate` works against a
// freshly `docker compose up`'d container with no separate .env step.
// Production always sets a real DATABASE_URL.
const LOCAL_DEV_DATABASE_URL = 'postgres://metrion:metrion@localhost:5432/metrion';

/**
 * One pool for the process. `pg.Pool` already does connection reuse and
 * queueing - wrapping it in anything more is the "config for a value that
 * never changes" ladder rung. Everything else is a `pg` default until a real
 * workload proves a default wrong. (Two did: the idle timeout, and pool size with no queue limit.)
 *
 * The connection budget: the production database allows 25 connections, 3 of them reserved for superusers, and its
 * own housekeeping holds up to 4 more. That leaves 18 for this platform, so every service states its share:
 * viewer 5 per replica (2 replicas at most), ingest 4, evaluator 2, migration runner 1, together 17. With pg's
 * default of 10 each, a second viewer replica was refused under load and answered 500. Raising the replica limit or
 * any `max` means redoing this sum. `DB_POOL_MAX` and `DB_POOL_QUEUE_TIMEOUT_MS` override per container.
 */
export function createPool(
  connectionString = process.env['DATABASE_URL'] ?? LOCAL_DEV_DATABASE_URL,
  options: { max?: number; queueTimeoutMs?: number; statementTimeoutMs?: number } = {},
): Pool {
  // The server-side statement cap is opt-in per consumer, never a default:
  // this factory is shared by the migration runner, which runs long DDL and
  // backfills (index builds, compression, continuous aggregates WITH DATA)
  // on the metrics hypertable and must never be killed mid-statement, and by
  // the viewer/evaluator, whose aggregate queries have no decided cap. pg has
  // no default timeout, so leaving it unset keeps that behaviour.
  const { statementTimeoutMs } = options;
  // Opt-in too: the migration runner passes neither, so it keeps waiting as long as it needs.
  const max = Number(process.env['DB_POOL_MAX']) || options.max;
  const queueTimeoutMs = Number(process.env['DB_POOL_QUEUE_TIMEOUT_MS']) || options.queueTimeoutMs;
  const pool = new Pool({
    connectionString,
    ...(options.max ? { max } : {}),
    // A request that cannot get a connection queues this long and then fails, instead of queueing for ever.
    ...(options.queueTimeoutMs ? { connectionTimeoutMillis: queueTimeoutMs } : {}),
    // Measured on the VPS: a new connection costs 97 ms (TLS plus auth) while a query on a warm one takes 2-20 ms.
    // pg closes idle clients after 10 s, so anyone clicking after a short pause paid the 97 ms on every request.
    idleTimeoutMillis: 600_000,
    keepAlive: true,
    // Idle connections must not keep a finished process alive for the whole idle time (the test runs hung until
    // CI's 10 minute limit); a server stays up through its HTTP listener anyway.
    allowExitOnIdle: true,
    ...(statementTimeoutMs && statementTimeoutMs > 0
      ? { statement_timeout: statementTimeoutMs }
      : {}),
  });
  // An idle connection the server drops (restart, failover) is emitted here; unhandled it kills the process.
  pool.on('error', (error) => console.error(`Idle database connection lost: ${error.message}`));
  return pool;
}
