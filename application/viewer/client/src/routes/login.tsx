import { Link } from 'react-router-dom';
import { PublicHeader } from '../components/public-header.tsx';
import { buttonClassName } from '../components/states.tsx';
import { TimeAxisPreview } from '../components/time-axis-preview.tsx';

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

const DOC_LINK = 'inline-flex min-h-11 items-center px-2 text-label font-medium';

/**
 * The signed-out root: a plain sign-in screen that fits one phone screen. Everything that explains the product lives
 * on `/about`.
 */
export default function LoginRoute() {
  return (
    <>
      <PublicHeader>
        <span className="font-mono text-meta text-ink-3">v{__APP_VERSION__}</span>
      </PublicHeader>

      {/* One column on a phone. On a wide screen two full-height halves, the product on the left, so the window is
          filled and not a narrow strip of form in the dark. */}
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 flex-col lg:grid lg:grid-cols-2 tv:grid tv:grid-cols-2"
      >
        <div className="page flex flex-1 flex-col justify-center py-4 sm:py-8 lg:order-2 tv:order-2 tv:py-3 short:py-3">
          <div className="rise mx-auto w-full max-w-sm short:landscape:grid short:landscape:max-w-2xl short:landscape:grid-cols-2 short:landscape:items-center short:landscape:gap-x-8">
            <div>
              <h1 className="text-page font-semibold tracking-tight text-ink">
                Sign in to metrion
              </h1>
              <p className="mt-1 text-label text-ink-2 lg:hidden tv:hidden">
                One shared time axis for every server you run.
              </p>

              {/* Real navigations to `GET /auth/:provider`, which redirects to the provider, so plain anchors. */}
              <p className="mt-3 hidden text-label text-ink-2 tv:block" aria-hidden="true">
                Continue with
              </p>
              <div
                className="mt-4 grid gap-2 tv:mt-2 tv:grid-cols-3"
                role="group"
                aria-label="Continue with"
              >
                {PROVIDERS.map((provider) => (
                  <a
                    key={provider.id}
                    href={`/auth/${provider.id}`}
                    rel="nofollow"
                    className="flex min-h-11 items-center justify-center gap-3 rounded-control border border-line-strong bg-raised px-4 text-body font-medium text-ink transition-colors hover:border-control tv:min-h-14 tv:flex-col tv:gap-1 tv:px-1 tv:text-label"
                  >
                    <ProviderIcon id={provider.id} />
                    <span>
                      <span className="tv:sr-only">Continue with </span>
                      {provider.label}
                    </span>
                  </a>
                ))}
              </div>
              <p className="mt-2 text-label text-ink-3">Signing in creates your account.</p>
            </div>
            <div className="mt-4 border-t border-line pt-4 short:landscape:mt-0 short:landscape:border-t-0 short:landscape:pt-0">
              <a href="/demo" className={`${buttonClassName('primary')} w-full`}>
                Try the demo
              </a>
              <p className="mt-2 text-center text-label text-ink-3">
                No account. Read-only sample data.
              </p>
              <nav aria-label="About metrion" className="mt-1 flex justify-center gap-4">
                <Link to="/about" className={DOC_LINK}>
                  Docs
                </Link>
                <a href="https://github.com/Wolfi-OwO/metrion#getting-started" className={DOC_LINK}>
                  Run it locally
                </a>
              </nav>
            </div>
          </div>
        </div>

        <div className="hidden justify-center px-6 py-4 md:flex lg:order-1 lg:items-center lg:border-r lg:border-line lg:bg-surface lg:px-12 short:hidden tv:order-1 tv:flex tv:items-center tv:border-r tv:border-line tv:bg-surface">
          <div className="rise w-full max-w-md [--rise-order:2] lg:max-w-2xl">
            <p className="text-display font-semibold tracking-tight text-balance text-ink max-lg:sr-only tv:not-sr-only">
              One shared time axis for every server you run.
            </p>
            <p className="mt-3 mb-5 max-w-prose text-body text-ink-2 max-lg:hidden tv:block">
              CPU, memory, disk, network and container metrics, once a minute, read against the same
              clock.
            </p>
            <TimeAxisPreview className="[@media(max-height:40rem)]:hidden" />
          </div>
        </div>
      </main>
    </>
  );
}
