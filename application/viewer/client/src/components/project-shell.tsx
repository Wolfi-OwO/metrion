import type { ReactNode } from 'react';
import { Link, Navigate, NavLink, useLocation } from 'react-router-dom';
import { useTitle } from '../lib/use-title.ts';
import type { Project } from '../api/client.ts';
import type { AuthState } from '../lib/use-auth.ts';
import type { ProjectLookup } from '../lib/use-projects.ts';
import { AccountBar } from './account-bar.tsx';
import { Body, ErrorState, Heading, LoadingState, Panel } from './states.tsx';

const TABS = [
  { label: 'Overview', to: '', end: true },
  { label: 'Status', to: '/status', end: false },
  { label: 'Settings', to: '/settings', end: false },
] as const;

/**
 * The AccountBar, breadcrumb and section tabs every project screen wraps its
 * content in. The Status and Settings screens used to render without any of
 * it once their data had loaded - `ProjectShell` drew the header only for its
 * own loading/error/not-found branches - which left a signed-in visitor on
 * those two screens with no logo, no way back and no sign-out. The header now
 * lives here, keyed on the URL's project id, so it is identical in every
 * phase and never flickers between them.
 *
 * `children` is the metrics screen's data toolbar; it sits inside the same
 * sticky block so the tabs and the controls scroll away together.
 */
export function ProjectHeader({
  email,
  demo = false,
  onSignedOut,
  projectId,
  projectName,
  sticky = false,
  children,
}: {
  email: string;
  demo?: boolean;
  onSignedOut: () => void;
  projectId: string;
  projectName: string | null;
  sticky?: boolean;
  children?: ReactNode;
}) {
  return (
    <header
      className={`border-b border-line bg-surface${sticky ? ' md:sticky md:top-0 md:z-(--z-sticky) short:static' : ''}`}
    >
      <AccountBar email={email} demo={demo} onSignedOut={onSignedOut}>
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-x-2 text-label text-ink-2"
        >
          <Link
            to="/"
            className="inline-flex min-h-11 min-w-11 items-center transition-colors duration-(--duration-fast) hover:text-ink max-sm:hidden fine:min-h-0 fine:min-w-0"
          >
            Groups
          </Link>
          {/* Hidden with the link on a phone: the wordmark already goes home, and with both
              shown the project name was cut to "D…" by the controls on the right. */}
          <span aria-hidden="true" className="max-sm:hidden">
            /
          </span>
          <span className="truncate text-ink">{projectName ?? '…'}</span>
        </nav>
      </AccountBar>
      {demo && (
        <p className="page border-t border-line py-2 text-label text-ink-3">
          Made-up data from a simulated server, updated every minute. Read-only.{' '}
          <a
            href="https://github.com/Wolfi-OwO/metrion"
            className="text-accent underline-offset-2 hover:underline"
          >
            Run it yourself
          </a>
          .
        </p>
      )}
      <nav aria-label="Group sections" className="page flex gap-x-6">
        {TABS.filter((tab) => !(demo && tab.label === 'Settings')).map((tab) => (
          <NavLink
            key={tab.label}
            to={`/projects/${encodeURIComponent(projectId)}${tab.to}`}
            end={tab.end}
            className={({ isActive }) =>
              `-mb-px flex min-h-11 min-w-11 items-center justify-center border-b-2 text-label font-medium transition-colors duration-(--duration-fast) ${
                isActive ? 'border-accent text-ink' : 'border-transparent text-ink-2 hover:text-ink'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
        {!demo && (
          <Link
            to="/assistant"
            className="ml-auto flex min-h-11 items-center text-label text-ink-2 transition-colors duration-(--duration-fast) hover:text-ink"
          >
            Assistant
          </Link>
        )}
      </nav>
      {children}
    </header>
  );
}

/**
 * What was copy-pasted three times across `project-metrics.tsx`,
 * `project-settings.tsx` and `project-status.tsx`: the signed-out redirect
 * guard, the header, and the four lookup branches (error, loading/waking,
 * not-found, ready). Each route now supplies only its own breadcrumb tail
 * and its ready-state body via `children`.
 */
export function ProjectShell({
  auth,
  lookup,
  projectId,
  ownsHeader = false,
  children,
}: {
  auth: AuthState;
  lookup: ProjectLookup;
  projectId: string;
  /** The metrics screen renders its own header because its data toolbar
   * lives inside it; every other screen gets the plain one from here. */
  ownsHeader?: boolean;
  children: (project: Project, email: string, onSignedOut: () => void, demo: boolean) => ReactNode;
}) {
  const { pathname } = useLocation();
  const section = TABS.find((tab) => tab.to !== '' && pathname.endsWith(tab.to)) ?? TABS[0];
  useTitle(lookup.project ? `${section.label}: ${lookup.project.name}` : section.label);

  // Reachable only from a signed-in screen's own links, but a bookmarked or
  // hand-typed URL can still land here signed out - back to the root, which
  // resolves to the landing page for that visitor rather than a 401 behind a
  // chart nothing will ever load into.
  if (auth.status === 'signed-out') return <Navigate to="/" replace />;

  const email = auth.user?.email ?? '';
  const demo = auth.user?.demo ?? false;
  if (auth.status === 'error' && auth.error) {
    return (
      <main id="main" tabIndex={-1} className="flex-1">
        <ErrorState error={auth.error} onRetry={auth.refresh} what="account" />
      </main>
    );
  }

  const header = (
    <ProjectHeader
      email={email}
      demo={demo}
      onSignedOut={auth.refresh}
      projectId={projectId}
      projectName={lookup.project?.name ?? (lookup.phase === 'ready' ? 'Not found' : null)}
    />
  );

  if (lookup.phase === 'error' && lookup.error) {
    return (
      <>
        {header}
        <main id="main" tabIndex={-1} className="flex-1">
          <ErrorState error={lookup.error} onRetry={lookup.reload} />
        </main>
      </>
    );
  }

  if (lookup.phase === 'loading' || lookup.phase === 'waking') {
    return (
      <>
        {header}
        <main id="main" tabIndex={-1} className="flex-1">
          <LoadingState waking={lookup.phase === 'waking'} seconds={lookup.elapsedSeconds} />
        </main>
      </>
    );
  }

  if (!lookup.project) {
    return (
      <>
        {header}
        <main id="main" tabIndex={-1} className="flex-1">
          <Panel>
            <Heading>Group not found</Heading>
            <Body>
              It may have been removed, or it belongs to a different account.{' '}
              <Link to="/" className="text-accent hover:underline">
                Back to your groups
              </Link>
              .
            </Body>
          </Panel>
        </main>
      </>
    );
  }

  if (ownsHeader) return <>{children(lookup.project, email, auth.refresh, demo)}</>;
  return (
    <>
      {header}
      {children(lookup.project, email, auth.refresh, demo)}
    </>
  );
}
