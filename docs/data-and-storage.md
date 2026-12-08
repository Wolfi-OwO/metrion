# Metrion: data and storage

## Data

- **Database:** TimescaleDB on PostgreSQL 17, container `metrion-db-1`, volume `metrion_metrion-db-data`, about 1.2 GB.
- **Backups:** encrypted dumps go to the Azure storage account in West Europe.

## Where it runs

All production stacks run on one Contabo VPS (Ubuntu 24.04, 96 GB disk). Images are built in CI and pushed to the Azure Container Registry `globalcr01`; the VPS pulls them from there, so the registry, not the VPS, is the long-term home of every image.

A weekly systemd timer (`docker-image-trim.timer`, Sundays 03:30) keeps the three newest images per application for blue-green rollback and deletes the rest. A running container pins its own image, so nothing in use is removed. Before the timer existed, old tags had grown to 51 GB; trimming them took disk use from 62 GB to 28 GB.

## Why the images stay on the VM's disk

Docker needs a real filesystem for its layers. The Contabo object storage is S3-style: it has no POSIX semantics or fsync, so mounting it under `/var/lib/docker` would make pulls and container starts slow and fragile. The registry copy in Azure is already the off-VM store; the local copies only need to cover the last few releases.

## Disk budget

| What                            | Size         |
| ------------------------------- | ------------ |
| Databases (all stacks together) | about 1.5 GB |
| Docker images after the trim    | about 10 GB  |
| Free on the 96 GB disk          | about 69 GB  |

At these sizes a separate database host is not needed. Revisit it when the free space falls below 20 GB, and then move the database volume to block storage or a larger VPS rather than to object storage.

## Previews

Only NetViz and the portfolio have pull-request previews. Their teardown workflows run when the pull request closes, whether merged or not. Burrow, Nutrilens and Metrion have no preview environments, so no test copy of them is online.
