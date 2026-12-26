// SQLSTATEs that mean "not now", not "this request is wrong": no free connection slot, the server starting or
// shutting down, and a statement cancelled by the statement timeout.
const BUSY_SQLSTATES = new Set(['53300', '57P01', '57P02', '57P03', '57014']);
const BUSY_CODES = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT']);
// pg-pool and pg raise these without any code.
const BUSY_MESSAGE = /timeout exceeded when trying to connect|Connection terminated/;

/** True when a database call failed because the database is full or unreachable: answer 503 and let the caller retry. */
export function isDatabaseBusy(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: unknown }).code;
  if (typeof code === 'string' && (BUSY_SQLSTATES.has(code) || BUSY_CODES.has(code))) return true;
  return BUSY_MESSAGE.test(error.message);
}
