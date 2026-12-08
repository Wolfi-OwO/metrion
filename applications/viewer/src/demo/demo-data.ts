/**
 * Synthetic metrics for the public demo. Pure and deterministic: the same
 * minute always yields the same numbers, so a restart that refills a gap
 * produces the line the visitor would have seen anyway, and the tests can
 * assert on it without a clock.
 */
export interface DemoRow {
  readonly time: Date;
  readonly resource: string;
  readonly subResource: string | null;
  readonly name: string;
  readonly value: number;
  readonly unit: string;
}

export const DEMO_HOST = 'demo-vps';
export const DEMO_APPS = [
  { key: 'shop-web', displayName: 'Shop web' },
  { key: 'shop-api', displayName: 'Shop API' },
  { key: 'shop-db', displayName: 'Shop database' },
] as const;
/** [dependent, depends on]: the dependency graph the demo draws. */
export const DEMO_DEPENDENCIES: ReadonlyArray<readonly [string, string]> = [
  ['shop-web', 'shop-api'],
  ['shop-api', 'shop-db'],
];
export const DEMO_INTERVAL_SECONDS = 60;
const CONTAINERS = ['api', 'web', 'db'] as const;

/** mulberry32: a few lines, no dependency, good enough to look like noise. */
function noise(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, digits = 1) => Math.round(v * 10 ** digits) / 10 ** digits;

/** Daily rhythm: quiet at night, busy in the afternoon. 0..1. */
function dayShape(minuteOfDay: number): number {
  return 0.5 - 0.5 * Math.cos(((minuteOfDay - 240) / 1440) * 2 * Math.PI);
}

/** One short outage per app per day, at a fixed but different minute for each. */
function isDown(appIndex: number, minuteOfDay: number, dayIndex: number): boolean {
  const start = (200 + appIndex * 410 + (dayIndex % 3) * 97) % 1440;
  const length = appIndex === 1 ? 6 : 3;
  return dayIndex % 2 === appIndex % 2 && minuteOfDay >= start && minuteOfDay < start + length;
}

export function demoRowsForMinute(at: Date): DemoRow[] {
  const minuteIndex = Math.floor(at.getTime() / 60000);
  const time = new Date(minuteIndex * 60000);
  const minuteOfDay = minuteIndex % 1440;
  const dayIndex = Math.floor(minuteIndex / 1440);
  const load = dayShape(minuteOfDay);
  const n = (series: number) => noise(minuteIndex * 31 + series);
  const rows: DemoRow[] = [];
  const add = (
    resource: string,
    subResource: string | null,
    name: string,
    value: number,
    unit: string,
  ) => rows.push({ time, resource, subResource, name, value, unit });

  const cpu = clamp(14 + load * 38 + n(1) * 9, 1, 99);
  const totalMiB = 8192;
  const usedMiB = 3100 + load * 900 + n(2) * 120;
  add(DEMO_HOST, null, 'cpu.usage', round(cpu), 'percent');
  add(DEMO_HOST, null, 'cpu.load1', round(cpu / 50 + n(3) * 0.2, 2), 'count');
  add(DEMO_HOST, null, 'memory.total', totalMiB, 'MiB');
  add(DEMO_HOST, null, 'memory.used', round(usedMiB, 0), 'MiB');
  add(DEMO_HOST, null, 'memory.available', round(totalMiB - usedMiB, 0), 'MiB');
  // A slow climb that resets weekly, so the disk chart has a trend to read.
  const diskPercent = 41 + ((minuteIndex % 10080) / 10080) * 9;
  add(DEMO_HOST, null, 'disk.root.usedPercent', round(diskPercent), 'percent');
  add(DEMO_HOST, null, 'network.rx', round(40000 + load * 260000 + n(4) * 30000, 0), 'bytes/s');
  add(DEMO_HOST, null, 'network.tx', round(25000 + load * 180000 + n(5) * 20000, 0), 'bytes/s');

  CONTAINERS.forEach((name, i) => {
    const sub = `container:${name}`;
    const weight = [1, 0.6, 0.8][i]!;
    add(
      DEMO_HOST,
      sub,
      'container.cpu',
      round(clamp(2 + load * 22 * weight + n(10 + i) * 5, 0, 99)),
      'percent',
    );
    add(
      DEMO_HOST,
      sub,
      'container.memory.used',
      round([420, 180, 900][i]! + load * 60 + n(20 + i) * 15, 0),
      'MiB',
    );
    add(DEMO_HOST, sub, 'container.memory.limit', [1024, 512, 2048][i]!, 'MiB');
    add(DEMO_HOST, sub, 'container.restarts', 0, 'count');
    add(DEMO_HOST, sub, 'container.oomKilled', 0, 'bool');
  });

  DEMO_APPS.forEach((app, i) => {
    const down = isDown(i, minuteOfDay, dayIndex);
    add(app.key, null, 'uptime.ok', down ? 0 : 1, 'boolean');
    if (!down) {
      add(
        app.key,
        null,
        'uptime.latency',
        round([95, 48, 7][i]! + load * [60, 30, 4][i]! + n(30 + i) * [25, 12, 2][i]!, 0),
        'ms',
      );
    }
  });
  return rows;
}
