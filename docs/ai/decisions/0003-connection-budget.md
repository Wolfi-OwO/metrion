---
summary: Each service has a fixed share of the database connection limit and queues with a timeout; dashboard reads are cached briefly per owner.
updated: 2026-12-25
---

# 0003 Connection budget and read cache

## Decision

The production database allows 25 connections, 3 reserved for superusers, up to 4 held by its own housekeeping.
Viewer 5 per replica (2 replicas), ingest 4, evaluator 2, migration runner 1: 17. A request queues 5 s for a
connection, then answers 503. `DB_POOL_MAX` and `DB_POOL_QUEUE_TIMEOUT_MS` override per container.
Reads are cached per owner or project ids with single-flight; a successful signed-in write clears the cache.
Session and ownership lookups are only shared while in flight, never kept.

## Why

A load test made the autoscaler add a second viewer replica. With `pg`'s default of 10 per process there were no
slots left for it, and it answered 500 while the first replica looked healthy.

## Consequences

Raising the replica limit or a pool size means redoing the sum. A change made on one replica is missing from the
other for the cache time; a client that fetched then keeps the old value until its next refresh (60 s).
Logout stays immediate.
Check with `node scripts/load-check.mjs` (instructions at the top of the file).
