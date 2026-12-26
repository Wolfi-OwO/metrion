<!-- project-memory:start -->

## Project memory

- Purpose: Metrion is a self-hosted metrics, uptime and threshold-alerting platform: an agent and ingest service collect metrics into Postgres/TimescaleDB, an evaluator turns thresholds into status and alert emails, and a viewer (Express API + React client) shows them.
- Critical commands: `npm run build`, `npm test` (DB-backed tests need a migrated TimescaleDB at DATABASE_URL), `npm run lint`, `npx prettier --check .` (CI fails on it).
- Conventions: Migrations are forward-only `.sql` files in packages/db/migrations. CI deploys only the viewer and ingest; the evaluator is copied to the server by hand (private runbook). Releases bump 7 package.json files plus package-lock.json and CHANGELOG.md, then an annotated tag and a GitHub release.

<!-- project-memory:end -->
