import { useState } from 'react';
import type { Project } from '../api/client.ts';
import { HISTORY_GROUPS, useHistory } from '../lib/use-history.ts';
import { Ghost } from './ghost.tsx';
import { Button } from './states.tsx';
import { StatusTimeline } from './status-timeline.tsx';

/**
 * The history of `projects`, loaded once for all of them. `visible` narrows what is drawn (the dashboard filter)
 * without asking the server again.
 */
export function HistoryPanel({
  projects,
  visible,
  linked = false,
}: {
  projects: readonly Project[];
  visible?: ReadonlySet<string>;
  linked?: boolean;
}) {
  const [limit, setLimit] = useState(HISTORY_GROUPS);
  const history = useHistory(projects, limit);

  if (!history.data) {
    if (history.phase === 'error') {
      return (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-label text-ink-2">
          The last 24 hours could not be loaded.
          <Button variant="quiet" onClick={history.reload}>
            Retry
          </Button>
        </div>
      );
    }
    return (
      <div aria-hidden="true" className="space-y-3">
        <Ghost className="h-6 w-40" />
        <Ghost className="h-40 w-full" />
      </div>
    );
  }

  // A group with no applications has no line to draw.
  const groups = history.data.filter(
    (group) => group.applications.length > 0 && (!visible || visible.has(group.project.id)),
  );
  return (
    <>
      {groups.length > 0 && <StatusTimeline groups={groups} linked={linked} />}
      {projects.length > limit && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-ink-3">
          History covers {limit} of {projects.length} groups with applications, those needing
          attention first.
          <Button variant="quiet" onClick={() => setLimit(limit + HISTORY_GROUPS)}>
            Show {Math.min(HISTORY_GROUPS, projects.length - limit)} more
          </Button>
        </div>
      )}
    </>
  );
}
