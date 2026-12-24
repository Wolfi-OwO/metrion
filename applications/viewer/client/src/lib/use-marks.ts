import type { StatusEvent } from '../api/client.ts';
import { fetchProjectStatus, fetchStatusEvents, fetchThresholds } from '../api/client.ts';
import { EVENT_LIMIT } from './use-history.ts';
import { useLoader } from './use-loader.ts';
import { useRefreshTick } from './use-refresh-tick.ts';
import { useEffect } from 'react';

export interface Mark {
  readonly at: number;
  readonly metricName: string;
  readonly state: StatusEvent['toState'];
}

/** Status changes that belong to the charted resource: its own application's thresholds, same sub-resource. */
export function useMarks(projectId: string, resource?: string, subResource?: string): Mark[] {
  const loader = useLoader(`marks/${projectId}`, (signal) =>
    Promise.all([
      fetchProjectStatus(projectId, signal),
      fetchStatusEvents(projectId, signal, EVENT_LIMIT),
      fetchThresholds(projectId, signal),
    ]),
  );
  const tick = useRefreshTick();
  useEffect(() => {
    if (tick > 0) loader.reload();
  }, [tick, loader.reload]);
  if (!loader.data) return [];
  const [applications, events, thresholds] = loader.data;
  const app = applications.find((a) => a.key === resource);
  if (!app) return [];
  const mine = new Set(
    thresholds
      .filter((t) => t.applicationId === app.id && (t.subResource ?? undefined) === subResource)
      .map((t) => t.id),
  );
  return events
    .filter((e) => mine.has(e.thresholdId))
    .map((e) => ({ at: Date.parse(e.at), metricName: e.metricName, state: e.toState }))
    .sort((a, b) => a.at - b.at);
}
