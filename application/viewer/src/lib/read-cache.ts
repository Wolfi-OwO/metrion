/**
 * A short-lived cache for the dashboard reads, per process. Many people looking at the same project at once cost
 * one query, not one each: callers that arrive while a load is running share its promise, and the answer is kept
 * for `ttlMs` afterwards. The key must name whose data it is (a user id or the project ids), never only the route.
 *
 * A write through this replica clears it (`main.ts`); a write through the other replica, or from ingest and the
 * evaluator, shows up after at most `ttlMs`.
 */
const MAX_ENTRIES = 5_000;

const entries = new Map<string, { expires: number; value: Promise<unknown> }>();

const ttlMs = (): number => Number(process.env['READ_CACHE_TTL_MS'] ?? 3_000);

/** The project summary is the expensive read (about 11 ms of database CPU) and the client asks once a minute. */
export const summaryTtlMs = (): number => Number(process.env['READ_CACHE_TTL_MS'] ?? 10_000);

export function cachedRead<T>(key: string, load: () => Promise<T>, keepMs = ttlMs()): Promise<T> {
  const hit = entries.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as Promise<T>;

  // Insertion order is age order, so the first key is the oldest.
  if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value!);

  const entry = { expires: Infinity, value: load() as Promise<unknown> };
  entries.delete(key);
  entries.set(key, entry);
  entry.value.then(
    () => {
      entry.expires = Date.now() + keepMs;
    },
    // A failure is never remembered.
    () => {
      if (entries.get(key) === entry) entries.delete(key);
    },
  );
  return entry.value as Promise<T>;
}

export function clearReadCache(): void {
  entries.clear();
}
