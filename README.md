<div align="center">

# Metrion — Small Multi-Tenant Metrics

**Any application, in any language, `POST`s numbers to one endpoint; you read them back as charts.**
Authenticated ingest, a read-only viewer, Postgres/TimescaleDB underneath.

**[Try the live demo — metrion.woofi-developments.at](https://metrion.woofi-developments.at)** · press _Try the demo_, no account needed

[![CI](https://github.com/Wolfi-OwO/metrion/actions/workflows/ci.yml/badge.svg)](https://github.com/Wolfi-OwO/metrion/actions/workflows/ci.yml)
[![Lint](https://github.com/Wolfi-OwO/metrion/actions/workflows/lint.yml/badge.svg)](https://github.com/Wolfi-OwO/metrion/actions/workflows/lint.yml)
[![Security](https://github.com/Wolfi-OwO/metrion/actions/workflows/security.yml/badge.svg)](https://github.com/Wolfi-OwO/metrion/actions/workflows/security.yml)
[![Container scan (Trivy)](https://github.com/Wolfi-OwO/metrion/actions/workflows/container-scan.yml/badge.svg)](https://github.com/Wolfi-OwO/metrion/actions/workflows/container-scan.yml)
[![Release](https://img.shields.io/github/v/release/Wolfi-OwO/metrion?label=release&color=blue)](https://github.com/Wolfi-OwO/metrion/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
![Visitors](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Wolfi-OwO/Wolfi-OwO/main/traffic/badges/metrion.json)

[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.1-4baaaa.svg)](CODE_OF_CONDUCT.md)
[![Open issues](https://img.shields.io/github/issues/Wolfi-OwO/metrion)](https://github.com/Wolfi-OwO/metrion/issues)
[![Last commit](https://img.shields.io/github/last-commit/Wolfi-OwO/metrion)](https://github.com/Wolfi-OwO/metrion/commits/main)

![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)
![Node](https://img.shields.io/badge/Node-22-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Postgres-TimescaleDB-4169e1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-single_image-2496ED?logo=docker&logoColor=white)

</div>

A small multi-tenant metrics platform: any application, in any language,
`POST`s numbers to one authenticated ingest endpoint; a viewer reads them
back as charts. It started as a single-purpose collector for my own Contabo
VPS and grew a real write API once a second use case (uptime checks from
`portfolio-webpage`'s status page, see `docs/adr/0007-*.md`) needed the same
pipeline instead of its own.

New to this - send your first metric in under five minutes with
[`docs/quickstart/`](docs/quickstart/), one complete copy-pasteable program
per language, no SDK required.

I built it because three separate things were about to measure the same
numbers independently (the VPS collector, a planned overload alarm, and a
planned CPU/RAM tile on my status page) - see
`docs/adr/0002-one-metrics-source.md` for why that's exactly the kind of
bug I've hit before and why there's now exactly one source instead.

![The public sign-in page of a running metrion install](docs/screenshots/sign-in.png)

<sub>The sign-in page. **Try it without an account:** press <em>Try the demo</em> at <a href="https://metrion.woofi-developments.at">metrion.woofi-developments.at</a> for a read-only look at a made-up server. A short recording: <a href="docs/demo/metrion-demo.mp4">MP4</a> · <a href="docs/demo/metrion-demo.gif">GIF</a>.</sub>

![The demo server's overview: CPU and disk percent, load and network traffic on one shared 24-hour time axis](docs/screenshots/demo-dashboard.png)

![The demo group's status page: a dependency graph from the shop database to the shop API to the shop web, all healthy](docs/screenshots/demo-status.png)

## Features

- One authenticated write path, `POST /api/v1/ingest`
  (`applications/ingest`), that any sender can use with nothing but an HTTP
  client and a per-project API key (`mtr_<prefix>_<secret>`) - no SDK
  published or implied. Tenancy is resolved from the key alone, never from
  request content - see `docs/adr/0005-api-key-determines-tenancy.md`.
- A generic metric envelope (`docs/adr/0003-generic-metric-envelope.md`):
  `{ resource, subResource?, metrics: [{ name, value, unit, timestamp,
intervalSeconds }] }`. The same shape covers a VPS's CPU%, a container's
  restart count, a website's request latency, or an uptime check's `ok`/`0`
  boolean - see the uptime convention in `docs/quickstart/README.md`.
- Writes land in Postgres/TimescaleDB (`docs/adr/0004-postgres-timescaledb-over-append-blob.md`)
  - a real hypertable with continuous aggregates and retention policies,
    not a growing pile of blobs.
- A viewer (`applications/viewer`) that reads it back: an account-scoped query API, a
  React charts client on one shared time axis, and an OpenAPI documentation
  site at `/docs` generated from the same zod schemas the API validates
  with.
- The original VPS collector (`applications/agent`) still runs as the
  reference sender: CPU%, load average, honest RAM usage (not the classic
  `free`-double-counts-cache mistake), root disk usage, Docker's own disk
  footprint, network throughput, per-container stats, and per-hostname
  request counts/status codes/latency from Caddy's access log, reported to
  the ingest endpoint once a minute.
- No client IPs, no user agents, no request paths/query strings anywhere in
  the pipeline - see the delivery report's Privacy section.

## Tech stack

TypeScript/Node, npm workspaces - matching every other project in
`software-engineering/projects/web-apps/`.

The **collector** is deployed as a systemd timer, not a container - see
the operator runbook for why (no image builds on the VPS,
and Node's own `apt` package is already there). It runs on Node 18.19,
which is what Ubuntu 24.04 ships, so the root `engines` floor stays there.
The operator runbooks (server layout, secrets locations, firewall) are kept out of
this repository on purpose; comments that cite them point at that private material.

The **ingest** service is Express 4 + zod 4 on Node 22
(`applications/ingest`) - the one write path, deployed as its own container
on the VPS behind Caddy (`https://metrion-ingest.woofi-developments.at`; moved
off Azure Container Apps on 2026-09-20, see `docs/adr/0008-*.md`) so a schema
bug in it can never take the read side down.

The **viewer** is Express 4 + zod 4 on Node 22, with a React 19 / Vite /
Recharts client, built into one image and run as a container on the VPS next
to the database and ingest, behind Caddy at
`https://metrion.woofi-developments.at` (moved off Azure Container Apps on
2026-11-08, see `docs/adr/0009-*.md`). The server serves the client's assets
itself: one image, one origin, no CORS in production and one thing to deploy.

Both apps and the collector share `packages/db` (raw `pg`, hand-written
`.sql` migrations - hypertables and continuous aggregates aren't
expressible in an ORM's schema DSL) and `packages/shared` (the
`MetricEnvelope` wire format).

## Project structure

```
applications/
├── agent/         the minute-by-minute VPS collector - the reference sender
├── ingest/        the one write path: POST /api/v1/ingest, API-key auth
└── viewer/        the read side: query API, /docs, client/ (React charts)
packages/
├── db/            Postgres/TimescaleDB schema, migrations, connection pool
└── shared/        MetricEnvelope - the wire format every app agrees on
docs/
├── adr/           architecture decisions (storage type, one metrics source,
│                  the generic envelope, tenancy, uptime-as-metrics)
└── quickstart/    send your first metric in any language, no SDK
.github/workflows/ lint, format, typecheck, build and test on every push
```

## Getting started

```bash
npm install
npm run typecheck
npm test          # every workspace: agent, ingest, viewer, client
npm run lint && npm run format:check
```

Bring up Postgres/TimescaleDB and run the migrations:

```bash
docker compose -f docker-compose.dev.yml up -d
npm run build --workspace @metrion/db
npm run migrate --workspace @metrion/db
```

Run the ingest service - see `docs/quickstart/` for a first metric in any
language:

```bash
cd applications/ingest
cp .env.example .env
npm start   # http://127.0.0.1:8090
```

Run the viewer:

```bash
cd applications/viewer
cp .env.example .env
npm start   # http://127.0.0.1:8080
npm --workspace @metrion/viewer-client run dev   # the client, on Vite
```

Run the collector locally without a real Metrion API key:

```bash
cd applications/agent
cp .env.example .env   # then set DRY_RUN=true
node --env-file=.env dist/main.js
```

Or build the viewer as the single image that is actually deployed. Note it
builds from the repository root, because npm workspaces need the root
manifest and lockfile:

```bash
docker build -f applications/viewer/Dockerfile -t metrion-viewer .
docker run --rm -p 8080:8080 metrion-viewer
```

## Security

Every write to `/api/v1/ingest` is authenticated with a per-project API key
(`mtr_<prefix>_<secret>`); the secret is only ever checked against a hash,
never stored or logged in the clear. See `SECURITY.md` and
`docs/adr/0005-api-key-determines-tenancy.md`.

## Legal

The viewer is reachable from the public internet, so it carries the same
legal surface as my other public projects. All three are also served by the
running app at `/impressum`, `/privacy` and `/terms` - § 5 ECG wants the
Impressum reachable from the deployed site, and a file in a Git repository
is not that:

- [`IMPRESSUM.md`](IMPRESSUM.md) - Offenlegung per § 5 ECG and § 25 MedienG.
- [`PRIVACY.md`](PRIVACY.md) - what is stored and what deliberately is not,
  with the file behind each claim about the code. Only two strictly necessary
  cookies (sign-in session and OAuth state); no analytics, tracking or
  third-party requests - and therefore no consent banner.
- [`TERMS_OF_USE.md`](TERMS_OF_USE.md) - who may use the read API and the
  ingest endpoint, and what a token holder answers for.
- [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) - licences of the bundled third-party packages.

## Contributing

See `CONTRIBUTING.md`.

## License

MIT - see `LICENSE`.
