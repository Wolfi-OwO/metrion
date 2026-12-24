import { CodeSnippet } from '../components/code-snippet.tsx';
import { PublicHeader } from '../components/public-header.tsx';
import { TimeAxisPreview } from '../components/time-axis-preview.tsx';
import { buttonClassName } from '../components/states.tsx';

/**
 * The signed-out root. A quiet, technical product page rather than a
 * marketing hero: this tool's own audience reads a curl command faster than
 * a tagline, so the quickstart snippet - not an illustration - is the
 * page's proof. The shared-time-axis preview in the hero is the one
 * exception, and it earns its place the same way: it is a real rendering of
 * the product's own pitch (three metrics, one clock), not stock art.
 */

const PROVIDERS: ReadonlyArray<{ readonly id: string; readonly label: string }> = [
  { id: 'google', label: 'Google' },
  { id: 'microsoft', label: 'Microsoft' },
  { id: 'github', label: 'GitHub' },
];

/** Official mark colours, unaltered, per each provider's own brand
 * guidelines (Google: full-colour "G" on a neutral surface; Microsoft: the
 * four-colour squares mark; GitHub: the single-colour Octocat mark, which is
 * the one of the three explicitly licensed for monochrome reuse). The
 * button chrome around them stays this app's own - one accent colour
 * (`series-1`) on hover, the same language every other control here uses -
 * so three brand hues never compete with each other for attention. */
function ProviderIcon({ id }: { id: string }) {
  switch (id) {
    case 'google':
      return (
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" className="shrink-0">
          <path
            fill="#4285F4"
            d="M19.6 10.23c0-.82-.1-1.42-.25-2.05H10v3.72h5.5c-.15.96-.74 2.31-2.04 3.22v2.45h3.16c1.89-1.73 2.98-4.3 2.98-7.34z"
          />
          <path
            fill="#34A853"
            d="M10 20c2.7 0 4.96-.89 6.62-2.42l-3.16-2.45c-.87.59-2.02.98-3.46.98-2.6 0-4.86-1.75-5.66-4.06H1.32v2.53C2.97 17.77 6.16 20 10 20z"
          />
          <path
            fill="#FBBC05"
            d="M4.34 11.98A5.99 5.99 0 0 1 4 10c0-.68.12-1.34.34-1.98V5.49H1.32A9.99 9.99 0 0 0 0 10c0 1.61.39 3.14 1.32 4.51l3.02-2.53z"
          />
          <path
            fill="#EA4335"
            d="M10 3.96c1.47 0 2.79.51 3.83 1.5l2.87-2.87C14.96.99 12.7 0 10 0 6.16 0 2.97 2.23 1.32 5.49l3.02 2.53C5.14 5.71 7.4 3.96 10 3.96z"
          />
        </svg>
      );
    case 'microsoft':
      return (
        <svg viewBox="0 0 21 21" width="16" height="16" aria-hidden="true" className="shrink-0">
          <rect x="1" y="1" width="9" height="9" fill="#F25022" />
          <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
          <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
          <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
        </svg>
      );
    case 'github':
      return (
        <svg
          viewBox="0 0 16 16"
          width="18"
          height="18"
          aria-hidden="true"
          className="shrink-0 text-ink"
        >
          <path
            fill="currentColor"
            fillRule="evenodd"
            clipRule="evenodd"
            d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"
          />
        </svg>
      );
    default:
      return null;
  }
}

/** Real navigations to `GET /auth/:provider` (`routes/auth.routes.ts`), not
 * fetches - the server answers with a redirect to the provider, so a plain
 * anchor is correct and a click handler would only get in the way. The three
 * providers are equals, so they sit in one row under one sentence instead of
 * three stacked slabs: the decision is "which account", not "which of three
 * big things". */
function SignInButtons() {
  return (
    <div>
      <p className="text-label font-medium text-ink-2" id="sign-in-label">
        Continue with
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-labelledby="sign-in-label">
        {PROVIDERS.map((provider) => (
          <a
            key={provider.id}
            href={`/auth/${provider.id}`}
            rel="nofollow"
            className="flex min-h-11 items-center justify-center gap-3 rounded-control border border-line-strong bg-raised px-4 text-body max-sm:min-h-14 max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:text-label font-medium text-ink transition-colors hover:border-control fine:min-h-10"
          >
            <ProviderIcon id={provider.id} />
            {provider.label}
          </a>
        ))}
      </div>
    </div>
  );
}

/** The demo is a route of this app with bundled data: no sign-in, no session, nothing to fail. */
function TryDemo() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <a href="/demo" className={`${buttonClassName('primary')} max-sm:w-full`}>
        Try the demo
      </a>
      <p className="text-label text-ink-3">
        No account. Sample data from a made-up server, read-only.
      </p>
    </div>
  );
}

export default function LandingRoute() {
  return (
    <>
      <PublicHeader>
        <span className="font-mono text-meta text-ink-3">v{__APP_VERSION__}</span>
      </PublicHeader>

      <main id="main" tabIndex={-1} className="flex-1">
        <section className="border-b border-line">
          {/* Source order is the phone order: the claim and every way in fit on the first screen, then the
              explanation and the demonstration. On a wide screen the demonstration sits beside all of it. */}
          <div className="page grid gap-x-16 py-5 sm:py-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:content-center lg:py-12">
            <h1 className="rise max-w-[20ch] text-display font-semibold tracking-tight text-balance text-ink lg:col-start-1 lg:row-start-1 lg:self-end">
              One shared time axis for every server you run.
            </h1>

            <div className="rise mt-5 max-w-lg space-y-5 sm:mt-8 sm:space-y-8 [--rise-order:2] lg:col-start-1 lg:row-start-3 lg:self-start">
              <TryDemo />
              <div>
                <SignInButtons />
                <p className="mt-3 text-label text-ink-3">
                  Signing in creates your account. Then: a group, an API key, one curl.
                </p>
              </div>
            </div>

            <p className="rise mt-8 max-w-prose text-body text-ink-2 [--rise-order:1] lg:col-start-1 lg:row-start-2 lg:mt-6">
              metrion collects CPU, memory, disk, network and per-container metrics once a minute
              and lines every reading up against the same clock, so a CPU spike and a network spike
              read as one instant, not two dashboards you have to cross-reference by hand.
            </p>

            <TimeAxisPreview className="rise mt-8 [--rise-order:3] lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:self-center" />
          </div>
        </section>

        <section>
          <div className="page grid gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
            <div>
              <h2 className="text-heading font-semibold tracking-tight text-ink">
                Send your first metric
              </h2>
              <p className="mt-2 max-w-prose text-body text-ink-2">
                One authenticated POST per minute per host. No agent lock-in: anything that can run
                curl can report. Sign in, create a group, then mint a key from its Settings tab - it
                is shown once.
              </p>
            </div>
            <CodeSnippet />
          </div>
        </section>

        <section className="border-t border-line">
          <div className="page py-12">
            <h2 className="text-heading font-semibold tracking-tight text-ink">Run it yourself</h2>
            <p className="mt-2 max-w-prose text-body text-ink-2">
              It fits on one small server. You need PostgreSQL with the TimescaleDB extension and
              Node 18.19 or newer; the viewer ships as a single Docker image, and the README walks
              through the database, the ingest service and the collector. MIT licensed.
            </p>
            <p className="mt-4">
              <a
                href="https://github.com/Wolfi-OwO/metrion#readme"
                className="inline-flex min-h-11 items-center text-body font-medium text-accent underline-offset-2 hover:underline"
              >
                Setup steps on GitHub
              </a>
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
