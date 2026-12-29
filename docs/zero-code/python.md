---
sidebar_position: 2
title: Python
description: Run a Python application through the Beacon command.
---

# Python zero-code instrumentation

Beacon Python 1.5.3 supports the documented zero-code workflow on Python 3.10
through 3.14. Install it in the same virtual environment as the application.

## Install

Choose the extra that matches the application:

```bash
# FastAPI; use flask or requests for those integrations
python -m pip install --upgrade 'beacon-otel[fastapi]==1.5.3'
```

## Upgrade to 1.5.3

If you use Security and are upgrading from a Logs-based release, [prepare a Wire v1 receiver](../security/python.md#migration) **before upgrading**. A Logs-only receiver will stop receiving findings and runtime SBOMs.

Keep your existing extras when upgrading [beacon-otel](https://pypi.org/project/beacon-otel/1.5.3/). Include `profiling` if you use the profiler. Check your lockfile for the core dependencies `protobuf>=6.33.6,<7` and `grpcio>=1.78.0,<2`. OpenTelemetry Core stays at `1.45.2` and Contrib at `0.66b2`. Run `python -m pip check` and restart the application. Review existing `BEACON_SERVICE_MAPPING` rules before upgrading.

## Run

```bash
export OTEL_SERVICE_NAME=my-python-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
beacon uvicorn myapp:app
```

Replace `uvicorn myapp:app` with the application's existing command. `beacon --version` verifies which distribution is active.

## Container image

The [published image](https://github.com/beacon-observability/beacon-python/actions/runs/52486209737) uses standard-GIL CPython 3.13 on Debian Bookworm (glibc). One tag covers Linux `amd64` and `arm64`. Check the launcher version:

```bash
docker run --rm ghcr.io/beacon-observability/beacon-python:1.5.3 beacon --version
```

The image includes Requests instrumentation and the profiler. Profiling and Security default to off. Supply your own application and dependencies. For example, build from a directory containing `app.py` and `requirements.txt`. Pin the multi-platform index for reproducible deployments.

```dockerfile
FROM ghcr.io/beacon-observability/beacon-python:1.5.3@sha256:f3f308987208ef1d665c301a8ff8b7f2e79ece9709fcd1fb8b4dd3151df38065
USER root
WORKDIR /srv/app
COPY requirements.txt .
RUN /opt/beacon-python/bin/pip install --no-cache-dir -r requirements.txt && /opt/beacon-python/bin/pip check
COPY app.py .
USER 65532:65532
CMD ["beacon", "python", "app.py"]
```

For other frameworks, add the matching instrumentation extra to your requirements and preserve the pinned Beacon and OpenTelemetry versions. Pass `OTEL_SERVICE_NAME` and a receiver address reachable from the container at runtime. Keep the bundled virtual environment in this image. Copying it into another runtime or using the image as an init container is unsupported.

## Debugging and diagnostics

The Beacon Python 1.5.3 zero-code entry point does not provide a unified SDK debug-log switch. `OTEL_LOG_LEVEL=debug` does not automatically configure Python `logging` levels. For detailed logs, use the application's existing logging configuration to set the `opentelemetry` logger to `DEBUG` and attach an output handler.

For an initial check without application source changes, add console Span output while retaining OTLP export:

```bash
beacon --version
OTEL_TRACES_EXPORTER=otlp,console \
  beacon uvicorn myapp:app > beacon-python-diagnostic.log 2>&1
```

Keep the service name, OTLP endpoint, and protocol above. Send a request through a supported framework and inspect Spans in the file. Console output helps distinguish missing Spans from receiver export failures; it neither confirms OTLP delivery nor enables SDK debug logs.

Return to the normal launch command, remove the additional `console` exporter, and restore application logging levels after troubleshooting.

## Database aliases {#db-alias}

Set `BEACON_SERVICE_MAPPING` before starting the Beacon configurator to add `db.system.alias` to matching database `CLIENT` spans, even with DBM SQL comments disabled (`BEACON_DBM_PROPAGATION_MODE=disabled`). Restart the application to change the mapping.

```bash
export BEACON_SERVICE_MAPPING='postgres=Orders DB,redis=orders-cache'
beacon python app.py
```

- **Matching and attributes.** Beacon reads the first nonblank string from `db.system.name`, then `db.system`. A match sets `db.system.alias` before export, replacing any manual span alias; a miss leaves the span unchanged even if the other system attribute would match. Peer and endpoint attributes, Resource, span name, and trace context keep their original values. Standard SDK sampling, attribute limits, and exporter settings still apply.
- **Syntax and validation.** Each comma-separated entry requires one `=`. Beacon trims ASCII whitespace, lowercases ASCII letters in system names, and applies system aliases once to both keys and span values (for example, `postgres` matches `postgresql`). Keys must match `[a-z][a-z0-9._-]*`; aliases preserve case and internal spaces and must be nonempty and free of ASCII control characters. Unset or blank mappings disable the processor. Malformed entries and keys with conflicting aliases are skipped with one startup warning that omits values.
- **Supported scopes and boundaries.** Supported with OpenTelemetry SDK `1.45.2` and Contrib `0.66b2` for `opentelemetry.instrumentation.*` scopes: DB-API and SQL drivers (`dbapi`, `aiopg`, `aiopg.wrappers`, `asyncpg`, `mysql`, `mysqlclient`, `psycopg`, `psycopg2`, `pymssql`, `pymysql`, `sqlite3`), ORMs (`sqlalchemy`, `tortoiseorm`), Amazon DynamoDB (`botocore.dynamodb` with `rpc.service=DynamoDB` only; generic `botocore` and other AWS services such as S3 are excluded), and other databases and caches (`cassandra`, `pymemcache`, `pymongo`, `redis`). Other scope names (including custom DB-API names), non-client spans, and spans without system attributes are excluded.
- **PyMySQL and MariaDB.** For PyMySQL connections to MariaDB, use the `mysql` mapping when the span reports `mysql`, even when the server banner identifies MariaDB. DBM comments use that same alias.
- **Disable and rollback.** Unset `BEACON_SERVICE_MAPPING` or leave it blank and restart to disable mapping. To roll back, reinstall `beacon-otel==1.5.2` with the same extras, restore the previous settings, and restart.

See the [Beacon Python database component aliases reference](https://github.com/beacon-observability/beacon-python/blob/v1.5.3/beacon-otel/README.md#database-component-aliases) for details.

## Optional database monitoring (DBM) {#dbm}

DBM SQL comment propagation is disabled by default (`BEACON_DBM_PROPAGATION_MODE=disabled`), leaving SQL unchanged. The Beacon configurator reads DBM settings and caches Resource identity at startup; restart the application after changes. Blank values use defaults, and invalid nonblank values log one startup warning without printing values and fall back independently.

```bash
pip install 'beacon-otel[psycopg2]==1.5.3' psycopg2-binary
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES='service.version=1.0,deployment.environment.name=prod'
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT=false
beacon python app.py
```

- **Modes.** `service` injects available `db.namespace`, `db.system.alias`, `db.system.name`, `deployment.environment.name`, `server.address`, `service.name`, and `service.version`. Existing `BEACON_SERVICE_MAPPING` rules (see [Database aliases](#db-alias)) apply independently of DBM, and DBM comments use that same `db.system.alias`. `full` also includes the database `CLIENT` span's W3C `traceparent` for eligible direct executions, including unsampled spans with their actual flags. Prepared SQL and calls without a valid database span retain static attribution only. Explicit DBM modes override SQLCommenter on supported DB-API and SQLAlchemy paths.
- **Placement.** `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` defaults to `false`: Beacon prepends where safe, appends for `CALL`, MySQL escape calls, and PostgreSQL optimizer hints, and skips PostgreSQL escape calls, existing boundary markers, and unsafe append positions such as unterminated line comments. Set it to `true` for routers that require the first SQL keyword intact.
- **Supported paths and boundaries.** Verified synchronous paths (tested on CPython 3.12.3 with OpenTelemetry Contrib 0.66b2): PostgreSQL 16.15 (`psycopg2` `psycopg2-binary` 2.9.13 direct execute; `psycopg` `psycopg` 3.3.10 and `psycopg-pool` 3.3.4 direct with `prepare=False` and pooled explicit prepare), MySQL 8.4.9 (`pymysql` `PyMySQL` 1.2.4, `mysqlclient` 2.3.2 direct execute; `mysql` `mysql-connector-python` 26.10.0 pure Python direct and prepared cursors), and MariaDB 10.11.7 (`pymysql` `PyMySQL` 1.2.4 direct execute). SQLAlchemy requires the underlying driver instrumentation. Async drivers, other database engines, binary or composable SQL, `callproc`, and ordinary batches are outside this matrix.
- **Privacy.** Comments appear in server logs, slow logs, process views, and statement digest tables. Only allowlisted metadata enters the comment; drivers receive original bind arguments, span SQL attributes keep original templates, parameter capture stays off by default, and DBM issues no extra database calls.
- **Rollback.** Set `BEACON_DBM_PROPAGATION_MODE=disabled` (or unset it) and restart to disable SQL comment rewriting, or reinstall `beacon-otel==1.5.2` with the same extras, restore previous settings, and restart.

See the [Beacon Python DBM reference](https://github.com/beacon-observability/beacon-python/blob/v1.5.3/beacon-otel/README.md#database-monitoring-dbm-sql-comments) for details.

## Profiling

Python can export profiles as multipart pprof over HTTP or write gzip pprof files locally. See the [Python profiling guide](../profiling/python.md).

## Security

The same `beacon-otel` wheel contains opt-in Security for standard-GIL CPython
3.11 through 3.14. See the [Python Security guide](../security/python.md).

## Instrumentation extras

Install only the plugins needed by your application, for example
`python -m pip install --upgrade 'beacon-otel[fastapi,redis,pymysql]==1.5.3'`. `[all]` installs the
51 supported instrumentation plugins; `[all,profiling]` also includes profiling.
The base package stays minimal. Extras install plugins, not application frameworks
or database clients. Installing all plugins applies their combined dependency
constraints; selected extras minimize dependency conflicts.
