---
sidebar_position: 4
title: Troubleshooting
description: Diagnose missing telemetry after zero-code setup.
---

# Troubleshooting

Work through these checks in order:

1. Confirm the agent version: inspect the Java JAR name, or run `beacon --version`, `npm ls @beacon-observability/nodejs`, `beacon-dotnet version`, or `php beacon-setup.php doctor --php-bin=all`.
2. Confirm `OTEL_SERVICE_NAME`, endpoint, and protocol in the same process environment that starts the application.
3. Test network access from the application host to the receiver port.
4. Generate traffic through a supported framework or library; startup alone may not create a span.
5. Enable diagnostics for the language below, reproduce the issue, save the output, and restore the normal configuration.

## Debugging and diagnostics by language

Debugging entry points differ by language. These settings apply to the released versions used in this guide. Each language page includes commands, output locations, and cleanup steps.

| Language | Debugging or diagnostic entry point | Output |
| --- | --- | --- |
| [Java](../zero-code/java.md#debugging-and-diagnostics) | `OTEL_JAVAAGENT_DEBUG=true` or `-Dotel.javaagent.debug=true` | Agent debug logs |
| [Python](../zero-code/python.md#debugging-and-diagnostics) | Configure the `opentelemetry` logger through application logging; use `OTEL_TRACES_EXPORTER=otlp,console` for an initial check | SDK logging depends on Python logging configuration; console Spans verify telemetry creation |
| [Node.js](../zero-code/nodejs.md#debugging-and-diagnostics) | `OTEL_LOG_LEVEL=debug`, retaining the existing preload | Console diagnostics |
| [.NET](../zero-code/dotnet.md#debugging-and-diagnostics) | `OTEL_LOG_LEVEL=debug` with `OTEL_DOTNET_AUTO_LOG_DIRECTORY` | Instrumentation log files; `beacon-dotnet status` checks installation status |
| [PHP](../zero-code/php.md#debugging-and-diagnostics) | `OTEL_LOG_LEVEL=debug`, `OTEL_PHP_LOG_DESTINATION=stderr`; `php beacon-setup.php doctor --php-bin=all` | SDK internal logs and a runtime diagnostic report |

Agent diagnostic logging is configured separately from telemetry log export controlled by `OTEL_LOGS_EXPORTER`. Retain the service name, OTLP endpoint, and loading method, enable diagnostics temporarily, reproduce once, then restore the normal launch configuration. Remove credentials and sensitive request contents before sharing logs.

If [Java database aliases](../zero-code/java.md#db-alias) are missing, check startup counts for invalid or conflicting mapping rules and inspect `db.system.alias` on matching client spans before checking UI grouping.

If [Python database aliases](../zero-code/python.md#db-alias) are missing, check for the startup warning about malformed or conflicting `BEACON_SERVICE_MAPPING` entries, verify `db.system.name` or `db.system` on `CLIENT` spans, and confirm the instrumentation scope is supported (for PyMySQL on MariaDB use `mysql` when the span reports `mysql`; for DynamoDB use `botocore.dynamodb` with `rpc.service=DynamoDB`).

If [Node.js database aliases](../zero-code/nodejs.md#db-alias) are missing, check for the startup warning about invalid or conflicting `BEACON_SERVICE_MAPPING` entries, inspect `db.system.name` or `db.system` on `CLIENT` spans, and verify the instrumentation scope is supported (with DBM disabled, `mysql2` reports `mysql` even on MariaDB; AWS SDK supports only `DynamoDB` with `rpc.system=aws-api` and `rpc.service=DynamoDB`).

If [PHP database aliases](../zero-code/php.md#db-alias) are missing, check startup warnings for malformed or conflicting `BEACON_SERVICE_MAPPING` rules, confirm the variable is passed to PHP-FPM workers and workers were restarted, verify the driver/scope is in the standalone or Composer support list (PDO MariaDB DBM comments use `mysql=`, while direct Predis/phpredis and Composer spans ended before bootstrap are excluded), and inspect `db.system.alias` on matching client spans.

If [Ruby database aliases](../ruby.md#db-alias) are missing, check for the startup warning about invalid or conflicting `BEACON_SERVICE_MAPPING` rules, inspect `db.system.name` or `db.system` on `CLIENT` spans (use `mysql` for `mysql2` and `trilogy` against MariaDB), and confirm the instrumentation scope is supported; for Redis, Mongo, Dalli, LMDB, and DynamoDB, verify `OpenTelemetry::Helpers::SqlProcessor::ServiceMapping.install` runs once after `OpenTelemetry::SDK.configure` (and pass `telemetry_provider: Aws::Telemetry::OTelProvider.new` for AWS SDK V3 DynamoDB telemetry).

If [.NET database aliases](../zero-code/dotnet.md#db-alias) are missing, check the startup warning for invalid or conflicting `BEACON_SERVICE_MAPPING` entries, inspect `db.system.name` or `db.system` on `CLIENT` activities, confirm the `ActivitySource` is in the supported driver/instrumentation list, and verify the application uses the automatic tracer provider rather than an independently built SDK provider.

## Missing traceparent in Ruby SQL comments

Check the application lockfile for SQL helper and driver instrumentation paths from the [same Ruby snapshot](../ruby.md#dbm). Set `BEACON_DBM_PROPAGATION_MODE=full`, restart and run a direct `SELECT 1` against an isolated test database. Inspect the SQL received by the server. Prepared statements and queries without a valid database client span carry at most static metadata.

## Profiles are missing

- Java: check JDK 11+, `OTEL_PROFILING_ENABLED=true`, and the selected exporter. `file` needs a writable directory; `http` needs a receiver accepting multipart JFR uploads. For 1.5.3, verify the [new resource keys](../profiling/java.md#http-migration). See [Java profiling](../profiling/java.md).
- Python and Node.js: verify `OTEL_PROFILING_ENABLED=true`, the upload URL, and that the process lives longer than the export interval.
- Do not send a profile payload to an OTLP traces endpoint; the receiver must accept the JFR multipart, OTLP Profiles, or pprof format documented for the selected language.

## Security data is missing

- Confirm `BEACON_SECURITY_ENABLED=true`. For Logs-based releases, check the OTLP Logs exporter.
- [Java 1.5.5](../security/java.md#migration) requires a Wire v1 receiver. Check `BEACON_SECURITY_EXPORTER_MODE` and `BEACON_SECURITY_EXPORTER_ENDPOINT` independently of Logs. Inspect `security.remote.*` and `sbom.remote.*` counters separately. Unchanged inventories normally resend after 1,800 seconds.
- For [Ruby Security 0.4.2](../security/ruby.md), check the Security Wire v1 receiver, mode and endpoint. Mode `none` disables remote export. Verify findings and SBOM separately using `security.stats.snapshot` and backend IDs.
- For [C++](../security/cpp.md), check build flags, the explicit `Report` call and `Inspect()` counters. Remote mode defaults to `none`. C++ writes no diagnostic payload files.
- For [Node.js 4.1.4](../security/nodejs.md#migration), check the dedicated mode, receiver and headers. An enabled Logs exporter cannot override mode `none`.
- For [PHP 1.3.5](../security/php.md#migration), verify PHP curl supports asynchronous DNS and the FPM pool receives the Security HTTP base URL and mode `http`. Check that `OTEL_SDK_DISABLED` is unset or false. Logs settings cannot enable delivery.
- For [Python 1.5.3](../security/python.md#migration), check the Wire v1 mode, endpoint and TLS, then restart. Mode `none` disables remote delivery even with Logs enabled. If only SBOM arrives, check application module prefixes in `BEACON_SECURITY_PYTHON_INCLUDE`. Unchanged inventories normally resend after 1,800 seconds.
- Node.js needs `BEACON_SECURITY_NODE_INCLUDE` with application
  source roots and must use the ESM `--import` preload.
- For [.NET 1.1.7](../security/dotnet.md), keep automatic SDK setup enabled and check the Security mode, endpoint, headers and TLS. Invalid settings can disable a signal. Inspect Agent warnings. Enabling Logs cannot restore delivery.
- Runtime SBOM can be emitted before findings. Generate a request that crosses
  a modeled source and sink; findings are not generated by startup alone.
- Java 1.5.5, Python 1.5.3, and Node.js 4.1.4 suppress `attack_evidence.status=no_evidence` findings by default. This does not indicate a collection failure. Set `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED=true` when needed; see the [export policy](../security/index.md#finding-export-policy).
- Local diagnostic files stay disabled unless
  `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED=true`. Their absence does not mean remote export failed.

If the application fails only when the agent is active, disable the agent first to restore service, preserve the agent debug log, runtime version, command line with secrets removed, and the smallest reproducible request.

## Configuration references

- [Java 1.5.5](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/javaagent-tooling/src/main/java/io/opentelemetry/javaagent/tooling/config/EarlyInitAgentConfig.java)
- [Python 1.5.3](https://github.com/beacon-observability/beacon-python/blob/v1.5.3/beacon-otel/src/beacon_otel/cli.py)
- [Node.js 4.1.4](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.4/packages/nodejs/README.md)
- [.NET 1.1.7](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.7/docs/config.md#internal-logs)
- [PHP 1.3.5](https://github.com/beacon-observability/beacon-php/blob/v1.3.5/docs/standalone.md)

For Java 1.5.1, Python 1.5.0, Node.js 4.1.1, PHP 1.3.2, Ruby 1.3.1 and .NET 1.1.4 Security, a missing Body `message`, `observed_at` or
`occurrence_id` is expected: read the native timestamp and LogRecord `event_id`,
and parse Body once. Historical SIEM records need their original decoder. See the
[Java migration guide](../security/java.md#native-log-output-and-migration) and
[Python migration guide](../security/python.md#migration).
