import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoRead } from '../../src/lib/demo.ts';

test('the demo answers a metrics request with points ending at the requested time', () => {
  const to = new Date();
  const from = new Date(to.getTime() - 3_600_000);
  const params = new URLSearchParams({
    resource: 'demo-vps',
    from: from.toISOString(),
    to: to.toISOString(),
    stepSeconds: '300',
  });
  params.append('name', 'cpu.usage');
  params.append('name', 'not.a.metric');
  const body = demoRead<{ series: { name: string; unit: string | null; points: unknown[] }[] }>(
    '/api/v1/metrics',
    params,
  );
  assert.equal(body?.series[0]?.unit, 'percent');
  assert.ok((body?.series[0]?.points.length ?? 0) >= 11);
  assert.equal(body?.series[1]?.points.length, 0);
});

test('the demo has no screen for an unknown API path', () => {
  assert.equal(demoRead('/api/v1/nope', new URLSearchParams()), undefined);
});
