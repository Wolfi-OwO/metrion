# 0011 The public demo is a read-only user with synthetic data

Status: accepted, 2026-12-08

## Context

Everything in the viewer sits behind an OAuth sign-in, so a visitor to the live site, or to the repository, could see
nothing but a sign-in page. People decide whether a project is worth reading in under a minute.

## Decision

- One user is flagged `users.is_demo` (a partial unique index allows only one). "Try the demo" (`POST /auth/demo`)
  starts a two-hour session for it, with no OAuth.
- That user owns one project, `demo`, with three applications, a dependency graph and a host with three containers.
  The viewer writes the numbers itself every minute (`applications/viewer/src/demo`): deterministic from the clock, so
  a restart refills the gap with the line the visitor would have seen anyway. Three days are backfilled.
- `middlewares/demo-read-only.ts` answers 403 to every write from a demo session except sign-in and sign-out. It is one
  guard in front of all routers, not a check per handler, so a new endpoint is read-only for the demo without anyone
  remembering to say so.
- The demo project has alerts switched off, so the evaluator never pages anyone about an invented outage.
- `DEMO_ENABLED=true` turns it on. It is off by default, so a self-hosted install never gets a demo user or fake
  metrics; `docker-compose.prod.yml` sets it for the public site.

## Consequences

Demo rows live in the real metrics table, separated by `project_id` like any tenant. A demo visitor cannot reach any
other project, because tenancy is the session's own projects. The assistant is a write (POST) and so is closed to the
demo, which also keeps anonymous visitors from spending the shared language model.
