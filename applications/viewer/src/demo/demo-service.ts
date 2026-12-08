import type { Pool } from 'pg';
import {
  DEMO_APPS,
  DEMO_DEPENDENCIES,
  DEMO_HOST,
  DEMO_INTERVAL_SECONDS,
  demoRowsForMinute,
  type DemoRow,
} from './demo-data.js';

/** How far back a fresh or long-idle demo is filled. Three days is enough for the 24 h and 7 d ranges to look alive. */
const BACKFILL_MS = 3 * 24 * 60 * 60 * 1000;
const INSERT_CHUNK = 5000;
/** Arbitrary but fixed: two viewer processes (a blue-green overlap) must not both write the same minutes. */
const ADVISORY_LOCK = 724_001;
export const DEMO_PROJECT_SLUG = 'demo';
export const DEMO_EMAIL = 'demo@metrion.invalid';

async function ensureDemoProject(pool: Pool): Promise<string> {
  // Deliberately no ON CONFLICT on email: the partial unique index on is_demo is the identity.
  const existing = await pool.query<{ id: string }>('SELECT id FROM users WHERE is_demo');
  const userId =
    existing.rows[0]?.id ??
    (
      await pool.query<{ id: string }>(
        'INSERT INTO users (email, is_demo) VALUES ($1, true) RETURNING id',
        [DEMO_EMAIL],
      )
    ).rows[0]!.id;

  // alerts_enabled=false: the evaluator must never page anyone about invented outages.
  // DO NOTHING plus a read, not DO UPDATE: the app role holds SELECT and INSERT on projects, never UPDATE.
  await pool.query(
    `INSERT INTO projects (owner_user_id, name, slug, default_resource, alerts_enabled)
     VALUES ($1, 'Demo', $2, $3, false)
     ON CONFLICT (slug) DO NOTHING`,
    [userId, DEMO_PROJECT_SLUG, DEMO_HOST],
  );
  // Owned by the demo user, not just named `demo`: on someone else's install a real project may hold that slug,
  // and synthetic metrics must never be written into it.
  const project = await pool.query<{ id: string }>(
    'SELECT id FROM projects WHERE slug = $1 AND owner_user_id = $2',
    [DEMO_PROJECT_SLUG, userId],
  );
  const projectId = project.rows[0]?.id;
  if (!projectId)
    throw new Error(`the slug "${DEMO_PROJECT_SLUG}" belongs to a project that is not the demo's`);

  const ids = new Map<string, string>();
  for (const app of DEMO_APPS) {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO applications (project_id, key, display_name) VALUES ($1, $2, $3)
       ON CONFLICT (project_id, key) DO UPDATE SET display_name = EXCLUDED.display_name
       RETURNING id`,
      [projectId, app.key, app.displayName],
    );
    ids.set(app.key, rows[0]!.id);
  }
  for (const [dependent, dependsOn] of DEMO_DEPENDENCIES) {
    await pool.query(
      `INSERT INTO application_dependencies (project_id, dependent_id, depends_on_id)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [projectId, ids.get(dependent), ids.get(dependsOn)],
    );
  }
  return projectId;
}

async function insertRows(pool: Pool, projectId: string, rows: DemoRow[]): Promise<void> {
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    const chunk = rows.slice(i, i + INSERT_CHUNK);
    await pool.query(
      `INSERT INTO metrics (time, project_id, resource, sub_resource, name, value, unit, interval_seconds)
       SELECT t, $1, r, s, n, v, u, $8
       FROM unnest($2::timestamptz[], $3::text[], $4::text[], $5::text[], $6::float8[], $7::text[])
            AS x(t, r, s, n, v, u)`,
      [
        projectId,
        chunk.map((row) => row.time),
        chunk.map((row) => row.resource),
        chunk.map((row) => row.subResource),
        chunk.map((row) => row.name),
        chunk.map((row) => row.value),
        chunk.map((row) => row.unit),
        DEMO_INTERVAL_SECONDS,
      ],
    );
  }
}

/**
 * Brings the demo project up to the current minute: creates it on first run,
 * then writes only the minutes after the newest stored point. One function for
 * the first fill, the restart gap and the every-minute tick, so there is one
 * path to get wrong. Returns how many rows it wrote.
 */
export async function refreshDemo(pool: Pool, now = new Date()): Promise<number> {
  const client = await pool.connect();
  try {
    const lock = await client.query<{ ok: boolean }>('SELECT pg_try_advisory_lock($1) AS ok', [
      ADVISORY_LOCK,
    ]);
    if (!lock.rows[0]!.ok) return 0;
    try {
      const projectId = await ensureDemoProject(pool);
      const latest = await pool.query<{ t: Date | null }>(
        'SELECT max(time) AS t FROM metrics WHERE project_id = $1',
        [projectId],
      );
      const endMinute = Math.floor(now.getTime() / 60000);
      const floor = endMinute - Math.floor(BACKFILL_MS / 60000);
      const last = latest.rows[0]!.t;
      const startMinute = Math.max(last ? Math.floor(last.getTime() / 60000) + 1 : floor, floor);
      const rows: DemoRow[] = [];
      for (let m = startMinute; m <= endMinute; m += 1) {
        rows.push(...demoRowsForMinute(new Date(m * 60000)));
      }
      await insertRows(pool, projectId, rows);
      return rows.length;
    } finally {
      await client.query('SELECT pg_advisory_unlock($1)', [ADVISORY_LOCK]);
    }
  } finally {
    client.release();
  }
}

/** Starts the every-minute tick. `unref`: the timer must never keep a stopping process alive. */
export function startDemoFeed(pool: Pool, log: (message: string) => void): void {
  const run = () =>
    refreshDemo(pool).catch((err: unknown) => {
      log(`demo feed failed: ${err instanceof Error ? err.message : String(err)}`);
    });
  void run();
  setInterval(() => void run(), DEMO_INTERVAL_SECONDS * 1000).unref();
}
