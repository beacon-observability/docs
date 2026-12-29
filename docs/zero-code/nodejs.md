---
sidebar_position: 3
title: Node.js
description: Preload Beacon Node.js without changing application source.
---

# Node.js zero-code instrumentation

Beacon Node.js 4.1.4 supports Node.js 18.19+, 20.6+, 22, and 24. Security has a narrower runtime
requirement documented below.

## Install

```bash
npm install --save-exact @beacon-observability/nodejs@4.1.4
```

## Upgrade

Before upgrading to [4.1.4](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.4)
from a Logs-based release, prepare a [Security Wire v1 receiver](../security/nodejs.md#migration)
if you use Security and update [profiling tag mappings](../profiling/nodejs.md) if you collect profiles.
Install the complete package above. Keep all three packages in the
`@beacon-observability` scope (`nodejs`, `profiler-nodejs`, `security-nodejs`) at 4.1.4.
Review existing `BEACON_SERVICE_MAPPING` rules before restarting, check the resolved versions, commit the lockfile, and restart the application.

```bash
npm ls @beacon-observability/nodejs @beacon-observability/profiler-nodejs @beacon-observability/security-nodejs
```

To roll back from 4.1.4, pin all three packages (`@beacon-observability/nodejs`, `@beacon-observability/profiler-nodejs`, and `@beacon-observability/security-nodejs`) to `4.1.3`, restore the previous lockfile and configuration, and restart the application.

## Run

```bash
export OTEL_SERVICE_NAME=my-node-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
export NODE_OPTIONS="--require @beacon-observability/nodejs/register"
node app.js
```

Keep the application's existing `node` command. If `NODE_OPTIONS` already contains options, append the `--require` entry instead of replacing them.

## Container image {#container}

The [4.1.3 image](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.3/beacon/docker/nodejs/README.md) ([build run](https://github.com/beacon-observability/beacon-nodejs/actions/runs/52263720838)) bundles the three published packages and locked production dependencies at `/opt/beacon-nodejs` on a Node.js 24 Debian bookworm (glibc) runtime for Linux `amd64` and `arm64`. It remains pinned at 4.1.3 until a 4.1.4 multi-platform index is verified. Pin the multi-platform index digest in your application Dockerfile after a compatible `node:24-bookworm-slim` stage:

```dockerfile
COPY --from=ghcr.io/beacon-observability/beacon-nodejs:4.1.3@sha256:404d41752fd889241ef59bbe45c3f7e05ec71d88c833a72c54f6f86b8e30664e /opt/beacon-nodejs /opt/beacon-nodejs
```

Set `NODE_OPTIONS="--require=/opt/beacon-nodejs/node_modules/@beacon-observability/nodejs/build/src/register.js"` for CommonJS, or `--import=/opt/beacon-nodejs/node_modules/@beacon-observability/nodejs/register.mjs` for ESM and [Security](../security/nodejs.md). The bundle includes native prebuilds, so Alpine/musl, other Node.js major versions, and `noexec` mounts are outside its acceptance scope.

## Debugging and diagnostics

Retain the `NODE_OPTIONS` preload configuration above and temporarily enable OpenTelemetry diagnostic logging:

```bash
OTEL_LOG_LEVEL=debug node app.js > beacon-nodejs-debug.log 2>&1
```

Diagnostic logs go to the console; this command captures both standard output and standard error. When Security is enabled, keep its required ESM `--import` preload.

Return to the normal launch command after troubleshooting. If `OTEL_LOG_LEVEL=debug` was added to the deployment environment, remove it and restart the application.

## Database aliases {#db-alias}

Set `BEACON_SERVICE_MAPPING` before loading `@beacon-observability/nodejs/register` to attach `db.system.alias` to matching database `CLIENT` spans, even when DBM SQL comments are disabled (`BEACON_DBM_PROPAGATION_MODE=disabled` or unset). Restart the application to apply changes.

```bash
export BEACON_SERVICE_MAPPING='postgres=Orders DB,redis=Cache'
node --require @beacon-observability/nodejs/register app.js
```

- **Matching and attributes.** At span ending, Beacon reads the first nonblank string in `db.system.name`, then `db.system`, normalizes it like a key, and looks it up once (an unmatched stable value prevents fallback). A match sets `db.system.alias`, replacing any previous alias; a miss leaves the span unchanged. Database and network attributes, peer identities, Resource, span name, and trace context keep their original values. Normal SDK attribute limits and sampling still apply. DBM uses the same map for SQL comments.
- **Syntax and validation.** Separate comma-delimited rules with exactly one `=` per rule. Beacon trims ASCII whitespace around both sides, lowercases ASCII letters in keys, applies one substitution from the 17-entry `system_aliases` table, and requires normalized keys to match `[a-z][a-z0-9._-]*`. Aliases preserve case and internal spaces; empty aliases and ASCII control characters (including DEL) are invalid. Unset or ASCII-blank values add no processor. Blank entries and identical duplicates are harmless, malformed entries are ignored, and conflicting aliases discard that entire normalized key; one startup warning covers all such errors without printing values.
- **Supported scopes and boundaries.** Only `CLIENT` spans from exact `@opentelemetry/instrumentation-*` scopes (inspected against `@opentelemetry/auto-instrumentations-node` 0.80.0) or `@beacon-observability/nodejs/dbm` (1.0.0) qualify:
  - Live-validated: `pg` (0.74.0, PostgreSQL 16.15 with `pg` 8.7.1), `ioredis` (0.70.0, Redis 6.2.3 with `ioredis` 5.6.1), and `mysql2` (0.68.0, MySQL and MariaDB with `mysql2` 3.22.0).
  - AWS SDK (DynamoDB only): `aws-sdk` (0.77.0, AWS SDK v3 clients 3.995.0 with in-process responses) when `rpc.system=aws-api`, `rpc.service=DynamoDB`, and the selected database system normalizes to `aws.dynamodb`. S3 and other AWS services are excluded.
  - SDK scope and preload tests only: `mysql` (0.68.0), `redis` (0.70.0), `mongodb` (0.75.0), `tedious` (0.41.0), `cassandra-driver` (0.67.0), `knex` (0.66.0), `memcached` (0.65.0), `mongoose` (0.68.0), and `oracledb` (0.47.0).
  - Other instrumentation versions have not been validated. Other scopes (including custom tracers), non-`CLIENT` spans, and spans without system attributes are excluded. The alias processor does not enable instrumentations, create spans, or infer aliases from endpoints or driver names. These checks do not establish collector ingestion, backend correlation, or production database persistence.
- **MariaDB in different DBM modes.** Aliases follow the reported system. With `mysql=orders-mysql,mariadb=orders-mariadb`, when DBM is unset or disabled, `mysql2` reports `mysql` even on MariaDB and receives `orders-mysql`. With DBM enabled, verified Beacon query spans use the handshake to identify MariaDB as `mariadb` and receive `orders-mariadb` in both the span and SQL comment, while MySQL continues to receive `orders-mysql`.
- **Disable and rollback.** Unset `BEACON_SERVICE_MAPPING` and restart to stop applying aliases (this also removes mappings from SQL comments). To restore the previous behavior, pin all three `@beacon-observability` packages (`nodejs`, `profiler-nodejs`, and `security-nodejs`) to `4.1.3`, restore the previous lockfile and configuration, and restart.

See the [Beacon Node.js database component aliases reference](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.4/beacon/dbm/README.md#database-component-aliases) for details.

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

- **Modes.** `service` injects percent-encoded static attribution (resource service name, version and environment, database system, alias, namespace, and server address). `full` also includes the direct database `CLIENT` span's W3C `traceparent` when available, preserving the full trace flags byte (unsampled spans may be absent from the backend; missing database context falls back to static attribution). `BEACON_SERVICE_MAPPING` rules (see [Database aliases](#db-alias)) apply even when DBM is disabled, and DBM uses the same map for SQL comments. The zero-code path leaves upstream SQLCommenter off and records the original SQL template on a single `CLIENT` span under `@beacon-observability/nodejs/dbm`.
- **Placement.** `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` defaults to `false`: comments normally precede the statement after leading whitespace, switch to append for `CALL`, MySQL escape calls, and PostgreSQL optimizer hints, and skip SQL with an existing recognized boundary comment, PostgreSQL escape calls, ambiguous append boundaries, and unterminated trailing line comments. Set it to `true` to append before a final semicolon or at the end of the SQL.
- **Verified drivers and boundaries.** Live checks on Node.js 24.16.0 covered PostgreSQL 16.15 (`pg` 8.7.1: direct JavaScript `Client.query` with callback or native Promise, checked-out clients, and `Pool.query`; named/parameterized prepared SQL adds static fields only to the Parse message), MySQL 8.4.9 (`mysql2` 3.22.0: direct connected `query` with callback, Promise facade, and pool; `execute` and explicit `prepare` add static fields on cache misses only, and handle execution sends no new SQL), and MariaDB 11.4.14 (`mysql2` 3.22.0: same APIs and cache rules after the handshake identifies MariaDB). Prepared SQL cannot identify a single execution. Other driver versions, `pg-native`, custom query objects, streaming APIs, third-party callback replacement, custom Promise libraries, calls before the `mysql2` handshake, Oracle, and SQL Server have no verified Beacon Node.js DBM support. These checks do not establish collector ingestion or backend correlation.
- **Privacy.** Comments can appear in database logs, query views, and digest tables, exposing configured service/database metadata and, in `full` mode, trace IDs. Review configured identity and statement grouping impact before enabling DBM. Credentials, bind parameters, and SQL text are not copied into comment fields, though existing SQL telemetry may still contain application literals.
- **Rollback.** Set `BEACON_DBM_PROPAGATION_MODE=disabled` (or unset it) and restart to stop adding comments, or pin all three `@beacon-observability` packages to `4.1.3`, restore the previous lockfile and configuration, and restart.

See the [Beacon Node.js DBM reference](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.4/beacon/dbm/README.md) for details.

## Profiling

The same preload can collect wall and heap profiles and upload them over HTTP. See the [Node.js profiling guide](../profiling/nodejs.md).

## Security

Security is included and opt in on Node.js 22.22.3+ or 24.11.1+. It requires
the ESM `--import` preload instead of `--require`. See the
[Node.js Security guide](../security/nodejs.md).
