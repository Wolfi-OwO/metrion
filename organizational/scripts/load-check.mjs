// Load check against a local database with production's connection limit. It runs what production runs: two viewer
// replicas, ingest taking writes and evaluator cycles, each with its own database role, then virtual users on top.
//
//   docker run -d --rm -p 127.0.0.1:5432:5432 -e POSTGRES_USER=metrion -e POSTGRES_PASSWORD=metrion \
//     -e POSTGRES_DB=metrion timescale/timescaledb-ha:pg17 postgres -c max_connections=25
//   npm run build && DATABASE_URL=postgres://metrion:metrion@localhost:5432/metrion npm run migrate -w packages/db
//   node organizational/scripts/load-check.mjs poll 1000    # users polling every 60 s, like the client does
//   node organizational/scripts/load-check.mjs burst 500    # users with no pause between page loads
//   DB_LATENCY_MS=2 node organizational/scripts/load-check.mjs burst 500    # with the database a network hop away
//
// Local only: it sets passwords on the database roles and creates throwaway accounts.
/* global fetch, setTimeout, performance, AbortSignal, setInterval, clearInterval, URL */
import { spawn } from 'node:child_process';
import { connect, createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const [mode = 'poll', usersArg = '500'] = process.argv.slice(2);
// The proxy runs as its own process, so the load generator cannot slow it down.
if (mode === 'proxy') {
  const delay = Number(usersArg) / 2;
  createServer((client) => {
    const server = connect(5432, '127.0.0.1');
    for (const [from, to] of [
      [client, server],
      [server, client],
    ]) {
      from.on('data', (chunk) => setTimeout(() => to.writable && to.write(chunk), delay));
      from.on('close', () => setTimeout(() => to.destroy(), delay));
      from.on('error', () => {});
    }
  }).listen(18432);
  await new Promise(() => {});
}
const USERS = Number(usersArg);
const ACCOUNTS = 100;
const INTERVAL_MS = mode === 'poll' ? 60_000 : 0;
const DURATION_MS = Number(process.env.DURATION_S || (mode === 'poll' ? 90 : 30)) * 1000;
const PORTS = [18081, 18082];
const INGEST_PORT = 18090;
const root = fileURLToPath(new URL('..', import.meta.url));
const ADMIN_URL = 'postgres://metrion:metrion@localhost:5432/metrion';
// The production database is on another server: the services reach it through a proxy that adds that round trip.
const LATENCY_MS = Number(process.env.DB_LATENCY_MS || 0);
const PROXY_PORT = 18432;
const roleUrl = (role) =>
  `postgres://${role}:loadcheck@localhost:${LATENCY_MS ? PROXY_PORT : 5432}/metrion`;

process.env.DATABASE_URL = ADMIN_URL;
process.env.PUBLIC_BASE_URL = `http://localhost:${PORTS[0]}`;
process.env.SESSION_SECRET = 'load-check-session-secret';
process.env.CORS_ALLOWED_ORIGINS = 'http://localhost';
process.env.GLOBAL_RATE_LIMIT_MAX = '100000000';
process.env.INGEST_RATE_LIMIT_MAX = '100000000';
for (const provider of ['GOOGLE', 'MICROSOFT', 'GITHUB']) {
  process.env[`OAUTH_${provider}_CLIENT_ID`] = 'load-check';
  process.env[`OAUTH_${provider}_CLIENT_SECRET`] = 'load-check';
}
const { createPool } = await import(`${root}packages/db/dist/pool.js`);
const { createSession, setSessionCookie } = await import(
  `${root}application/viewer/dist/auth/session.js`
);
const { getPool } = await import(`${root}application/viewer/dist/lib/db.js`);
const { refreshDemo } = await import(`${root}application/viewer/dist/demo/demo-service.js`);

const admin = createPool(ADMIN_URL);
for (const role of ['metrion_app', 'metrion_ingest']) {
  await admin.query(`ALTER ROLE ${role} LOGIN PASSWORD 'loadcheck'`);
}

async function cookieFor(userId) {
  const session = await createSession(userId);
  let cookie = '';
  setSessionCookie(
    { cookie: (name, value) => (cookie = `${name}=${encodeURIComponent(value)}`) },
    session.id,
    session.expiresAt,
  );
  return cookie;
}

// Seed: the demo account with its three days of metrics, plus distinct accounts so the cache cannot carry everyone.
await refreshDemo(admin);
const demo = (await admin.query('SELECT id FROM users WHERE is_demo')).rows[0];
const owners = [demo.id];
for (let i = 0; i < ACCOUNTS; i += 1) {
  const email = `load-${i}@example.test`;
  await admin.query('INSERT INTO users (email) VALUES ($1) ON CONFLICT DO NOTHING', [email]);
  const { id } = (await admin.query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
  await admin.query(
    'INSERT INTO projects (name, slug, owner_user_id) VALUES ($1, $1, $2) ON CONFLICT DO NOTHING',
    [`load-${i}`, id],
  );
  owners.push(id);
}
const accounts = [];
for (const owner of owners) {
  const project = (
    await admin.query('SELECT id FROM projects WHERE owner_user_id = $1 LIMIT 1', [owner])
  ).rows[0];
  accounts.push({ cookie: await cookieFor(owner), project: project.id });
}
await getPool().end();

// The services, with the roles they use in production.
const children = [];
const serverErrors = new Map();
function start(entry, env) {
  const child = spawn('node', [`${root}${entry}`], {
    env: { ...process.env, NODE_ENV: 'development', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const note = (chunk) => {
    for (const line of String(chunk).split('\n')) {
      const reason = /"reason":"([^"]+)"/.exec(line)?.[1];
      if (reason) serverErrors.set(reason, (serverErrors.get(reason) ?? 0) + 1);
    }
  };
  child.stdout.on('data', note);
  child.stderr.on('data', note);
  children.push(child);
  return child;
}
if (LATENCY_MS) {
  children.push(
    spawn('node', [fileURLToPath(import.meta.url), 'proxy', String(LATENCY_MS)], {
      stdio: 'inherit',
    }),
  );
  await sleep(500);
}
for (const port of PORTS) {
  start('application/viewer/dist/main.js', {
    PORT: String(port),
    DATABASE_URL: roleUrl('metrion_app'),
    DEMO_ENABLED: 'true',
  });
}
start('application/ingest/dist/main.js', {
  PORT: String(INGEST_PORT),
  DATABASE_URL: roleUrl('metrion_ingest'),
});
await sleep(2500);

// The database's own housekeeping holds up to four superuser connections.
const held = [await admin.connect(), await admin.connect(), await admin.connect()];
let peak = 0;
const monitor = setInterval(async () => {
  const { rows } = await held[0].query(
    "SELECT count(*)::int AS n FROM pg_stat_activity WHERE backend_type = 'client backend'",
  );
  peak = Math.max(peak, rows[0].n);
}, 250);

// Ingest writes through its own key, as the agent does.
const keyResponse = await fetch(
  `http://localhost:${PORTS[0]}/api/v1/projects/${accounts[1].project}/keys`,
  {
    method: 'POST',
    headers: { cookie: accounts[1].cookie, origin: process.env.PUBLIC_BASE_URL },
  },
);
const { key } = await keyResponse.json();
const ingest = new Map();
const writer = setInterval(async () => {
  const metrics = Array.from({ length: 50 }, (_, i) => ({
    name: `load.metric${i}`,
    value: i,
    unit: 'count',
    intervalSeconds: 10,
    timestamp: new Date().toISOString(),
  }));
  const status = await fetch(`http://localhost:${INGEST_PORT}/api/v1/ingest`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ resource: 'load-host', metrics }),
  }).then(
    (res) => res.status,
    () => 'network',
  );
  ingest.set(status, (ingest.get(status) ?? 0) + 1);
}, 500);

