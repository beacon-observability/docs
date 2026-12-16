---
sidebar_position: 1
title: Java
description: Attach Beacon Java to an application with -javaagent.
---

# Java zero-code instrumentation

Beacon Java 1.5.3 ships as one Agent JAR, including the optional Security capability.

This guide uses [v1.5.3](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.3), based on official OTel Java Instrumentation v2.34.0. When upgrading an older release, migrate the [profiling configuration](../profiling/java.md#upgrade-from-13x). Since 1.3.5, `telemetry.distro.name` is `beacon-java-instrumentation`; update queries or filters that depend on the previous name.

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

Download the [JAR](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.3/beacon-javaagent-1.5.3.jar) in a staging directory and verify its [published checksum](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.3/beacon-javaagent-1.5.3.jar.sha256).

```bash
base=https://github.com/beacon-observability/beacon-java/releases/download/v1.5.3
jar=beacon-javaagent-1.5.3.jar
curl -fLO "$base/$jar" &&
curl -fLO "$base/$jar.sha256" &&
sha256sum -c "$jar.sha256" &&
cp "$jar" beacon-javaagent.jar
```

SHA-256 `2b40a3f993cf665139824c5c3f1acad4a227128e234d7072e151d98e422ccf75`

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

The [1.5.3 image](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/docker/javaagent/README.md) contains the same Agent JAR for Linux amd64 and arm64. It includes no JVM or application. Add this line to your application’s Dockerfile after its runtime `FROM` instruction. The digest pins both platforms.

```dockerfile
COPY --from=ghcr.io/beacon-observability/beacon-java:1.5.3@sha256:01f703456d45ad5af1549cdc78faa88fb55c9bf7eb0826097fd061e0e8025f33 /javaagent.jar /opt/beacon/javaagent.jar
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

MongoDB 3.x and custom instrumentation scopes are excluded. Database and peer attributes, service identity and span names stay unchanged. Grouping and display depend on the receiver. See [driver coverage](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/TRACE-DB-COMPONENT-ALIAS.md).

## Text log correlation

Java 1.5.3 can add missing `service.name`, `trace_id`, and `span_id` fields to existing text patterns without editing application logging configuration. Enable this at JVM startup; the default is `false`:

```bash
export OTEL_INSTRUMENTATION_LOGGING_PATTERN_INJECTION_ENABLED=true
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

The JVM option `-Dotel.instrumentation.logging.pattern-injection.enabled=true` is equivalent. Supported layouts are Logback classic 1.0+, Log4j 1.2 PatternLayout, and Log4j2 2.7+ PatternLayout; keep the corresponding MDC/context-data instrumentation enabled. JSON layouts and Log4j2 PatternSelector branches are excluded. The service name remains available outside a valid span, but the Agent does not generate Trace/Span IDs for those logs. See the [release logging reference](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/LOGGING.md).

## HTTP response trace ID

Java 1.5.3 can add the request SERVER trace ID to HTTP responses without application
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
[released configuration and verification scope](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/HTTP-RESPONSE-TRACE-ID.md).

## Profiling

Java 11 and later can collect experimental JFR profiles and export local JFR files or upload JFR over HTTP. See the [Java profiling guide](../profiling/java.md).

## Security

Security is opt-in. See [Java Security](../security/java.md) to send findings and runtime SBOM snapshots over Security Wire v1.
