import type { StatusEvent, ThresholdStatusEntry } from '../api/client.ts';

export type CellState = 'ok' | 'unknown' | 'warning' | 'critical';

export interface Segment {
  readonly from: number;
  readonly to: number;
  readonly state: CellState;
}

const RANK: Record<CellState, number> = { ok: 0, unknown: 1, warning: 2, critical: 3 };

function cellState(wire: string): CellState {
  return wire === 'ok' || wire === 'warning' || wire === 'critical' ? wire : 'unknown';
}

/** One threshold's states across the window, walked backwards from what it reads now. */
function thresholdSegments(
  threshold: ThresholdStatusEntry,
  events: readonly StatusEvent[],
  from: number,
  to: number,
  knownFrom: number,
): Segment[] {
  const own = events
    .filter((event) => event.thresholdId === threshold.id)
    .map((event) => ({ at: Date.parse(event.at), from: event.fromState, to: event.toState }))
    .sort((a, b) => b.at - a.at);
  const out: Segment[] = [];
  let cursor = to;
  let state = cellState(threshold.state);
  for (const event of own) {
    if (event.at >= cursor || event.at < from) continue;
    out.push({ from: event.at, to: cursor, state: cellState(event.to) });
    cursor = event.at;
    state = cellState(event.from);
  }
  // With no transition on record, "since" is all that is known: earlier than that is not ok, it is unknown.
  const floor = own.length === 0 ? Math.max(knownFrom, Date.parse(threshold.since)) : knownFrom;
  const start = Math.min(cursor, Math.max(from, floor));
  if (start < cursor) out.push({ from: start, to: cursor, state });
  if (from < start) out.push({ from, to: start, state: 'unknown' });
  return out.reverse();
}

/**
 * An application's worst own-threshold state at every moment of the window.
 *
 * `knownFrom` is where the event list starts to be complete: the API returns only the newest events, and what
 * lies before the oldest one of a full page cannot be told.
 */
export function stateTimeline(
  thresholds: readonly ThresholdStatusEntry[],
  events: readonly StatusEvent[],
  from: number,
  to: number,
  knownFrom: number = from,
): Segment[] {
  if (thresholds.length === 0) return [{ from, to, state: 'unknown' }];
  const each = thresholds.map((t) => thresholdSegments(t, events, from, to, knownFrom));
  const edges = [...new Set(each.flat().flatMap((s) => [s.from, s.to]))].sort((a, b) => a - b);
  const merged: Segment[] = [];
  for (let i = 0; i + 1 < edges.length; i += 1) {
    const start = edges[i]!;
    const end = edges[i + 1]!;
    let worst: CellState = 'ok';
    for (const segments of each) {
      const state = segments.find((s) => s.from <= start && s.to >= end)?.state ?? 'unknown';
      if (RANK[state] > RANK[worst]) worst = state;
    }
    const last = merged.at(-1);
    if (last && last.state === worst) merged[merged.length - 1] = { ...last, to: end };
    else merged.push({ from: start, to: end, state: worst });
  }
  return merged;
}

export function stateAt(segments: readonly Segment[], at: number): CellState {
  return (segments.find((s) => at >= s.from && at < s.to) ?? segments.at(-1))?.state ?? 'unknown';
}

/** Where the list of `limit` newest events stops being complete. */
export function knownSince(events: readonly StatusEvent[], limit: number, from: number): number {
  if (events.length < limit) return from;
  return Math.max(from, Math.min(...events.map((event) => Date.parse(event.at))));
}
