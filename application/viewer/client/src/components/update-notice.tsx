import { useEffect, useState } from 'react';
import { Button } from './states.tsx';

/**
 * Registers the service worker and says so when a newer build is waiting, so an open or installed app cannot
 * stay on an old one without the visitor knowing.
 */
export function UpdateNotice() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;

    const watch = (worker: ServiceWorker | null) => {
      if (!worker) return;
      const check = () => {
        // With no controller this is the first install, not an update.
        if (worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(worker);
      };
      worker.addEventListener('statechange', check);
      check();
    };
    navigator.serviceWorker
      .register('/sw.js')
      .then((found) => {
        registration = found;
        watch(found.waiting);
        watch(found.installing);
        found.addEventListener('updatefound', () => watch(found.installing));
      })
      // A browser that refuses the worker (private mode, blocked storage) still has a working app.
      .catch(() => {});

    // An installed app is rarely reloaded, so look for a new build whenever it comes back into view.
    const look = () => {
      if (document.visibilityState === 'visible') void registration?.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);

  function apply() {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    });
    waiting?.postMessage('skip-waiting');
  }

  if (!waiting) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-16 z-50 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-surface border border-line-strong bg-raised px-4 py-2"
    >
      <p className="text-label text-ink">A new version is ready.</p>
      <Button variant="primary" onClick={apply}>
        Reload
      </Button>
    </div>
  );
}
