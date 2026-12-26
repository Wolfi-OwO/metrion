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

/** Value noise: random points every `period` minutes, eased between, so a line wanders instead of buzzing. */
function smooth(seed: number, minute: number, period: number): number {
  const x = minute / period;
  const i = Math.floor(x);
  const f = x - i;
  const a = noise(seed * 7919 + i);
  const b = noise(seed * 7919 + i + 1);
  return a + (b - a) * (f * f * (3 - 2 * f));
}

/** A traffic burst every few hours, at a different minute and size each time: fast ramp, slow tail. 0..1. */
function burst(minuteIndex: number, seed: number): number {
  const slot = Math.floor(minuteIndex / 420);
  const start = slot * 420 + Math.floor(noise(slot * 13 + seed) * 300);
  const length = 10 + Math.floor(noise(slot * 17 + seed) * 25);
  const peak = 0.35 + noise(slot * 19 + seed) * 0.65;
  const age = minuteIndex - start;
  if (age < 0) return 0;
  if (age < length) return peak * Math.min(1, (age + 1) / 4);
  return peak * Math.exp(-(age - length) / 9);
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
  // Busier on weekdays, and no two days quite alike. Day 0 of the epoch was a Thursday.
  const weekend = (dayIndex + 3) % 7 >= 5 ? 0.7 : 1;
  const load = dayShape(minuteOfDay) * weekend * (0.8 + 0.4 * noise(dayIndex * 5 + 99));
  const surge = burst(minuteIndex, 3);
  const n = (series: number) => noise(minuteIndex * 31 + series);
  const wander = (series: number, period: number) => smooth(series, minuteIndex, period);
  const rows: DemoRow[] = [];
  const add = (
    resource: string,
    subResource: string | null,
    name: string,
    value: number,
    unit: string,
  ) => rows.push({ time, resource, subResource, name, value, unit });

  const cpu = clamp(
    9 + load * 30 + wander(1, 47) * 14 + wander(2, 9) * 6 + surge * 38 + n(1) * 3,
    1,
    99,
  );
  const totalMiB = 8192;
  // Memory creeps up through the day and drops when the day's deploy restarts things.
  const usedMiB =
    3000 + (minuteOfDay / 1440) * 700 + load * 250 + wander(4, 180) * 150 + surge * 160 + n(2) * 20;
  add(DEMO_HOST, null, 'cpu.usage', round(cpu), 'percent');
  add(DEMO_HOST, null, 'cpu.load1', round(cpu / 50 + wander(7, 6) * 0.25, 2), 'count');
  add(DEMO_HOST, null, 'memory.total', totalMiB, 'MiB');
  add(DEMO_HOST, null, 'memory.used', round(usedMiB, 0), 'MiB');
  add(DEMO_HOST, null, 'memory.available', round(totalMiB - usedMiB, 0), 'MiB');
  // A slow climb that resets weekly, so the disk chart has a trend to read.
  const diskPercent = 41 + ((minuteIndex % 10080) / 10080) * 9;
  add(DEMO_HOST, null, 'disk.root.usedPercent', round(diskPercent), 'percent');
  add(
    DEMO_HOST,
    null,
    'network.rx',
    round(40000 + load * 200000 + surge * 260000 + wander(5, 25) * 60000 + n(4) * 8000, 0),
    'bytes/s',
  );
  add(
    DEMO_HOST,
    null,
    'network.tx',
    round(25000 + load * 140000 + surge * 170000 + wander(6, 31) * 40000 + n(5) * 6000, 0),
    'bytes/s',
  );

  CONTAINERS.forEach((name, i) => {
    const sub = `container:${name}`;
    const weight = [1, 0.6, 0.8][i]!;
    add(
      DEMO_HOST,
      sub,
      'container.cpu',
      round(
        clamp(
          2 + load * 16 * weight + surge * 30 * weight + wander(10 + i, 13) * 6 + n(10 + i) * 2,
          0,
          99,
        ),
      ),
      'percent',
    );
    add(
      DEMO_HOST,
      sub,
      'container.memory.used',
      round(
        [420, 180, 900][i]! + load * 40 + wander(20 + i, 120) * 40 + surge * 25 + n(20 + i) * 4,
        0,
      ),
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
        round(
          [95, 48, 7][i]! +
            load * [45, 22, 3][i]! +
            surge * [90, 40, 4][i]! +
            wander(30 + i, 17) * [30, 12, 2][i]! +
            n(30 + i) * [8, 4, 1][i]!,
          0,
        ),
        'ms',
      );
    }
  });
  return rows;
}
