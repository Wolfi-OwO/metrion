import type { RequestHandler } from 'express';
import { readSessionCookie, resolveSessionUserId } from '../auth/session.js';
import { getPool } from '../lib/db.js';
import { ForbiddenError } from './error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** The two writes a demo visitor needs: signing in and signing out. */
const ALLOWED_PATHS = new Set(['/auth/demo', '/auth/logout']);

/**
 * One guard for every write, mounted before any router like `sameOrigin`, so a
 * route added later is read-only for the demo without opting in. It sits in
 * front of the handlers rather than inside them because the alternative, a
 * check in each handler, is exactly the kind that gets forgotten on the next
 * endpoint. Anonymous requests pass untouched; their own 401 comes later.
 */
export const demoReadOnly: RequestHandler = async (req, _res, next) => {
  try {
    if (SAFE_METHODS.has(req.method) || ALLOWED_PATHS.has(req.path)) {
      next();
      return;
    }
    const sessionId = readSessionCookie(req);
    const userId = sessionId ? await resolveSessionUserId(sessionId) : null;
    if (!userId) {
      next();
      return;
    }
    const { rows } = await getPool().query<{ is_demo: boolean }>(
      'SELECT is_demo FROM users WHERE id = $1',
      [userId],
    );
    next(rows[0]?.is_demo ? new ForbiddenError('The demo is read-only.') : undefined);
  } catch (err) {
    next(err);
  }
};
