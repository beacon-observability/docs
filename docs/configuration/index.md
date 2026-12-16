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

[Java 1.5.3](../security/java.md#migration) and [Ruby Security 0.4.2](../security/ruby.md) ignore OTLP Logs settings. Set `BEACON_SECURITY_ENABLED=true`, choose `http` or `grpc` for `BEACON_SECURITY_EXPORTER_MODE` (default `none`) and set `BEACON_SECURITY_EXPORTER_ENDPOINT` to a compatible receiver.

[C++ 0.1.1](../security/cpp.md) uses the same transport variables. Build with `BEACON_SECURITY=ON` and link `beacon::security`. gRPC also needs `BEACON_SECURITY_GRPC=ON` and HTTP/2 support in libcurl.

[Node.js 4.1.2](../security/nodejs.md#migration) uses the dedicated Security mode, endpoint and `BEACON_SECURITY_EXPORTER_HEADERS`. OTLP Logs settings no longer route findings or inventory.

## Security Logs

[.NET Security](../security/dotnet.md) reuses the existing OpenTelemetry Logs provider, resource identity and OTLP configuration. Configure a Logs pipeline at the receiver and use `OTEL_LOGS_EXPORTER=otlp`. Logs-specific endpoint, protocol and header settings override their shared equivalents. Security settings are environment variables; the .NET Security integration does not add YAML or App.config bindings.

Java 1.5.1–1.5.2 Security uses the same Logs export pipeline. Event time and occurrence
identity are native metadata; see the [Java log migration](../security/java.md#native-log-output-and-migration).
