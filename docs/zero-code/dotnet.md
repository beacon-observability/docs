---
sidebar_position: 4
title: .NET
description: Launch an unchanged .NET application with beacon-dotnet.
---

# .NET zero-code instrumentation

Beacon .NET 1.1.7 provides native packages and a cross-platform `beacon-dotnet` command. The following example uses Debian or Ubuntu on x64; use the [release page](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.7) for other systems and architectures.

This release adopts [OpenTelemetry .NET Automatic Instrumentation v1.20.0](https://github.com/open-telemetry/opentelemetry-dotnet-instrumentation/releases/tag/v1.20.0). Beacon package versions follow their own release sequence.

## Supported versions

| Runtime | Versions |
| --- | --- |
| CoreCLR | .NET 10, 11 |

See the [Security guide](../security/dotnet.md) for Security OS and architecture requirements.

For .NET 8 on CentOS 7.9 x86_64, use the [CentOS 7 maintenance release](#centos-7-maintenance-release).

## Install

Download the package and verify its checksum in a new directory.

```bash
(
  set -eo pipefail
  base=https://github.com/beacon-observability/beacon-dotnet/releases/download/v1.1.7
  package=beacon-dotnet-1.1.7-linux-amd64.deb
  curl -fLO "$base/$package"
  curl -fLO "$base/checksums.txt"
  awk -v package="$package" '$2 == package' checksums.txt | sha256sum --check -
)
```

<details>
<summary>Verify artifact provenance (optional)</summary>

With a recent GitHub CLI that supports artifact attestations, run before installing:

```bash
gh attestation verify beacon-dotnet-1.1.7-linux-amd64.deb \
  --repo beacon-observability/beacon-dotnet \
  --signer-workflow beacon-observability/beacon-dotnet/.github/workflows/beacon-release.yml \
  --source-ref refs/tags/v1.1.7 \
  --source-digest c3c1d3b48261abc4ca162dedd8b6f58501a6bd79
```

</details>

After verification succeeds, install the package and check its status.

```bash
sudo apt install ./beacon-dotnet-1.1.7-linux-amd64.deb
beacon-dotnet status
```

## Run

```bash
export OTEL_SERVICE_NAME=my-dotnet-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
beacon-dotnet run dotnet MyApp.dll
```

`run` instruments only the child process. Beacon .NET does not currently expose a supported user-level continuous-profiling setup, so no profile variables are required.

## Upgrade and verify

If you export Security data, [migrate the receiver and configuration](../security/dotnet.md#migration) before upgrading. Ordinary telemetry keeps its existing OTLP settings. Existing `BEACON_SERVICE_MAPPING` rules now apply to database spans independently of SQL comments; review alias values before upgrading (SQL comments remain off by default).

Download the 1.1.7 package for the same system and architecture from the release page and install it using the same package manager. Restart the instrumented application after upgrading, then check `beacon-dotnet version` and `beacon-dotnet status`.

If you installed a withdrawn Beacon .NET 2.x release, stop affected applications and uninstall it using its original installation method before installing 1.1.7. Reapply agent registration if needed, then restart the applications and check the installed version.

The release includes Linux glibc/musl x64 and ARM64 archives, a Windows archive and x64 MSI, a macOS ARM64 archive (macOS 14 or later), Linux DEB/RPM packages, and NuGet packages. Native packages are not yet OS-signed; use the optional command above to check artifact provenance.

For published release validation, check the [published package installation run](https://github.com/beacon-observability/beacon-dotnet/actions/runs/52518339823) separately from Security CI.

The [optional CentOS 7 build](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.7/packaging/linux/centos7.md) only targets native profiler loading on glibc 2.17 in its dedicated CI package. Its separate compatibility RPM and ZIP are absent from the 1.1.7 release assets, and the standard Linux x64 ZIP (`beacon-dotnet-auto-1.1.7-linux-glibc-x64.zip`) requires `GLIBC_2.18`. Stock CentOS 7.9 cannot run the mainline .NET 10/11 runtime builds, which require glibc 2.27 or later. Mainline 1.1.7 does not target .NET 8 or 9.

## CentOS 7 maintenance release {#centos-7-maintenance-release}

[Beacon .NET 1.1.2.1](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.2.1) targets CentOS 7.9 x86_64 with glibc 2.17 and a working .NET 8 runtime. The [release checks](https://github.com/beacon-observability/beacon-dotnet/actions/runs/48273823105) used .NET 8.0.16 and confirmed profiler attachment, an HTTP response, and ASP.NET Core server spans in a local OTLP Collector for a fresh RPM install, an extracted ZIP, and RPM upgrades from 1.0.0 and 1.1.2.

Download the [CentOS 7 x86_64 RPM](https://github.com/beacon-observability/beacon-dotnet/releases/download/v1.1.2.1/beacon-dotnet-1.1.2.1-linux-x86_64-centos7.rpm) or the [Linux glibc x64 ZIP](https://github.com/beacon-observability/beacon-dotnet/releases/download/v1.1.2.1/beacon-dotnet-auto-1.1.2.1-linux-glibc-x64.zip), plus [checksums.txt](https://github.com/beacon-observability/beacon-dotnet/releases/download/v1.1.2.1/checksums.txt). Use these direct downloads because the legacy online installer requires a three-part version number.

Keep both downloads in the same directory and verify them before installing. Sign in with `gh auth login` if needed and use a recent GitHub CLI with artifact attestation support. The RPM has no native package signature.

```bash
(
  set -eo pipefail
  package=beacon-dotnet-1.1.2.1-linux-x86_64-centos7.rpm
  # For the ZIP, set package=beacon-dotnet-auto-1.1.2.1-linux-glibc-x64.zip
  awk -v package="$package" '$2 == package' checksums.txt | sha256sum --check -
  for file in checksums.txt "$package"; do
    gh attestation verify "$file" \
      --repo beacon-observability/beacon-dotnet \
      --signer-workflow beacon-observability/beacon-dotnet/.github/workflows/beacon-release-centos7.yml \
      --source-ref refs/tags/v1.1.2.1 \
      --source-digest c663891b856ddba2cfb1c44b630355f0beea1036
  done
)
```

After both downloads pass verification, use the OTLP settings from [Run](#run) with your Collector endpoint and choose the matching installation method.

- **RPM.** Install or upgrade with `sudo rpm -Uvh beacon-dotnet-1.1.2.1-linux-x86_64-centos7.rpm`. Check the installed version with `rpm -q beacon-dotnet` and restart applications launched through `beacon-dotnet run`. To roll back, install the previous verified RPM with `sudo rpm -Uvh --oldpackage <previous-rpm>` and restart. Rolling back to 1.0.0 restores its known profiler load error on CentOS 7.
- **ZIP.** Extract to a new directory with `unzip beacon-dotnet-auto-1.1.2.1-linux-glibc-x64.zip -d "$HOME/beacon-dotnet-1.1.2.1"`. Set `OTEL_DOTNET_AUTO_HOME` to that absolute path in the service environment, then launch the application with `"$OTEL_DOTNET_AUTO_HOME/instrument.sh" dotnet MyApp.dll`. To upgrade or roll back, point both the variable and the launcher to the desired verified extraction and restart.

Send an HTTP request to your instrumented ASP.NET Core application and confirm its server span reaches the configured OTLP Collector.

## Database aliases {#db-alias}

Set `BEACON_SERVICE_MAPPING` before startup to attach or replace `db.system.alias` on matching database `CLIENT` spans, even when DBM SQL comments are disabled (`BEACON_DBM_PROPAGATION_MODE=disabled` or unset). Restart the application to apply changes.

```bash
export BEACON_SERVICE_MAPPING='postgres=Orders DB,redis=orders-cache'
beacon-dotnet run dotnet MyApp.dll
```

- **Rules and conflicts.** Comma-separated `system=alias` entries are read once at startup; blank entries are skipped. Keys and span systems use ASCII whitespace trimming, ASCII lowercase, and one application of the Beacon system aliases (for example, `postgres` matches `postgresql`). Normalized keys must match `[a-z][a-z0-9._-]*`; aliases retain case and internal spaces after trimming. Empty aliases, ASCII control characters, extra equals signs, and malformed keys are invalid. Identical rules are equivalent, while conflicting aliases disable that key. One startup warning covers all invalid or conflicting entries without printing their values, and other keys continue to work. With no mapping, the agent adds no aliases.
- **Matching and attributes.** At the end of a `CLIENT` activity, the automatic tracer provider reads the first string with content after ASCII trimming in `db.system.name`, then `db.system`. An exact match sets or replaces `db.system.alias` before export; a miss preserves existing tags without retrying `db.system`. Peer rules, network tags, database system tags, span names, Resource identity, trace context, sampling, and exporter selection remain unchanged.
- **Supported sources and boundaries.** The processor applies only to these exact `ActivitySource` names within the supported instrumentation ranges: `Npgsql` (`>=6.0.0`), `MySqlConnector` (`>=2.0.0`), `connector-net` (`MySql.Data >=8.1.0` on .NET), `OpenTelemetry.Instrumentation.SqlClient`, `Oracle.ManagedDataAccess` / `Oracle.ManagedDataAccess.Core` (`>=23.4.0`, excluding ARM64), `OpenTelemetry.Instrumentation.EntityFrameworkCore` (`>=6.0.12` on .NET), `OpenTelemetry.Instrumentation.StackExchangeRedis`, `OpenTelemetry.AutoInstrumentation.AdoNet`, `OpenTelemetry.AutoInstrumentation.MongoDB`, `MongoDB.Driver` (`>=3.7.0`), `Elastic.Clients.Elasticsearch.ElasticsearchClient`, and `Elastic.Transport`. Other sources, activities without database system tags, and independently built SDK providers are excluded. Enabling mapping does not enable instrumentations or change which spans they emit. DBM shares this map for SQL comments at send time (prepared commands without activity tags use the detected driver system, and tag changes after send time cannot update comments already on the wire). The OTLP smoke test covers `Npgsql` 10.0.3 and `StackExchange.Redis` 2.12.14 against local PostgreSQL 16.15 and Redis 6.2.3; it does not establish production backend ingestion or live end-to-end verification across all listed drivers and platforms.
- **Disable and rollback.** Unset `BEACON_SERVICE_MAPPING` and restart to stop applying aliases to both spans and DBM comments. To restore the previous mapping behavior, reinstall [1.1.6](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.6) with your previous configuration and restart.

See the [database component aliases reference](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.7/docs/config.md#beacon-database-component-aliases) for full driver version ranges and details.

## Optional database monitoring (DBM)

DBM is disabled by default (`BEACON_DBM_PROPAGATION_MODE=disabled`), leaving SQL unchanged. It requires the native CLR profiler (`beacon-dotnet run`), reads configuration before startup, and requires an application restart to apply changes. AppContext string properties (`beacon.dbm.propagation.mode` and `beacon.dbm.always-append-sql-comment`) take precedence over the corresponding environment variables.

```bash
export OTEL_SERVICE_NAME=orders
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_SERVICE_MAPPING=postgresql=orders-db
beacon-dotnet run dotnet MyApp.dll
```

- **Modes.** `service` injects service and database metadata (`db.namespace`, `db.system.alias`, `db.system.name`, `deployment.environment.name`, `server.address`, `service.name`, `service.version`), with optional `BEACON_SERVICE_MAPPING`. `full` also includes the driver span's `traceparent` when available on direct commands. DBM does not enable tracing on its own.
- **Position.** `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` defaults to `false` (prepends where safe, switching to append for `CALL`, MySQL/MariaDB escape calls, and PostgreSQL optimizer hints); `true` appends before a final semicolon.
- **Supported drivers and boundaries.** Verified on Linux x64 with .NET 10 for PostgreSQL 16.15 (`Npgsql` 10.0.3), MySQL 8.4.9 (`MySqlConnector` 2.6.2), and MariaDB 11.4.14 (`MySqlConnector` 2.6.2). Direct synchronous text commands (`ExecuteReader`, `ExecuteScalar`, `ExecuteNonQuery` on a connection-bound command) support `service` and `full` (`NpgsqlDataSource.CreateCommand` is skipped). Synchronous preparation (`Prepare`) uses static metadata only. Async APIs, batches, stored procedure commands, multiplexing, .NET Framework, other driver versions, `MySql.Data`, Oracle, and SQL Server are outside this support matrix.
- **Privacy.** Comments are visible in database logs and query views. Keep secrets out of service and database metadata; bind values and SQL literals are never added.
- **Rollback.** Set `BEACON_DBM_PROPAGATION_MODE=disabled` (or unset it) and restart the application.

See the [DBM configuration reference](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.7/docs/config.md#beacon-database-monitoring-dbm) for precedence rules and edge-case behavior.

## Optional Security

Version 1.1.7 includes experimental, default-off [Security and runtime assembly inventory](../security/dotnet.md). Configure a dedicated Security Wire v1 receiver and verify both signals. Its runtime support scope is narrower than the downloadable platform set.

## Debugging and diagnostics

Check the installation status, then choose a writable directory for instrumentation debug logs:

```bash
beacon-dotnet status
mkdir -p beacon-dotnet-logs
OTEL_LOG_LEVEL=debug OTEL_DOTNET_AUTO_LOGGER=file \
  OTEL_DOTNET_AUTO_LOG_DIRECTORY="$PWD/beacon-dotnet-logs" \
  beacon-dotnet run dotnet MyApp.dll
```

The application process identity must have write access to `OTEL_DOTNET_AUTO_LOG_DIRECTORY`. To view diagnostics in the console, change `OTEL_DOTNET_AUTO_LOGGER` to `console`.

Return to the normal launch command after troubleshooting. Remove any debug variables added to service configuration and restart the application.
