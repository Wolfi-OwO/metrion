/**
 * The public demo at /demo: every API call is answered from this file, so the demo needs no
 * backend, session or database and can never be written to. The shapes and units are the ones
 * the live read-only demo account returned on 2026-12-19; the values are generated, so the
 * charts always end at "now" instead of showing a frozen afternoon.
 */

export const DEMO =
  typeof location !== 'undefined' &&
  (location.pathname === '/demo' || location.pathname.startsWith('/demo/'));

const PROJECT_ID = 'demo-project';
const APPS = [
  { id: 'demo-app-web', key: 'shop-web', displayName: 'Shop web', dependsOn: ['demo-app-api'] },
  {
    id: 'demo-app-api',
    key: 'shop-api',
    displayName: 'Shop API',
    dependsOn: ['demo-app-db'],
  },
  { id: 'demo-app-db', key: 'shop-db', displayName: 'Shop database', dependsOn: [] as string[] },
] as const;

/** Deterministic noise in [-1, 1], so reloading the demo draws the same line. */
function wave(seed: number, t: number): number {
  return (
    0.55 * Math.sin(t / 5400 + seed) +
    0.3 * Math.sin(t / 1300 + seed * 2.1) +
    0.15 * Math.sin(t / 310 + seed * 3.7)
  );
}

interface Shape {
  readonly unit: string;
  readonly base: number;
  readonly swing: number;
  readonly min?: number;
  readonly max?: number;
}

const HOST: Record<string, Shape> = {
  'cpu.usage': { unit: 'percent', base: 38, swing: 14, min: 1, max: 100 },
  'cpu.load1': { unit: 'count', base: 0.9, swing: 0.35, min: 0.05 },
  'memory.used': { unit: 'MiB', base: 3770, swing: 120 },
  'memory.total': { unit: 'MiB', base: 8192, swing: 0 },
  'memory.available': { unit: 'MiB', base: 4420, swing: 120 },
  'disk.root.usedPercent': { unit: 'percent', base: 44.4, swing: 0.05 },
  'network.rx': { unit: 'bytes/s', base: 220000, swing: 90000, min: 0 },
  'network.tx': { unit: 'bytes/s', base: 150000, swing: 60000, min: 0 },
};

const CONTAINERS: Record<string, Record<string, Shape>> = {
  'container:web': {
    'container.cpu': { unit: 'percent', base: 9, swing: 5, min: 0 },
    'container.memory.used': { unit: 'MiB', base: 210, swing: 12 },
    'container.memory.limit': { unit: 'MiB', base: 512, swing: 0 },
  },
  'container:api': {
    'container.cpu': { unit: 'percent', base: 17, swing: 7, min: 0 },
    'container.memory.used': { unit: 'MiB', base: 478, swing: 14 },
    'container.memory.limit': { unit: 'MiB', base: 1024, swing: 0 },
  },
  'container:db': {
    'container.cpu': { unit: 'percent', base: 11, swing: 6, min: 0 },
    'container.memory.used': { unit: 'MiB', base: 1390, swing: 40 },
    'container.memory.limit': { unit: 'MiB', base: 2048, swing: 0 },
  },
};

const UPTIME: Record<string, number> = { 'shop-web': 42, 'shop-api': 68, 'shop-db': 6 };

/** One made-up incident, seven hours back: the API slowed past its warning and recovered. */
const HOUR = 3_600_000;
function incident(now: number): { from: number; to: number } {
  const from = Math.floor(now / HOUR) * HOUR - 7 * HOUR;
  return { from, to: from + 25 * 60_000 };
}

function thresholdFor(app: string) {
  return {
    id: `demo-threshold-${app}`,
    applicationId: app,
    subResource: null,
    metricName: 'uptime.latency',
    direction: 'above',
    warningValue: 90,
    criticalValue: 250,
    consecutiveBreaches: 3,
    windowSeconds: 180,
    enabled: true,
    createdAt: '2026-12-08T12:59:12.932Z',
    updatedAt: '2026-12-08T12:59:12.932Z',
  };
}

function shapeFor(resource: string, subResource: string | null, name: string): Shape | null {
  if (name === 'container.restarts' || name === 'container.oomKilled') {
    return { unit: name === 'container.restarts' ? 'count' : 'bool', base: 0, swing: 0 };
  }
  if (resource in UPTIME) {
    if (name === 'uptime.ok') return { unit: 'boolean', base: 1, swing: 0 };
    if (name === 'uptime.latency')
      return { unit: 'ms', base: UPTIME[resource] ?? 50, swing: 9, min: 1 };
    return null;
  }
  if (subResource) return CONTAINERS[subResource]?.[name] ?? null;
  return HOST[name] ?? null;
}

function seedOf(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) % 9973;
  return h / 97;
}

