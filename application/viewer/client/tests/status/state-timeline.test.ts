import assert from 'node:assert/strict';
import test from 'node:test';
import type { StatusEvent, ThresholdStatusEntry } from '../../src/api/client.ts';
import { knownSince, stateAt, stateTimeline } from '../../src/lib/state-timeline.ts';

const iso = (ms: number) => new Date(ms).toISOString();

const threshold = (
  state: ThresholdStatusEntry['state'],
  since = 0,
  id = 't1',
): ThresholdStatusEntry => ({
  id,
  metricName: 'cpu',
  state,
  reason: 'threshold',
  value: 1,
  since: iso(since),
});

const event = (at: number, fromState: string, toState: string, id = 't1'): StatusEvent => ({
  id: `${id}-${at}`,
  applicationId: 'a',
  thresholdId: id,
  metricName: 'cpu',
  fromState,
  toState,
  value: 1,
  at: iso(at),
});

test('no thresholds is unknown, never ok', () => {
  assert.deepEqual(stateTimeline([], [], 0, 100), [{ from: 0, to: 100, state: 'unknown' }]);
});

test('a threshold without events reads unknown before its since', () => {
  assert.deepEqual(stateTimeline([threshold('ok', 40)], [], 0, 100), [
    { from: 0, to: 40, state: 'unknown' },
    { from: 40, to: 100, state: 'ok' },
  ]);
});

test('an incident that closed and one still open', () => {
  const events = [
    event(20, 'ok', 'warning'),
    event(30, 'warning', 'ok'),
    event(70, 'ok', 'critical'),
  ];
  assert.deepEqual(
    stateTimeline([threshold('critical', 70)], events, 0, 100).map((s) => [s.from, s.state]),
    [
      [0, 'ok'],
      [20, 'warning'],
      [30, 'ok'],
      [70, 'critical'],
    ],
  );
});

test('several thresholds give the worst of them', () => {
  const merged = stateTimeline(
    [threshold('ok'), threshold('critical', 50, 't2')],
    [event(10, 'ok', 'warning'), event(60, 'warning', 'ok'), event(50, 'ok', 'critical', 't2')],
    0,
    100,
  );
  assert.equal(stateAt(merged, 5), 'ok');
  assert.equal(stateAt(merged, 20), 'warning');
  assert.equal(stateAt(merged, 55), 'critical');
  assert.equal(stateAt(merged, 100), 'critical');
});

test('a full page of events leaves what is older unknown', () => {
  const events = [event(80, 'warning', 'ok'), event(60, 'ok', 'warning')];
  const known = knownSince(events, 2, 0);
  assert.equal(known, 60);
  assert.equal(stateAt(stateTimeline([threshold('ok')], events, 0, 100, known), 30), 'unknown');
  assert.equal(knownSince(events, 200, 0), 0);
});
