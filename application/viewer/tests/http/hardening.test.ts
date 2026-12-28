import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test, { after, before } from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

process.env['DATABASE_URL'] = 'postgres://metrion:metrion@localhost:5432/metrion';
process.env['CORS_ALLOWED_ORIGINS'] = 'http://localhost:8080';
process.env['PUBLIC_BASE_URL'] = 'http://localhost:8080';
process.env['SESSION_SECRET'] = 'hardening-test-session-secret';
for (const provider of ['GOOGLE', 'MICROSOFT', 'GITHUB']) {
  process.env[`OAUTH_${provider}_CLIENT_ID`] = 'x';
  process.env[`OAUTH_${provider}_CLIENT_SECRET`] = 'x';
}

const { app } = await import('../../dist/main.js');
const { createSession } = await import('../../dist/auth/session.js');
const { getPool } = await import('../../dist/lib/db.js');

const email = `hardening_${Date.now()}@example.test`;
let server: Server;
let baseUrl: string;
let userId: string;

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const { rows } = await getPool().query<{ id: string }>(
    'INSERT INTO users (email) VALUES ($1) RETURNING id',
    [email],
  );
  userId = rows[0]!.id;
});

after(async () => {
  try {
    await getPool().query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    await getPool().query('DELETE FROM users WHERE id = $1', [userId]);
  } finally {
    await getPool().end();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('a cookie with a broken percent escape is ignored instead of answering 500', async () => {
  const response = await fetch(`${baseUrl}/api/v1/session`, {
    headers: { cookie: 'planted=%; other=%E0%A4' },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { user: null });
});

test('starting a session removes the expired ones', async () => {
  await getPool().query(
    `INSERT INTO sessions (user_id, expires_at) VALUES ($1, now() - interval '1 minute')`,
    [userId],
  );
  await createSession(userId);
  const { rows } = await getPool().query<{ n: number }>(
    'SELECT count(*)::int AS n FROM sessions WHERE user_id = $1',
    [userId],
  );
  assert.equal(rows[0]!.n, 1);
});

test('an assistant action address that is not a number is a 400, not a 500', async () => {
  const session = await createSession(userId);
  const signature = createHmac('sha256', 'hardening-test-session-secret')
    .update(session.id)
    .digest('base64url');
  const response = await fetch(`${baseUrl}/api/v1/assistant/messages/abc/actions/0`, {
    method: 'POST',
    headers: {
      cookie: `__Host-mtr_session=${session.id}.${signature}`,
      origin: 'http://localhost:8080',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ decision: 'confirm' }),
  });
  assert.equal(response.status, 400);
});

test('the API docs allow no inline script', async () => {
  const response = await fetch(`${baseUrl}/docs/`);
  assert.match(response.headers.get('content-security-policy')!, /script-src 'self';/);
  // Every script tag has to load a file, or the policy above would break the page.
  assert.doesNotMatch(await response.text(), /<script(?![^>]*\ssrc=)/);
});
