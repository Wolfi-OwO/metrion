---
summary: v0.9.0 released (switched-off containers, graph card overlap); production approval pending; thresholds and evaluator updated on the server.
updated: 2026-12-25
---

# Session handoff

## Goal

Stop healthy applications showing Critical for missing container data, stop dependency graph cards overlapping, and give every monitored service a threshold.

## State

Done: PR #70 released as v0.9.0 (staging serves it); evaluator deployed by hand with a backup; rules for containers that no longer exist removed; uptime, latency and container rules added from 14-day backtests; all enabled rules reported ok right after. Graph checked at 25 viewport sizes on demo data with temporary long names.
Pending: the user's approval of the production deploy.
Staging is green again: the server copy of the staging script had lost its readiness wait loop when the database moved.
No rules for: staging containers, containers the server's collector does not send, and the database containers, which report nothing since the database moved.
Not tested: the signed-in production page was not opened.

## Next step

After approval, check that production's `/api/info` says v0.9.0 and look at the dependency graph once.

## Open questions

Should CI deploy the evaluator? Should the collector also send the remaining containers? The staging scripts in `scripts/staging` still describe a local database, while the copies on the server use the database server; compare before reinstalling.
