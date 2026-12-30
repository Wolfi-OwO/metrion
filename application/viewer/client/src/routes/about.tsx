import { useTitle } from '../lib/use-title.ts';
import { Link } from 'react-router-dom';
import { CodeSnippet } from '../components/code-snippet.tsx';
import { PublicHeader } from '../components/public-header.tsx';
import { TimeAxisPreview } from '../components/time-axis-preview.tsx';
import { buttonClassName } from '../components/states.tsx';

/**
 * `/about`, reached from the sign-in screen's "Docs". A quiet, technical product page rather than a
 * marketing hero: this tool's own audience reads a curl command faster than
 * a tagline, so the quickstart snippet - not an illustration - is the
 * page's proof. The shared-time-axis preview in the hero is the one
 * exception, and it earns its place the same way: it is a real rendering of
 * the product's own pitch (three metrics, one clock), not stock art.
 */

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

export default function AboutRoute() {
  useTitle('About');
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
                <p className="text-label text-ink-3">
                  Signing in creates your account. Then: a group, an API key, one curl.{' '}
                  <Link
                    to="/"
                    className="relative font-medium text-ink underline pointer-coarse:after:absolute pointer-coarse:after:-inset-3"
                  >
                    Sign in
                  </Link>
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
