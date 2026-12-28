---
sidebar_position: 1
title: Java
description: Attach Beacon Java to an application with -javaagent.
---

# Java zero-code instrumentation

Beacon Java 1.5.5 ships as one Agent JAR, including the optional Security capability.

This guide uses [v1.5.5](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.5), based on official OTel Java Instrumentation v2.34.0. When upgrading an older release, migrate the [profiling configuration](../profiling/java.md#upgrade-from-13x). Since 1.3.5, `telemetry.distro.name` is `beacon-java-instrumentation`; update queries or filters that depend on the previous name.

## Supported versions

| Runtime | Tracing | Experimental profiling |
| --- | --- | --- |
| JDK 1.8 (Java 8) | Supported | Not supported |
| JDK 11 | Supported | Supported |
| JDK 17 | Supported | Supported |
| JDK 21 | Supported | Supported |
| JDK 25 | Supported | Supported |
| JDK 26 | Supported | Supported |

## Install

Download the [JAR](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.5/beacon-javaagent-1.5.5.jar) in a staging directory and verify its [published checksum](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.5/beacon-javaagent-1.5.5.jar.sha256).

```bash
base=https://github.com/beacon-observability/beacon-java/releases/download/v1.5.5
jar=beacon-javaagent-1.5.5.jar
curl -fLO "$base/$jar" &&
curl -fLO "$base/$jar.sha256" &&
sha256sum -c "$jar.sha256" &&
cp "$jar" beacon-javaagent.jar
```

SHA-256 `950774326a729bdff1c3372614e2915851b14808036f6a90b61b993daa343e66`

Before replacing the JAR, prepare the [Security receiver](../security/java.md#migration) and [HTTP profiling mappings](../profiling/java.md#http-migration) if enabled. Keep the old JAR and configuration for rollback. Deploy the verified JAR and restart the JVM.

## Run

```bash
export OTEL_SERVICE_NAME=my-java-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

Put `-javaagent` before `-jar` or the application's main class. Keep all existing JVM and application arguments unchanged.

## Copy the Agent into an application image {#container}

The [1.5.4 image](https://github.com/beacon-observability/beacon-java/blob/v1.5.4/beacon/docker/javaagent/README.md) contains the 1.5.4 Agent JAR for Linux amd64 and arm64 (a 1.5.5 container image is not yet verified). It includes no JVM or application. Add this line to your application’s Dockerfile after its runtime `FROM` instruction. The digest pins the multi-platform index for both architectures.

```dockerfile
COPY --from=ghcr.io/beacon-observability/beacon-java:1.5.4@sha256:13238953b2ada5510d722ae773f3055380a0f2d0761ff29eb93a255095c34d4b /javaagent.jar /opt/beacon/javaagent.jar
```

Append `-javaagent:/opt/beacon/javaagent.jar` to the application’s `JAVA_TOOL_OPTIONS` at deployment time.

## Debugging and diagnostics

Keep the service name and OTLP settings above. Temporarily enable Agent debug logging and capture the output:

```bash
OTEL_JAVAAGENT_DEBUG=true \
  java -javaagent:./beacon-javaagent.jar -jar app.jar \
  > beacon-java-debug.log 2>&1
```

Alternatively, add `-Dotel.javaagent.debug=true` before `-jar`. The JVM system property takes precedence over the environment variable. Use these logs to inspect Agent loading, instrumentation matching, and export errors.

Return to the normal launch command after troubleshooting. If the variable or JVM property was added to service configuration, remove it and restart the application.

## Database aliases {#db-alias}

```bash
export BEACON_SERVICE_MAPPING='postgresql=orders-db,redis=orders-cache,mongodb=orders-docs'
```

Set this before startup to add `db.system.alias` to matching JDBC, Jedis, Lettuce and MongoDB Java driver 4.0+ `CLIENT` spans. Unset or blank disables mapping. The Agent matches the first nonblank string in `db.system.name`, then `db.system`. For example, `postgres` and `postgresql` both select `orders-db`.

MongoDB 3.x and custom instrumentation scopes are excluded. Database and peer attributes, service identity and span names stay unchanged. Grouping and display depend on the receiver. See [driver coverage](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/TRACE-DB-COMPONENT-ALIAS.md).

## Optional database monitoring (DBM) {#dbm}

JDBC DBM context propagation is disabled by default (`BEACON_DBM_PROPAGATION_MODE=disabled`), leaving outbound SQL unchanged. Configure options before JVM startup and restart the JVM to apply changes. JVM system properties (`beacon.dbm.propagation.mode` and `beacon.dbm.always-append-sql-comment`) take precedence over the corresponding environment variables (`BEACON_DBM_PROPAGATION_MODE` and `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT`). Values are case-insensitive; invalid selections log one startup warning and fall back to the default. Explicit Beacon settings override experimental JDBC SQLCommenter settings.

```bash
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=prod,service.version=1.0.0
export BEACON_SERVICE_MAPPING=postgresql=orders-db
export BEACON_DBM_PROPAGATION_MODE=full
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

- **Modes.** `service` injects static service and database metadata (`db.namespace`, `db.system.alias`, `db.system.name`, `deployment.environment.name` falling back to `deployment.environment`, `server.address`, `service.name`, and `service.version`), omitting blank fields. `full` also includes the database `CLIENT` span's `traceparent` (including root and valid unsampled contexts) on eligible direct calls. JDBC instrumentation must remain active; DBM does not enable tracing on its own.
- **Supported JDBC systems and boundaries.** Applies to synchronous JDBC instrumentation only and adds no database round trips.
  - **PostgreSQL, MySQL, and MariaDB:** Direct execute methods in `full` mode carry static metadata and `traceparent`; `prepareStatement` and `prepareCall` receive static metadata only (requiring cached connection metadata).
  - **Oracle and Microsoft SQL Server:** Covered by guard tests only (no live driver certification). Both direct execute methods and `prepareStatement`/`prepareCall` receive static metadata only, keeping dynamic IDs out of shared plan caches; SQL Server appends comments.
  - **Excluded:** Other or missing systems outside the allowlist, plain `Statement.addBatch`, reactive R2DBC and Vert.x clients, and standalone library wrappers without the agent remain unchanged.
- **Placement.** Comments normally precede SQL after leading whitespace. Set `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT=true` to append before a trailing semicolon (also used automatically for `CALL`, MySQL/MariaDB and SQL Server escape syntax, and top-level PostgreSQL optimizer hints). Active line comments, ambiguous quotes, PostgreSQL escapes, and SQL already containing a DBM block at either boundary are skipped.
- **Privacy.** SQL comments appear in database logs, slow query logs, session views, and digest tables. Keep sensitive data out of Resource fields and aliases. Bind values, SQL literals, and credentials are never included in comments.
- **Rollback.** Set `BEACON_DBM_PROPAGATION_MODE=disabled` (or `-Dbeacon.dbm.propagation.mode=disabled`) and restart the JVM to restore unaltered SQL even when upstream SQLCommenter is enabled, or restore the previous verified JAR and configuration.

See the [JDBC DBM reference](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/TRACE-DBM.md) for precedence rules and edge-case behavior.

## Text log correlation

Java 1.5.5 can add missing `service.name`, `trace_id`, and `span_id` fields to existing text patterns without editing application logging configuration. Enable this at JVM startup; the default is `false`:

```bash
export OTEL_INSTRUMENTATION_LOGGING_PATTERN_INJECTION_ENABLED=true
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

The JVM option `-Dotel.instrumentation.logging.pattern-injection.enabled=true` is equivalent. Supported layouts are Logback classic 1.0+, Log4j 1.2 PatternLayout, and Log4j2 2.7+ PatternLayout; keep the corresponding MDC/context-data instrumentation enabled. JSON layouts and Log4j2 PatternSelector branches are excluded. The service name remains available outside a valid span, but the Agent does not generate Trace/Span IDs for those logs. See the [release logging reference](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/LOGGING.md).

## HTTP response trace ID

Java 1.5.5 can add the request SERVER trace ID to HTTP responses without application
changes. The feature is disabled by default:

```bash
export OTEL_INSTRUMENTATION_COMMON_HTTP_SERVER_RESPONSE_TRACE_ID_ENABLED=true
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

The default header is `btrace-id`. To use a dedicated custom header, set
`OTEL_INSTRUMENTATION_COMMON_HTTP_SERVER_RESPONSE_TRACE_ID_HEADER_NAME=x-trace-id`.
Equivalent JVM properties are
`otel.instrumentation.common.http.server.response-trace-id.enabled` and
`otel.instrumentation.common.http.server.response-trace-id.header-name`.

The value is a valid 32-character lowercase hexadecimal trace ID, including valid
unsampled context. Existing application header values are preserved, and invalid
context produces no header. Implemented paths are Tomcat response commit (javax
and Jakarta Servlet) and Netty 4.1 HTTP/1; this does not imply support for every
Servlet container, HTTP/2, or protocol upgrades. See the
[released configuration and verification scope](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/HTTP-RESPONSE-TRACE-ID.md).

## Optional JVM executor metrics {#executor-metrics}

Java 1.5.5 can collect optional JVM executor metrics (`io.opentelemetry.executor-metrics`, OpenTelemetry Semantic Conventions 1.45.0). This module is disabled by default and works independently of the `executors` context propagation module.

### Enable and normalize

Set `OTEL_INSTRUMENTATION_EXECUTOR_METRICS_ENABLED=true` or pass `-Dotel.instrumentation.executor-metrics.enabled=true` before starting the JVM:

```bash
export OTEL_INSTRUMENTATION_EXECUTOR_METRICS_ENABLED=true
export OTEL_INSTRUMENTATION_EXECUTOR_METRICS_EXPERIMENTAL_NAME_NORMALIZATION=trailing
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

For declarative configuration, add these entries to the agent configuration file:

```yaml
file_format: "1.1"
distribution:
  javaagent:
    instrumentation:
      enabled: [executor_metrics]
instrumentation/development:
  java:
    executor_metrics:
      name_normalization/development: all
```

- **Name normalization:** `otel.instrumentation.executor-metrics.experimental.name-normalization` (`OTEL_INSTRUMENTATION_EXECUTOR_METRICS_EXPERIMENTAL_NAME_NORMALIZATION`) defaults to `trailing`, which replaces the final digit group (`pool-1-thread-3` becomes `pool-1-thread-*`; Spring `orders-async-12` becomes `orders-async-*`). Setting `all` produces `pool-*-thread-*`. Invalid values fall back to `trailing`. The first worker's trimmed name sets the pool's identity for its lifetime.
- **Group limit:** The process tracks at most 256 groups, including one reserved `unknown` group per admitted type and owner (both standard executor types always have a reserved group without an owner). At the limit, new names use that reserved group; new type and owner combinations without a reserved group are skipped and the agent warns once. Use stable prefixes without request IDs or other dynamic values.

### Supported pools, metrics, and exclusions

- **Standard pools (7 metrics):** JDK fixed, cached, and single-thread pools, custom `ThreadPoolExecutor` subclasses, and Spring `ThreadPoolTaskExecutor` delegates report `jvm.executor.thread.count` (`active` and `idle` via `jvm.executor.thread.state`), `jvm.executor.thread.core`, `jvm.executor.thread.limit` (omitted for unbounded pools with limit `>= Integer.MAX_VALUE`), `jvm.executor.queue.size`, `jvm.executor.queue.capacity` (`0` for synchronous handoff queues; omitted for unbounded queues), `jvm.executor.task.completed`, and `jvm.executor.task.rejected` (including rejections before the first worker once that worker starts). Every point carries `jvm.executor.name`, concrete class name in `jvm.executor.type`, and optional `jvm.executor.owner.name` when set by an integration before the first worker starts.
- **JDK 21+ thread-per-task executors:** Report active threads only (`jvm.executor.thread.count`). Anonymous `Executors.newVirtualThreadPerTaskExecutor()` pools share `unknown`; use a named factory such as `Executors.newThreadPerTaskExecutor(Thread.ofVirtual().name("orders-vt-", 0).factory())` to distinguish workloads.
- **Cancellation and termination:**
  - *Thread-per-task:* Counts successfully started workers until their threads exit. Cancelling a future does not reduce the count while its worker keeps running, even after the executor reports termination. An open pool with no running threads reports zero. After shutdown, the group disappears once all workers exit and no other pool in the group remains open.
  - *Standard pools:* Metrics continue while tasks drain during shutdown. Once the last regular pool in a group terminates, only cumulative completed and rejected counts remain, and every metric reader can observe the final completed total on its own schedule (even if terminated before first collection). Rejected submissions to an already terminated pool still count under its original identity. For a pool garbage collected without shutdown, only completed tasks seen by the last collection are retained (possibly zero if collected before first observation).
- **Exclusions:** Scheduled pools, `ForkJoinPool`, and task wrapping or task duration measurement are excluded.

### Container JMX coexistence and rollback

Existing JMX rules can collect Tomcat (`tomcat.thread.*`) and Jetty (`jetty.thread.*`) pool metrics in the same process without container-specific bytecode changes:

```bash
java -javaagent:./beacon-javaagent.jar \
  -Dotel.instrumentation.executor-metrics.enabled=true \
  '-Dotel.jmx.metrics.experimental.included=tomcat.*,jetty.*' \
  -jar app.jar
```

If the Micrometer bridge also exports application pool bindings (`executor.*`), filter or select one metric family to avoid double counting.

To roll back, remove the setting or set `OTEL_INSTRUMENTATION_EXECUTOR_METRICS_ENABLED=false` (or `-Dotel.instrumentation.executor-metrics.enabled=false`) and restart the JVM, or remove `executor_metrics` from declarative configuration. See the [released executor metrics reference](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/EXECUTOR-METRICS.md).

## Profiling

Java 11 and later can collect experimental JFR profiles and export local JFR files or upload JFR over HTTP. See the [Java profiling guide](../profiling/java.md).

## Security

Security is opt-in. See [Java Security](../security/java.md) to send findings and runtime SBOM snapshots over Security Wire v1.