const cycles = { ok: 0, failed: 0 };
let running = true;
const evaluator = (async () => {
  while (running) {
    const child = start('application/evaluator/dist/main.js', {
      DATABASE_URL: roleUrl('metrion_app'),
      EVALUATOR_DRY_RUN: 'true',
    });
    const code = await new Promise((resolve) => child.on('exit', resolve));
    cycles[code === 0 ? 'ok' : 'failed'] += 1;
    await sleep(5000);
  }
})();

const statuses = new Map();
const times = [];
const end = Date.now() + DURATION_MS;
async function request(url, cookie) {
  const started = performance.now();
  const status = await fetch(url, {
    headers: { cookie },
    signal: AbortSignal.timeout(30_000),
  }).then(
    async (res) => {
      await res.arrayBuffer();
      return res.status;
    },
    () => 'network',
  );
  times.push(performance.now() - started);
  statuses.set(status, (statuses.get(status) ?? 0) + 1);
}
async function user(n) {
  const account = accounts[n % 2 === 0 ? 0 : 1 + (n % ACCOUNTS)];
  const base = `http://localhost:${PORTS[n % PORTS.length]}/api/v1`;
  const own = `${base}/projects/${account.project}`;
  await sleep(Math.random() * Math.min(INTERVAL_MS || 2000, DURATION_MS / 2));
  // Demo visitors sign in the way the button does, each with a session of their own.
  let { cookie } = account;
  if (n % 2 === 0) {
    const signIn = await fetch(`http://localhost:${PORTS[n % PORTS.length]}/auth/demo`, {
      method: 'POST',
      headers: { origin: process.env.PUBLIC_BASE_URL },
    });
    statuses.set(`login ${signIn.status}`, (statuses.get(`login ${signIn.status}`) ?? 0) + 1);
    cookie = signIn.headers.getSetCookie()[0]?.split(';')[0] ?? '';
  }
  while (Date.now() < end) {
    await Promise.all(
      [
        `${base}/me`,
        `${base}/projects`,
        `${base}/projects/summary`,
        `${own}/applications`,
        `${own}/status`,
        `${own}/thresholds`,
      ].map((url) => request(url, cookie)),
    );
    if (INTERVAL_MS) await sleep(Math.min(INTERVAL_MS, Math.max(0, end - Date.now())));
  }
}
await Promise.all(Array.from({ length: USERS }, (_, n) => user(n)));

