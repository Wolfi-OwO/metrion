import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

const read = (): number =>
  parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

/** How far the root type is scaled up (very large screens), for the parts that are drawn in pixels. */
export function useRootScale(): number {
  return useSyncExternalStore(subscribe, read, () => 1);
}
