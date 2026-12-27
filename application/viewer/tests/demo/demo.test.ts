import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { Pool } from 'pg';
import '../common.ts';

const REAL_DATABASE_URL = 'postgres://metrion:metrion@localhost:5432/metrion';

process.env['DEMO_ENABLED'] = 'true';
process.env['DATABASE_URL'] = 'postgres://bogus:bogus@127.0.0.1:1/bogus';
process.env['CORS_ALLOWED_ORIGINS'] = 'https://example.test';
process.env['PUBLIC_BASE_URL'] = 'https://viewer.example.test';
process.env['SESSION_SECRET'] = 'demo-test-session-secret';
process.env['OAUTH_GOOGLE_CLIENT_ID'] = 'demo-test-google-client';
process.env['OAUTH_GOOGLE_CLIENT_SECRET'] = 'demo-test-google-secret';
process.env['OAUTH_MICROSOFT_CLIENT_ID'] = 'demo-test-microsoft-client';
process.env['OAUTH_MICROSOFT_CLIENT_SECRET'] = 'demo-test-microsoft-secret';
process.env['OAUTH_GITHUB_CLIENT_ID'] = 'demo-test-github-client';
process.env['OAUTH_GITHUB_CLIENT_SECRET'] = 'demo-test-github-secret';

const { app } = await import('../../dist/main.js');
const { createPool } = await import('@metrion/db/dist/pool.js');
const { demoRowsForMinute } = await import('../../dist/demo/demo-data.js');
const { refreshDemo, DEMO_PROJECT_SLUG } = await import('../../dist/demo/demo-service.js');

let server: Server;
let baseUrl: string;
let fixturePool: Pool;
/** Same database, but every connection drops to the production app role, so a grant the demo code forgot shows up here and not on the first deploy. */
let appRolePool: Pool;

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env['DATABASE_URL'] = REAL_DATABASE_URL;
  fixturePool = createPool(REAL_DATABASE_URL);
  appRolePool = createPool(REAL_DATABASE_URL);
  appRolePool.on('connect', (client) => void client.query('SET ROLE metrion_app'));
});

after(async () => {
  // Closed even when the cleanup fails: an open server keeps the run alive until the CI time limit.
  try {
    const project = await fixturePool.query<{ id: string }>(
      'SELECT id FROM projects WHERE slug = $1',
      [DEMO_PROJECT_SLUG],
    );
    const projectId = project.rows[0]?.id;
    if (projectId) {
      await fixturePool.query('DELETE FROM metrics WHERE project_id = $1', [projectId]);
      await fixturePool.query('DELETE FROM projects WHERE id = $1', [projectId]);
    }
    await fixturePool.query(
      'DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE is_demo)',
    );
    await fixturePool.query('DELETE FROM users WHERE is_demo');
  } finally {
    await appRolePool.end();
    await fixturePool.end();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const { getPool } = await import('../../dist/lib/db.js');
    await getPool().end();
  }
});

test('the generator gives the same numbers for the same minute and stays in range', () => {
  const at = new Date('2026-03-04T15:07:30Z');
  const a = demoRowsForMinute(at);
  const b = demoRowsForMinute(new Date('2026-03-04T15:07:59Z'));
  assert.deepEqual(a, b, 'same minute, same rows');
  const cpu = a.find((r) => r.name === 'cpu.usage')!;
  assert.ok(cpu.value >= 1 && cpu.value <= 99);
  for (const row of a) assert.ok(Number.isFinite(row.value), `${row.name} must be finite`);
  assert.equal(a[0]!.time.toISOString(), '2026-03-04T15:07:00.000Z');
});

test('the same minute of two different days is not the same number', () => {
  const cpuAt = (iso: string) =>
    demoRowsForMinute(new Date(iso)).find((r) => r.name === 'cpu.usage')!.value;
  const values = [10, 11, 12, 13].map((d) => cpuAt(`2026-03-${d}T15:00:00Z`));
  assert.ok(new Set(values).size >= 3, `a sine wave repeats; got ${values.join(', ')}`);
});

test('refreshDemo fills the project once and then only adds the new minutes', async () => {
  const now = new Date();
  const first = await refreshDemo(appRolePool, now);
  assert.ok(first > 0, 'first run backfills');
  const again = await refreshDemo(appRolePool, now);
  assert.equal(again, 0, 'same minute again writes nothing');
  const later = await refreshDemo(appRolePool, new Date(now.getTime() + 2 * 60000));
  assert.ok(later > 0 && later < first, 'two more minutes add two minutes of rows');
});

test('Try the demo signs in read-only, scoped to the demo project', async () => {
  const signIn = await fetch(`${baseUrl}/auth/demo`, { method: 'POST' });
  assert.equal(signIn.status, 204);
  const cookie = signIn.headers.getSetCookie()[0]!.split(';')[0]!;

  const me = await fetch(`${baseUrl}/api/v1/me`, { headers: { cookie } });
  const meBody = (await me.json()) as { demo: boolean };
  assert.equal(meBody.demo, true);

  const projects = await fetch(`${baseUrl}/api/v1/projects`, { headers: { cookie } });
  const body = (await projects.json()) as { projects: Array<{ slug: string }> };
  assert.deepEqual(
    body.projects.map((p) => p.slug),
    [DEMO_PROJECT_SLUG],
  );

  const write = await fetch(`${baseUrl}/api/v1/projects`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'should not exist' }),
  });
  assert.equal(write.status, 403);
  const after = await fetchRows('SELECT count(*)::int AS n FROM projects WHERE name = $1', [
    'should not exist',
  ]);
  assert.equal(after, 0);

  const logout = await fetch(`${baseUrl}/auth/logout`, { method: 'POST', headers: { cookie } });
  assert.equal(logout.status, 204, 'a demo visitor can still sign out');
});

test('GET /api/v1/session answers 200 for anyone, with user null when signed out', async () => {
  const anonymous = await fetch(`${baseUrl}/api/v1/session`);
  assert.equal(anonymous.status, 200);
  assert.deepEqual(await anonymous.json(), { user: null });

  const signIn = await fetch(`${baseUrl}/auth/demo`, { method: 'POST' });
  const cookie = signIn.headers.getSetCookie()[0]!.split(';')[0]!;
  const signedIn = (await (
    await fetch(`${baseUrl}/api/v1/session`, { headers: { cookie } })
  ).json()) as {
    user: { demo: boolean } | null;
  };
  assert.equal(signedIn.user?.demo, true);
});

test('an anonymous write is still a 401, not a 403', async () => {
  const res = await fetch(`${baseUrl}/api/v1/projects`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'nope' }),
  });
  assert.equal(res.status, 401);
});

async function fetchRows(sql: string, params: unknown[]): Promise<number> {
  const { rows } = await fixturePool.query<{ n: number }>(sql, params);
  return rows[0]!.n;
}
