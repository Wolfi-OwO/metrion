import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import './with-origin.ts';

// DEMO_ENABLED is deliberately not set: a self-hosted install must not get a demo user or fake metrics.
delete process.env['DEMO_ENABLED'];
process.env['DATABASE_URL'] = 'postgres://bogus:bogus@127.0.0.1:1/bogus';
process.env['CORS_ALLOWED_ORIGINS'] = 'https://example.test';
process.env['PUBLIC_BASE_URL'] = 'https://viewer.example.test';
process.env['SESSION_SECRET'] = 'demo-off-test-session-secret';
process.env['OAUTH_GOOGLE_CLIENT_ID'] = 'x';
process.env['OAUTH_GOOGLE_CLIENT_SECRET'] = 'x';
process.env['OAUTH_MICROSOFT_CLIENT_ID'] = 'x';
process.env['OAUTH_MICROSOFT_CLIENT_SECRET'] = 'x';
process.env['OAUTH_GITHUB_CLIENT_ID'] = 'x';
process.env['OAUTH_GITHUB_CLIENT_SECRET'] = 'x';

const { app } = await import('../dist/main.js');

let server: Server;
let baseUrl: string;

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('Try the demo is a 404 unless DEMO_ENABLED=true', async () => {
  const res = await fetch(`${baseUrl}/auth/demo`, { method: 'POST' });
  assert.equal(res.status, 404);
});
