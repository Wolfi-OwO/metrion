import { useEffect } from 'react';
import { fetchProjectStatus, fetchStatusEvents, type StatusEvent } from '../api/client.ts';
import type { ApplicationStatus, Project } from '../api/client.ts';
import { useLoader } from './use-loader.ts';
import { useRefreshTick } from './use-refresh-tick.ts';

/** The API's ceiling; past it the older part of the window is drawn as unknown. */
export const EVENT_LIMIT = 200;
/** Two requests per group, so the panel starts with the groups that need attention most and grows on demand. */
export const HISTORY_GROUPS = 6;
export const HISTORY_MS = 24 * 60 * 60 * 1000;

export interface GroupHistory {
  readonly project: Project;
  readonly applications: readonly ApplicationStatus[];
  readonly events: readonly StatusEvent[];
  readonly until: number;
}

export function useHistory(projects: readonly Project[], limit = HISTORY_GROUPS) {
  const shown = projects.slice(0, limit);
  // Keyed on which groups, not their order: a refresh re-sorts the list and must not blank the panel.
  const key = shown
    .map((p) => p.id)
    .sort()
    .join(',');
  const loader = useLoader(`history/${key}`, (signal) =>
    Promise.all(
      shown.map(async (project): Promise<GroupHistory> => {
        const [applications, events] = await Promise.all([
          fetchProjectStatus(project.id, signal),
          fetchStatusEvents(project.id, signal, EVENT_LIMIT),
        ]);
        return { project, applications, events, until: Date.now() };
      }),
    ),
  );
  const tick = useRefreshTick();
  useEffect(() => {
    if (tick > 0) loader.reload();
  }, [tick, loader.reload]);
  return loader;
}
