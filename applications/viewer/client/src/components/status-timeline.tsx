import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { knownSince, stateAt, stateTimeline, type CellState } from '../lib/state-timeline.ts';
import { EVENT_LIMIT, HISTORY_MS, type GroupHistory } from '../lib/use-history.ts';

/* Severity is told by height as well as colour, so it survives a greyscale screen and a colour-blind reader. */
const MARK: Record<CellState, string> = {
  ok: 'h-1 bg-status-ok/55',
  warning: 'h-2.5 bg-status-warning',
  critical: 'h-4 bg-status-critical',
  unknown: 'h-px bg-line-strong',
};
const WORD: Record<CellState, string> = {
  ok: 'ok',
  warning: 'warning',
  critical: 'critical',
  unknown: 'no record',
};
const TONE: Record<CellState, string> = {
  ok: 'text-ink-2',
  warning: 'text-text-caution',
  critical: 'text-text-danger',
  unknown: 'text-ink-3',
};
const STEPS = 288;

const clock = (at: number): string =>
  new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/* Name and reading share a line above the track on a phone; from `md` the three sit side by side. */
const ROW =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 md:grid-cols-[12rem_minmax(0,1fr)_6rem]';
const TRACK = 'relative col-span-2 h-4 md:order-none md:col-span-1';

/** Every application's own-threshold state over the last 24 hours, on one clock with one cursor. */
export function StatusTimeline({
  groups,
  linked = false,
}: {
  groups: readonly GroupHistory[];
  linked?: boolean;
}) {
  const until = Math.max(...groups.map((g) => g.until));
  const since = until - HISTORY_MS;
  // `null` follows the present; a number is a moment the reader chose.
  const [step, setStep] = useState<number | null>(null);
  const fingerFrom = useRef(0);
  const ratio = step === null ? 1 : step / STEPS;
  const at = since + ratio * HISTORY_MS;

  const scrub = (event: React.MouseEvent<HTMLDivElement>) => {
    const track = event.currentTarget.querySelector('[data-track]')?.getBoundingClientRect();
    // A tap on a name or a reading is not a moment on the clock.
    if (!track || event.clientX < track.left - 8 || event.clientX > track.right + 8) return;
    const next = Math.min(1, Math.max(0, (event.clientX - track.left) / track.width));
    setStep(Math.round(next * STEPS));
  };

  return (
    <section aria-labelledby="history-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="history-heading" className="text-heading font-semibold tracking-tight text-ink">
          Last 24 hours
        </h2>
        <p className="font-mono text-label text-ink-2 tabular-nums">
          {step === null ? 'Now' : clock(at)}
          {step !== null && (
            <button
              type="button"
              onClick={() => setStep(null)}
              className="ml-3 inline-flex min-h-11 items-center text-accent underline-offset-2 hover:underline fine:min-h-6"
            >
              Back to now
            </button>
          )}
        </p>
      </div>
      <p className="mt-1 mb-4 max-w-prose text-label text-ink-3">
        Each line is an application&rsquo;s own thresholds. Taller and warmer is worse; drag across
        to read one moment for all of them.
      </p>
      <input
        type="range"
        min={0}
        max={STEPS}
        value={step ?? STEPS}
        onChange={(event) => setStep(Number(event.target.value))}
        aria-label="Moment read from every timeline"
        aria-valuetext={clock(at)}
        className="peer sr-only"
      />
      <div
        onClick={scrub}
        onPointerDown={(event) => (fingerFrom.current = event.clientX)}
        onPointerMove={(event) => {
          // A mouse needs its button down; a finger has to travel sideways, or scrolling would move the clock.
          if (event.pointerType === 'touch') {
            if (Math.abs(event.clientX - fingerFrom.current) > 8) scrub(event);
          } else if (event.buttons === 1) scrub(event);
        }}
        className="cursor-ew-resize touch-pan-y select-none rounded-surface border border-line bg-surface px-4 py-3 peer-focus-visible:outline-2 peer-focus-visible:outline-accent"
      >
        {groups.map(({ project, applications, events, until: end }) => {
          const known = knownSince(events, EVENT_LIMIT, since);
          return (
            <div key={project.id} data-group className="border-t border-line py-3 first:border-t-0">
              {linked && (
                <h3 className="mb-2 text-label font-semibold text-ink">
                  <Link
                    to={`/projects/${project.id}/status`}
                    onClick={(event) => event.stopPropagation()}
                    className="inline-flex min-h-11 min-w-11 items-center hover:underline fine:min-h-6"
                  >
                    {project.name}
                  </Link>
                </h3>
              )}
              <ul className="space-y-2">
                {applications.map((app) => {
                  const segments = stateTimeline(
                    app.thresholds,
                    events.filter((event) => event.applicationId === app.id),
                    since,
                    Math.max(end, until),
                    known,
                  );
                  const state = stateAt(segments, at);
                  return (
                    <li key={app.id} className={ROW}>
                      <span className="truncate text-label text-ink-2">
                        {app.displayName ?? app.key}
                      </span>
                      <span
                        className={`text-right font-mono text-meta md:order-last ${TONE[state]}`}
                      >
                        {app.thresholds.length === 0 ? 'no threshold' : WORD[state]}
                      </span>
                      <div data-track className={TRACK} aria-hidden="true">
                        {segments.map((segment) => (
                          <span
                            key={segment.from}
                            className={`absolute top-1/2 -translate-y-1/2 ${MARK[segment.state]}`}
                            // A two-minute outage is under a pixel on a phone: keep it visible, and inside the track.
                            style={{
                              left: `min(${((segment.from - since) / HISTORY_MS) * 100}%, calc(100% - 3px))`,
                              width: `${((segment.to - segment.from) / HISTORY_MS) * 100}%`,
                              minWidth: MARK[segment.state].includes('status') ? 3 : undefined,
                            }}
                          />
                        ))}
                        {step !== null && (
                          <span
                            className="absolute -inset-y-1 w-px bg-ink"
                            style={{ left: `${ratio * 100}%` }}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <div className={ROW} aria-hidden="true">
          <span className="hidden md:block" />
          <span className="hidden md:order-last md:block" />
          <div className="col-span-2 flex justify-between font-mono text-meta text-ink-3 tabular-nums md:col-span-1">
            {[0, 0.25, 0.5, 0.75].map((part) => (
              <span key={part}>{clock(since + part * HISTORY_MS)}</span>
            ))}
            <span>now</span>
          </div>
        </div>
      </div>
    </section>
  );
}
