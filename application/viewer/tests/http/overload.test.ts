import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { Pool, PoolClient } from 'pg';
import '../common.ts';

// A load test put more connections on the database than it has: a second replica was refused and answered 500.
const REAL = 'postgres://metrion:metrion@localhost:5432/metrion';
process.env['DATABASE_URL'] = `${REAL}?application_name=overload-test-${process.pid}`;
process.env['DB_POOL_MAX'] = '2';
process.env['DB_POOL_QUEUE_TIMEOUT_MS'] = '1000';
process.env['CORS_ALLOWED_ORIGINS'] = 'https://example.test';
process.env['PUBLIC_BASE_URL'] = 'https://viewer.example.test';
process.env['SESSION_SECRET'] = 'overload-test-session-secret';
for (const provider of ['GOOGLE', 'MICROSOFT', 'GITHUB']) {
  process.env[`OAUTH_${provider}_CLIENT_ID`] = 'overload-test-client';
  process.env[`OAUTH_${provider}_CLIENT_SECRET`] = 'overload-test-secret';
}

const { app } = await import('../../dist/main.js');
const { getPool } = await import('../../dist/lib/db.js');
const { cachedRead, clearReadCache } = await import('../../dist/lib/read-cache.js');
const { createPool } = await import('@metrion/db/dist/pool.js');
const { isDatabaseBusy } = await import('@metrion/db/dist/errors.js');
const { createSession, setSessionCookie } = await import('../../dist/auth/session.js');

let server: Server;
let baseUrl: string;
let cookie: string;
let userId: string;
const EMAIL = `overload-${process.pid}@example.test`;
let admin: Pool;

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  admin = createPool(REAL);
  // Its own account: the demo one belongs to demo.test.ts, which runs at the same time.
  const { rows } = await admin.query<{ id: string }>(
    'INSERT INTO users (email) VALUES ($1) RETURNING id',
    [EMAIL],
  );
  userId = rows[0]!.id;
  await admin.query('INSERT INTO projects (name, slug, owner_user_id) VALUES ($1, $1, $2)', [
    `overload-${userId}`,
    userId,
  ]);
  const session = await createSession(userId);
  setSessionCookie(
    {
      cookie: (name: string, value: string) => (cookie = `${name}=${encodeURIComponent(value)}`),
    } as never,
    session.id,
    session.expiresAt,
  );
});

after(async () => {
  // Closed even when the cleanup fails: an open server keeps the run alive until the CI time limit.
  try {
    await admin.query('DELETE FROM projects WHERE owner_user_id = $1', [userId]);
    await admin.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    await admin.query('DELETE FROM users WHERE id = $1', [userId]);
  } finally {
    await admin.end();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await getPool().end();
  }
});

const get = (path: string) => fetch(`${baseUrl}${path}`, { headers: { cookie } });

test('a request that cannot get a connection answers 503 with Retry-After, not 500', async () => {
  const held: PoolClient[] = [];
  try {
    held.push(await getPool().connect(), await getPool().connect());
    const res = await fetch(`${baseUrl}/api/v1/projects`, {
      headers: { cookie },
      signal: AbortSignal.timeout(10_000),
    });
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('retry-after'), '2');
  } finally {
    for (const client of held) client.release();
  }
  assert.equal((await get('/api/v1/projects')).status, 200, 'recovers once a connection is free');
});

test('many parallel requests stay inside the pool and load the summary once', async () => {
  clearReadCache();
  const pool = getPool();
  const real = pool.query.bind(pool);
  let queries = 0;
  pool.query = ((...args: Parameters<typeof real>) => {
    queries += 1;
    return real(...args);
  }) as typeof pool.query;
  try {
    const statuses = await Promise.all(
      Array.from({ length: 40 }, async () => (await get('/api/v1/projects/summary')).status),
    );
    assert.deepEqual([...new Set(statuses)], [200]);
  } finally {
    pool.query = real;
  }
  // Two queries per request identify the caller; the summary's own run once, not 40 times.
  assert.ok(queries <= 40 * 2 + 8, `expected the summary to be cached, saw ${queries} queries`);
  const { rows } = await admin.query<{ n: string }>(
    'SELECT count(*) AS n FROM pg_stat_activity WHERE application_name = $1',
    [`overload-test-${process.pid}`],
  );
  assert.ok(Number(rows[0]!.n) <= 2, `pool cap exceeded: ${rows[0]!.n} connections`);
});

test('only a successful signed-in write empties the cache', async () => {
  clearReadCache();
  let loads = 0;
  const probe = () => cachedRead('probe', async () => ++loads, 60_000);
  assert.equal(await probe(), 1);

  await (await fetch(`${baseUrl}/auth/demo`, { method: 'POST' })).arrayBuffer();
  const refused = await fetch(`${baseUrl}/api/v1/projects`, { method: 'POST' });
  assert.equal(refused.status, 401);
  assert.equal(await probe(), 1, 'a login or a refused write keeps the cache');

  const created = await fetch(`${baseUrl}/api/v1/projects`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: `overload write ${process.pid}` }),
  });
  assert.equal(created.status, 201);
  assert.equal(await probe(), 2);
});

test('a full database is recognised as busy', async () => {
  await admin.query('DROP ROLE IF EXISTS overload_full');
  await admin.query("CREATE ROLE overload_full LOGIN PASSWORD 'x' CONNECTION LIMIT 0");
  const refused = createPool('postgres://overload_full:x@localhost:5432/metrion');
  try {
    const error = await refused.query('SELECT 1').then(
      () => null,
      (err: unknown) => err,
    );
    assert.equal((error as { code?: string }).code, '53300');
    assert.ok(isDatabaseBusy(error));
    assert.ok(!isDatabaseBusy(new Error('syntax error')));
  } finally {
    await refused.end();
    await admin.query('DROP ROLE overload_full');
  }
});

test('the cache shares one load per key, keeps keys apart and forgets failures', async () => {
  clearReadCache();
  let loads = 0;
  const load = async () => ++loads;
  assert.deepEqual(
    await Promise.all([cachedRead('user:a', load), cachedRead('user:a', load)]),
    [1, 1],
  );
  assert.equal(await cachedRead('user:b', load), 2, 'another owner never gets the first one');
  await assert.rejects(cachedRead('user:c', () => Promise.reject(new Error('down'))));
  assert.equal(await cachedRead('user:c', load), 3);
  clearReadCache();
  assert.equal(await cachedRead('user:a', load), 4);
});
