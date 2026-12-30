import { useEffect } from 'react';

const APP_TITLE = 'metrion: Self-hosted Server and Uptime Monitoring';

/** Names the screen in the tab and to a screen reader; `null` keeps the app's own title. */
export function useTitle(title: string | null): void {
  useEffect(() => {
    document.title = title === null ? APP_TITLE : `${title} · metrion`;
    return () => {
      document.title = APP_TITLE;
    };
  }, [title]);
}
