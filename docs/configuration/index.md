---
sidebar_position: 3
title: Common configuration
description: Configure service identity, OTLP transport, resources, and authentication.
---

# Common configuration

Beacon server-side agents use standard OpenTelemetry environment variables for telemetry export. For browser RUM receiver and TOML settings, see [Rumable](../rumable.md).

| Variable | Purpose | Example |
| --- | --- | --- |
| `OTEL_SERVICE_NAME` | Stable logical service name | `checkout-api` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Base OTLP receiver URL | `http://collector:4317` |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | Transport accepted by the receiver | `grpc` or `http/protobuf` |
| `OTEL_EXPORTER_OTLP_HEADERS` | Comma-separated request headers | `authorization=Bearer%20token` |
| `OTEL_RESOURCE_ATTRIBUTES` | Extra resource identity | `service.version=1.4.0,deployment.environment.name=prod` |

Use port `4317` for OTLP/gRPC and `4318` for OTLP/HTTP unless the receiver is configured differently. Signal-specific variables such as `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` override the shared endpoint.

## Minimal configuration

```bash
export OTEL_SERVICE_NAME=checkout-api
export OTEL_EXPORTER_OTLP_ENDPOINT=http://collector:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
```

Do not put credentials directly in process arguments or committed files. Inject headers from the deployment platform's secret store.


## Security Wire v1

[Java 1.5.5](../security/java.md#migration) and [Ruby Security 0.4.2](../security/ruby.md) ignore OTLP Logs settings. Set `BEACON_SECURITY_ENABLED=true`, choose `http` or `grpc` for `BEACON_SECURITY_EXPORTER_MODE` (default `none`) and set `BEACON_SECURITY_EXPORTER_ENDPOINT` to a compatible receiver.

[C++ 0.1.1](../security/cpp.md) uses the same transport variables. Build with `BEACON_SECURITY=ON` and link `beacon::security`. gRPC also needs `BEACON_SECURITY_GRPC=ON` and HTTP/2 support in libcurl.

[Node.js 4.1.4](../security/nodejs.md#migration) uses the dedicated Security mode, endpoint and `BEACON_SECURITY_EXPORTER_HEADERS`. OTLP Logs settings no longer route findings or inventory.

[.NET 1.1.7](../security/dotnet.md#migration) requires automatic SDK setup and dedicated Security exporter settings. Configure authentication and TLS separately. Security ignores OTLP endpoints and credentials.

[PHP 1.3.5](../security/php.md#migration) uses Security Wire v1 over HTTP/protobuf only (requiring PHP `ext-curl` with asynchronous DNS) and ignores OTLP Logs settings.

## Database component aliases

Use `BEACON_SERVICE_MAPPING` (comma-separated `key=alias` entries) to set `db.system.alias` on eligible database client spans without changing `peer.service` or original database attributes. See [Java database aliases](../zero-code/java.md#db-alias), [PHP database aliases](../zero-code/php.md#db-alias), and [.NET database aliases](../zero-code/dotnet.md#db-alias) for supported drivers, scopes, and DBM interaction.

## Security Logs

.NET 1.1.4 uses the OpenTelemetry Logs pipeline for Security.

Java 1.5.1–1.5.2 Security uses the same Logs export pipeline. Event time and occurrence
identity are native metadata; see the [Java log migration](../security/java.md#native-log-output-and-migration).
