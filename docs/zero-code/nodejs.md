---
sidebar_position: 3
title: Node.js
description: Preload Beacon Node.js without changing application source.
---

# Node.js zero-code instrumentation

Beacon Node.js 4.1.3 supports Node.js 18.19+, 20.6+, 22, and 24. Security has a narrower runtime
requirement documented below.

## Install

```bash
npm install --save-exact @beacon-observability/nodejs@4.1.3
```

## Upgrade

Before upgrading to [4.1.3](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.3)
from a Logs-based release, prepare a [Security Wire v1 receiver](../security/nodejs.md#migration)
if you use Security and update [profiling tag mappings](../profiling/nodejs.md) if you collect profiles.
Install the complete package above. Keep all three packages in the
`@beacon-observability` scope (`nodejs`, `profiler-nodejs`, `security-nodejs`) at 4.1.3.
Check the resolved versions, commit the lockfile and restart the application.

```bash
npm ls @beacon-observability/nodejs @beacon-observability/profiler-nodejs @beacon-observability/security-nodejs
```

To roll back from 4.1.3, pin all three packages (`@beacon-observability/nodejs`, `@beacon-observability/profiler-nodejs`, and `@beacon-observability/security-nodejs`) to `4.1.2`, restore the previous lockfile, and restart the application.

## Run

```bash
export OTEL_SERVICE_NAME=my-node-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
export NODE_OPTIONS="--require @beacon-observability/nodejs/register"
node app.js
```

Keep the application's existing `node` command. If `NODE_OPTIONS` already contains options, append the `--require` entry instead of replacing them.

## Debugging and diagnostics

Retain the `NODE_OPTIONS` preload configuration above and temporarily enable OpenTelemetry diagnostic logging:

```bash
OTEL_LOG_LEVEL=debug node app.js > beacon-nodejs-debug.log 2>&1
```

Diagnostic logs go to the console; this command captures both standard output and standard error. When Security is enabled, keep its required ESM `--import` preload.

Return to the normal launch command after troubleshooting. If `OTEL_LOG_LEVEL=debug` was added to the deployment environment, remove it and restart the application.

## Optional database monitoring (DBM) {#dbm}

DBM SQL comment propagation is disabled by default (`BEACON_DBM_PROPAGATION_MODE=disabled`), leaving upstream query instrumentations without Beacon comment hooks. Set environment variables before loading `@beacon-observability/nodejs/register`, and restart the application to apply changes. Blank values are unset, and each invalid setting logs one startup warning and falls back to its default.

```bash
export NODE_OPTIONS="--require @beacon-observability/nodejs/register"
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES="service.version=1.0,deployment.environment.name=staging"
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_SERVICE_MAPPING="postgres=orders-db,mysql=inventory,mariadb=events"
node app.js
```

- **Modes.** `service` injects percent-encoded static attribution (resource service name, version and environment, database system, alias, namespace, and server address). `full` also includes the direct database `CLIENT` span's W3C `traceparent` when available, preserving the full trace flags byte (unsampled spans may be absent from the backend; missing database context falls back to static attribution). `BEACON_SERVICE_MAPPING` adds optional comma-separated system aliases; conflicting aliases for one system are discarded. The zero-code path leaves upstream SQLCommenter off and records the original SQL template on a single `CLIENT` span under `@beacon-observability/nodejs/dbm`.
- **Placement.** `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` defaults to `false`: comments normally precede the statement after leading whitespace, switch to append for `CALL`, MySQL escape calls, and PostgreSQL optimizer hints, and skip SQL with an existing recognized boundary comment, PostgreSQL escape calls, ambiguous append boundaries, and unterminated trailing line comments. Set it to `true` to append before a final semicolon or at the end of the SQL.
- **Verified drivers and boundaries.** Live checks on Node.js 24.16.0 covered PostgreSQL 16.15 (`pg` 8.7.1: direct JavaScript `Client.query` with callback or native Promise, checked-out clients, and `Pool.query`; named/parameterized prepared SQL adds static fields only to the Parse message), MySQL 8.4.9 (`mysql2` 3.22.0: direct connected `query` with callback, Promise facade, and pool; `execute` and explicit `prepare` add static fields on cache misses only, and handle execution sends no new SQL), and MariaDB 11.4.14 (`mysql2` 3.22.0: same APIs and cache rules after the handshake identifies MariaDB). Prepared SQL cannot identify a single execution. Other driver versions, `pg-native`, custom query objects, streaming APIs, third-party callback replacement, custom Promise libraries, calls before the `mysql2` handshake, Oracle, and SQL Server have no verified Beacon Node.js DBM support. These checks do not establish collector ingestion or backend correlation.
- **Privacy.** Comments can appear in database logs, query views, and digest tables, exposing configured service/database metadata and, in `full` mode, trace IDs. Review configured identity and statement grouping impact before enabling DBM. Credentials, bind parameters, and SQL text are not copied into comment fields, though existing SQL telemetry may still contain application literals.
- **Rollback.** Set `BEACON_DBM_PROPAGATION_MODE=disabled` (or unset it) and restart to stop adding comments, or pin all three `@beacon-observability` packages to `4.1.2`, restore the previous lockfile, and restart.

See the [Beacon Node.js DBM reference](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.3/beacon/dbm/README.md) for details.

## Profiling

The same preload can collect wall and heap profiles and upload them over HTTP. See the [Node.js profiling guide](../profiling/nodejs.md).

## Security

Security is included and opt in on Node.js 22.22.3+ or 24.11.1+. It requires
the ESM `--import` preload instead of `--require`. See the
[Node.js Security guide](../security/nodejs.md).
