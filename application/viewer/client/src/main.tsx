import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import App from './App.tsx';
import NotFoundRoute from './routes/not-found.tsx';
import RootRoute from './routes/root.tsx';
import { SkipLink } from './components/skip-link.tsx';
import { DEMO } from './lib/demo.ts';
import { initTheme } from './lib/theme.ts';
import { UpdateNotice } from './components/update-notice.tsx';
import { PageSpinner } from './components/page-spinner.tsx';
import './styles/index.css';

// Measured: one 758 kB bundle (231 kB compressed) held the charts and the code highlighter for every visitor, so the
// landing page paid for screens it never shows. The project screens load when first opened.
const AboutRoute = lazy(() => import('./routes/about.tsx'));
const AssistantRoute = lazy(() => import('./routes/assistant.tsx'));
const ProjectMetricsRoute = lazy(() => import('./routes/project-metrics.tsx'));
const ProjectSettingsRoute = lazy(() => import('./routes/project-settings.tsx'));
const ProjectStatusRoute = lazy(() => import('./routes/project-status.tsx'));

// Before the first render, so a saved choice is applied before anything paints.
initTheme();

const root = document.getElementById('root');
if (!root) throw new Error('index.html is missing #root.');

createRoot(root).render(
  <StrictMode>
    <SkipLink />
    <UpdateNotice />
    <BrowserRouter {...(DEMO ? { basename: '/demo' } : {})}>
      <Suspense fallback={<PageSpinner />}>
        <Routes>
          {/* `App` is the layout route: it owns the one `/api/v1/me` check and
            the footer, and hands both down to whichever screen below matches
            (`Outlet context`). `BrowserRouter`, not hash routing, because
            `static-frontend.ts` already falls back to `index.html` for any
            path Express does not otherwise own. */}
          <Route element={<App />}>
            <Route index element={<RootRoute />} />
            <Route path="about" element={<AboutRoute />} />
            <Route path="assistant" element={<AssistantRoute />} />
            <Route path="projects/:projectId" element={<ProjectMetricsRoute />} />
            <Route path="projects/:projectId/status" element={<ProjectStatusRoute />} />
            <Route path="projects/:projectId/settings" element={<ProjectSettingsRoute />} />
            <Route path="*" element={<NotFoundRoute />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
