---
sidebar_position: 5
title: PHP
description: Install Beacon PHP with one setup script and automatically load the Agent.
---

# PHP zero-code instrumentation

[Beacon PHP 1.3.5](https://github.com/beacon-observability/beacon-php/releases/tag/v1.3.5) supports PHP 8.2–8.4 on Linux glibc x86_64. Standalone installation requires `tar` or PHP Phar. It installs an isolated runtime without Composer or changes to application dependencies.

## Download and verify

Download the compiled installer for this exact version. Stop if verification fails. The release also provides `SHA256SUMS` for the runtime archive, library ZIP, installer and license.

```bash
curl --fail --location --output beacon-setup.php \
  https://github.com/beacon-observability/beacon-php/releases/download/v1.3.5/beacon-setup.php &&
echo '760a58ce031ad0b73287e69dddb88f142797f9f6314bcb5bff019b2e20a9d311  beacon-setup.php' | sha256sum -c -
```

## Install

The installer pins [Beacon native extension 1.1.0](https://github.com/beacon-observability/beacon-php-instrumentation/releases/tag/v1.1.0) (engine version `1.5.0` reported by `phpversion("opentelemetry")`). If you manage the extension separately, upgrade it to Beacon 1.1.0 first. Allow writes to PHP extension and INI directories and `/opt/beacon/php`. Add `--dry-run` to preview changes.

```bash
php beacon-setup.php --php-bin=all \
  --service-name=my-php-service \
  --otlp-endpoint=http://127.0.0.1:4318
```

## Upgrade to 1.3.5

If you use experimental Security, [migrate the receiver](../security/php.md#migration) first. Historical 2.x and 3.x builds sort above 1.3.5. Use the verified **1.3.5 installer** above explicitly for a standalone upgrade.

```bash
php beacon-setup.php upgrade --php-bin=all
```

For [Composer project mode](https://github.com/beacon-observability/beacon-php/blob/v1.3.5/docs/standalone.md#advanced-composer-project-integration), run the following alternative as the application owner with Composer and PHP ZIP. It updates project files using the release ZIP as a Composer artifact and pins `beacon-observability/beacon-php` to exactly `1.3.5`.

```bash
php beacon-setup.php --mode=project --project=/srv/application --components=auto
```

## Run and manage

Restart PHP-FPM or Apache after installation or upgrade. Pass environment overrides to the FPM workers through pool settings. Generate traffic using the usual application command. To uninstall, run `php beacon-setup.php uninstall --php-bin=all` and restart services. PHP has no profiling component.

```bash
php beacon-setup.php doctor --php-bin=all
php public/index.php
```

## Database aliases {#db-alias}

Experimental database component aliases work even when DBM is unset or disabled. Set `BEACON_SERVICE_MAPPING` in the worker environment before starting PHP, pass it through pool configuration for PHP-FPM, and restart workers after changes.

```bash
export BEACON_SERVICE_MAPPING='postgres=Orders DB,mysql=inventory,mongodb=documents'
```

- **Behavior and matching.** A matching rule sets or replaces `db.system.alias` on eligible `CLIENT` spans before export (reading the first nonblank string in `db.system.name`, then `db.system`), leaving `peer.service`, resource, span name, trace context, endpoint, and original database attributes unchanged. Conflicting aliases disable the normalized key (including later duplicates) and emit one startup warning without configuration values. Unset or blank disables mapping.
- **Standalone vs. Composer scope.** Standalone bundles PDO (`io.opentelemetry.contrib.php.pdo`: SQLite, PostgreSQL, MySQL, MariaDB) and the Laravel query (`io.opentelemetry.contrib.php.laravel.query`) and Redis (`io.opentelemetry.contrib.php.laravel.redis`) watchers (requiring Laravel database and Redis command events). Composer projects (`--mode=project` or application-managed) can also use `mysqli`, MongoDB, native PostgreSQL (`open-telemetry/opentelemetry-auto-postgresql`, installed separately for `pg_*` calls), and Doctrine DBAL connection spans with the corresponding official instrumentation. Spans without a database system, general Laravel/HTTP/queues/cache scopes, direct Predis or phpredis scopes, and Composer spans already ended before Beacon bootstrap are excluded. See [tested packages and matching rules](https://github.com/beacon-observability/beacon-php/blob/v1.3.5/docs/database-aliases.md).
- **Rollback.** Unset `BEACON_SERVICE_MAPPING` (or set it blank) and restart PHP workers to disable aliases and remove mapped aliases from DBM comments. To restore the previous v1.3.4 behavior, reinstall v1.3.4, restore the previous mapping, and restart workers.

## Optional database monitoring (DBM) {#dbm}

Experimental SQL comment propagation is disabled by default (`BEACON_DBM_PROPAGATION_MODE=disabled`). It applies only to the standalone runtime, reads configuration strictly from worker environment variables before startup (PHP INI directives and CLI `-d` values have no effect), and requires restarting workers after changes. For PHP-FPM, pass these variables through pool configuration.

```bash
export OTEL_SERVICE_NAME=orders
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_SERVICE_MAPPING='postgresql=orders-db,mysql=inventory'
```

- **PDO MariaDB mapping change.** Standalone PDO DBM comments now use the `mysql` mapping for both MySQL and MariaDB (because PDO MySQL reports `mysql` for MariaDB connections). Replace any `mariadb=...` rule with `mysql=...` and reconcile different aliases for the two servers if needed; the MariaDB server identifier in comments remains `mariadb`.
- **Modes and placement.** `service` injects static service and target metadata (`db.namespace`, `db.system.alias`, `db.system.name`, `deployment.environment.name`, `server.address`, `service.name`, `service.version`). `full` also includes the current database `CLIENT` span's `traceparent` when available on direct `PDO::query` and `PDO::exec` calls (requiring SDK and PDO tracing to be enabled). `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` defaults to `false` (prepends before the first SQL token, automatically appending for calls and PostgreSQL optimizer hints); `true` appends before a final semicolon. Active trailing line comments, ambiguous quote boundaries, PostgreSQL driver escapes, and statements already carrying DBM metadata pass through unchanged.
- **Supported paths and boundaries.** Verified in standalone CLI (PHP 8.2–8.4, Beacon native extension 1.1.0 / engine `1.5.0`, official `auto-pdo` 0.6.0) with synchronous PDO for PostgreSQL 16.15 (`pdo_pgsql`), MySQL 8.4.9 (`pdo_mysql` with `mysqlnd`), and MariaDB 11.4.14 (`pdo_mysql` with `mysqlnd`). `PDO::prepare` and reused prepared executions carry static metadata only. Application-managed Composer installations (`--mode=project`), `mysqli`, native `pg_*` functions, asynchronous clients, and other PDO engines, DSN aliases, or URI connections do not add DBM comments. Upstream tests verify server-observed SQL and in-memory spans only; external OTLP receivers, PHP-FPM deployments, and database monitoring ingestion are not validated by those tests.
- **Privacy.** Comments appear in database and proxy logs, digest tables, process views, and `PDOStatement::queryString`. Use low-cardinality, non-sensitive names. Only the documented keys (UTF-8 percent-encoded) and simple host and database tokens from direct DSNs are added; credentials, SQL literals, and bind values are never added.
- **Rollback.** Set `BEACON_DBM_PROPAGATION_MODE=disabled` (or unset it) in the worker environment and restart workers. To restore the previous `mariadb=` PDO DBM mapping behavior, reinstall v1.3.4, restore the previous mapping, and restart workers.

See the [DBM configuration and placement guide](https://github.com/beacon-observability/beacon-php/blob/v1.3.5/docs/dbm.md) for full rules and edge cases.

## Debugging and diagnostics

```bash
php beacon-setup.php doctor --php-bin=all > beacon-php-doctor.txt
OTEL_LOG_LEVEL=debug OTEL_PHP_LOG_DESTINATION=stderr \
  php public/index.php 2> beacon-php-debug.log
```

`doctor` checks managed startup configuration, the Beacon extension and actual standalone bootstrap for CLI targets. It does not acknowledge OTLP delivery. Verify an actual request for each FPM pool: CLI and FPM may use different INI files, environment variables and pool overrides.

For PHP-FPM, pass the debug variables to actual workers and collect standard error through FPM logging. Remove debug overrides and restart workers after troubleshooting.
