---
summary: PR #74 (500s under load) is open and held; merge and release wait for the user's go-ahead. v0.9.0 is live.
updated: 2026-12-25
---

# Session handoff

## Goal

Stop the dashboard answering 500 under load and handle 500 to 1000 concurrent users.

## State

Done: cause found (a second viewer replica was refused database connections), fix, tests and load check in PR #74,
decision 0003. v0.9.0 is in production.
Held: do not merge or release until the user says so; a green main build restarts staging on the server being measured.
Not checked: the reverse proxy and the production server under load.

## Next step

On the go-ahead: merge #74, release v0.9.1 (the CHANGELOG section is written), leave the production approval to the user.
Then copy the evaluator to the server by hand, with the rebuilt `packages/db`.

## Open questions

Should CI deploy the evaluator? Database containers still report nothing to monitoring.
