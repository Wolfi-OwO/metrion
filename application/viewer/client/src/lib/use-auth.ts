import { useCallback, useEffect, useState } from 'react';
import { ApiError, fetchMe, type MeResponse } from '../api/client.ts';

/**
 * The one `/api/v1/me` check every screen reads from, via `App.tsx`'s
 * `<Outlet context={auth} />` - one request per page load, not one per
 * route, and one place that decides "signed in" so a route never has to
 * re-derive it from a session cookie it cannot read anyway (httpOnly).
 */
export type AuthStatus = 'loading' | 'signed-in' | 'signed-out' | 'error';

export interface AuthState {
  readonly status: AuthStatus;
  readonly user: MeResponse | null;
  /** Why the session check failed; `null` unless `status` is `'error'`. */
  readonly error: ApiError | null;
  readonly refresh: () => void;
}

export function useAuth(): AuthState {
  const [state, setState] = useState<Omit<AuthState, 'refresh'>>({
    status: 'loading',
    user: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((current) => ({ ...current, status: 'loading' }));

    fetchMe(controller.signal)
      .then((user) => {
        if (controller.signal.aborted) return;
        setState({ status: user ? 'signed-in' : 'signed-out', user, error: null });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        // A dropped connection, a 5xx or the rate limit says nothing about the session. Reading it as
        // signed out sent a signed-in visitor to the sign-in page and lost the address they were on.
        // A 503 here is a passing outage, not the "store is not configured" the data screens mean by it.
        const error =
          cause instanceof ApiError && cause.status !== 503
            ? cause
            : new ApiError(null, 'No answer.');
        setState({ status: 'error', user: null, error });
      });

    return () => controller.abort();
  }, [attempt]);

  const refresh = useCallback(() => setAttempt((value) => value + 1), []);

  return { ...state, refresh };
}