running = false;
clearInterval(writer);
clearInterval(monitor);
await evaluator;
for (const child of children) child.kill();
for (const client of held) client.release();
// The demo account too: the script seeded it, and the demo tests expect to fill an empty one.
const throwaway = "SELECT id FROM users WHERE is_demo OR email LIKE 'load-%@example.test'";
await admin.query(`DELETE FROM api_keys WHERE project_id IN
  (SELECT id FROM projects WHERE owner_user_id IN (${throwaway}))`);
await admin.query(`DELETE FROM metrics WHERE project_id IN
  (SELECT id FROM projects WHERE owner_user_id IN (${throwaway}))`);
await admin.query(`DELETE FROM projects WHERE owner_user_id IN (${throwaway})`);
await admin.query(`DELETE FROM sessions WHERE user_id IN (${throwaway})`);
await admin.query(`DELETE FROM users WHERE id IN (${throwaway})`);
await admin.end();

times.sort((a, b) => a - b);
const at = (q) => Math.round(times[Math.floor((times.length - 1) * q)] ?? 0);
console.log(
  JSON.stringify({
    mode,
    users: USERS,
    seconds: DURATION_MS / 1000,
    dbLatencyMs: LATENCY_MS,
    requests: times.length,
    perSecond: Math.round(times.length / (DURATION_MS / 1000)),
    statuses: Object.fromEntries(statuses),
    ms: { p50: at(0.5), p95: at(0.95), p99: at(0.99) },
    peakConnections: peak,
    ingest: Object.fromEntries(ingest),
    evaluator: cycles,
    serverErrors: Object.fromEntries([...serverErrors].slice(0, 5)),
  }),
);
process.exit(0);