function series(params: URLSearchParams) {
  const resource = params.get('resource') ?? '';
  const subResource = params.get('subResource');
  const from = Date.parse(params.get('from') ?? '');
  const to = Date.parse(params.get('to') ?? '');
  const step = Math.max(60, Number(params.get('stepSeconds')) || 300);
  const out = [];
  for (const name of params.getAll('name')) {
    const shape = shapeFor(resource, subResource, name);
    if (!shape || !Number.isFinite(from) || !Number.isFinite(to)) {
      out.push({ resource, name, unit: null, stepSeconds: step, points: [] });
      continue;
    }
    const seed = seedOf(`${resource}/${subResource ?? ''}/${name}`);
    const points = [];
    const first = Math.ceil(from / 1000 / step) * step;
    for (let t = first; t * 1000 <= to; t += step) {
      let value = shape.base + shape.swing * wave(seed, t);
      const slow = incident(Date.now());
      if (resource === 'shop-api' && name === 'uptime.latency') {
        if (t * 1000 >= slow.from && t * 1000 < slow.to) value += 60;
      }
      if (shape.min !== undefined) value = Math.max(shape.min, value);
      if (shape.max !== undefined) value = Math.min(shape.max, value);
      points.push({
        timestamp: new Date(t * 1000).toISOString(),
        value: Number(value.toFixed(3)),
        count: Math.max(1, Math.round(step / 60)),
      });
    }
    out.push({
      resource,
      ...(subResource ? { subResource } : {}),
      name,
      unit: shape.unit,
      stepSeconds: step,
      points,
    });
  }
  return { series: out, skippedLines: 0 };
}

function resources() {
  return {
    resources: [
      {
        resource: 'demo-vps',
        subResources: Object.keys(CONTAINERS),
        instances: Object.fromEntries(Object.keys(CONTAINERS).map((c) => [c, [c]])),
        metricNames: [
          'container.cpu',
          'container.memory.limit',
          'container.memory.used',
          'container.oomKilled',
          'container.restarts',
          'cpu.load1',
          'cpu.usage',
          'disk.root.usedPercent',
          'memory.available',
          'memory.total',
          'memory.used',
          'network.rx',
          'network.tx',
        ],
      },
      ...APPS.map((a) => ({
        resource: a.key,
        subResources: [],
        instances: {},
        metricNames: ['uptime.latency', 'uptime.ok'],
      })),
    ],
    skippedLines: 0,
  };
}

function demoGet(path: string, params: URLSearchParams): unknown {
  const now = new Date();
  const minute = new Date(Math.floor(now.getTime() / 60000) * 60000).toISOString();
  if (path === '/api/v1/me') {
    return { id: 'demo-user', email: 'demo@metrion.invalid', demo: true };
  }
  if (path === '/api/v1/projects') {
    return {
      projects: [
        {
          id: PROJECT_ID,
          name: 'Demo',
          slug: 'demo',
          defaultResource: 'demo-vps',
          createdAt: '2026-12-08T12:59:12.932Z',
        },
      ],
    };
  }
  if (path === '/api/v1/projects/summary') {
    return {
      projects: [
        {
          projectId: PROJECT_ID,
          applicationCount: APPS.length,
          status: { critical: 0, warning: 0, ok: APPS.length, unknown: 0 },
          worst: 'ok',
          lastSampleAt: minute,
          activity24h: Array.from({ length: 24 }, (_, i) =>
            i === 23 ? 116 : 1740 - (i === 10 ? 3 : 0),
          ),
        },
      ],
    };
  }
  if (path === '/api/v1/resources') return resources();
  if (path === '/api/v1/metrics') return series(params);
  if (path === '/api/v1/assistant') return { enabled: true, ready: true, messages: [] };
  if (path.endsWith('/status/events')) {
    const slow = incident(now.getTime());
    const event = (at: number, fromState: string, toState: string, value: number) => ({
      id: `demo-event-${at}`,
      applicationId: 'demo-app-api',
      thresholdId: 'demo-threshold-demo-app-api',
      metricName: 'uptime.latency',
      fromState,
      toState,
      value,
      at: new Date(at).toISOString(),
    });
    return {
      events: [event(slow.to, 'warning', 'ok', 71), event(slow.from, 'ok', 'warning', 128)],
    };
  }
  if (path.endsWith('/status')) {
    return {
      applications: APPS.map((a) => ({
        id: a.id,
        key: a.key,
        displayName: a.displayName,
        status: 'ok',
        effectiveStatus: 'ok',
        causedBy: null,
        thresholds: [
          {
            id: `demo-threshold-${a.id}`,
            metricName: 'uptime.latency',
            state: 'ok',
            reason: 'threshold',
            value: UPTIME[a.key] ?? null,
            since:
              a.key === 'shop-api'
                ? new Date(incident(now.getTime()).to).toISOString()
                : '2026-12-08T12:59:12.932Z',
          },
        ],
        lastCheck: { ok: true, at: minute },
      })),
    };
  }
  const deps = /\/applications\/([^/]+)\/dependencies$/.exec(path);
  if (deps) {
    const id = decodeURIComponent(deps[1] ?? '');
    return {
      dependsOn: APPS.find((a) => a.id === id)?.dependsOn ?? [],
      dependents: APPS.filter((a) => (a.dependsOn as readonly string[]).includes(id)).map(
        (a) => a.id,
      ),
    };
  }
  if (path.endsWith('/thresholds')) return { thresholds: APPS.map((a) => thresholdFor(a.id)) };
  if (path.endsWith('/keys')) return { keys: [] };
  return null;
}

export class DemoReadOnlyError extends Error {
  constructor() {
    super('This is the demo: nothing can be saved here. Run your own copy to try it for real.');
    this.name = 'DemoReadOnlyError';
  }
}

/** Answers a read from the bundled data, or `undefined` for a URL the demo has no screen for. */
export function demoRead<T>(path: string, params: URLSearchParams): T | undefined {
  const body = demoGet(path, params);
  return (body ?? undefined) as T | undefined;
}
