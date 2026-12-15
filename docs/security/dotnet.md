---
sidebar_label: .NET
sidebar_position: 4
title: .NET Security
description: Enable experimental Security and runtime assembly inventory in Beacon .NET.
---

# .NET Security

[Beacon .NET 1.1.5](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.5) includes experimental Security in the existing zero-code package. It is disabled by default and uses the normal [`beacon-dotnet run` launcher](../zero-code/dotnet.md).

## Enable and verify

Keep automatic SDK setup enabled (`OTEL_DOTNET_AUTO_SETUP_SDK=true`).
Replace the example URL with a receiver implementing Security Wire v1
(`beacon.security.v1` protobuf). An OTLP Logs endpoint alone cannot receive these messages.

```bash
export OTEL_SERVICE_NAME=my-dotnet-service
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:9529
beacon-dotnet run dotnet MyApp.dll
```

HTTP appends `/v1/security/findings` and `/v1/security/sbom/snapshots` to the base URL.
For managed gRPC over HTTP/2, choose `grpc` and use a server address such as
`https://receiver.example.com:443` without a path. Per-signal overrides
`BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` and `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT`
take complete HTTP URLs or gRPC server addresses.

Check the initial asynchronous assembly inventory, then exercise a modeled request.
Match event and collection IDs and original trace links in the backend. Assemble all
parts and verify the complete inventory SHA-256 before replacing the previous snapshot.
Installation status, legacy Logs tests and transport acknowledgments cannot establish
DataKit ingestion or backend searchability.

## Configuration

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | Enables the Security lifecycle. |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | Select `http` or `grpc` for remote delivery. |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | Unset | A signal without an effective endpoint has no remote delivery. |
| `BEACON_SECURITY_EXPORTER_HEADERS` | Unset | Comma-separated `name=value` pairs with percent-encoded values. |
| `BEACON_SECURITY_FINDINGS_EXPORTER_ENABLED` | `true` | Allow remote finding export. |
| `BEACON_SECURITY_SBOM_EXPORTER_ENABLED` | `true` | Allow remote inventory export. |
| `BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` | `1800` | Minimum interval for resending unchanged inventory. |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | Include `no_evidence` findings in online and local output. |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | Collects loaded assembly inventory while Security is enabled. |
| `BEACON_SECURITY_SBOM_REFRESH_SECONDS` | `300` | Positive integer delay after a completed collection; invalid or zero values use 300. |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | Separately enables local diagnostic output. |
| `BEACON_SECURITY_OUTPUT` | System temporary directory + `/beacon-security` | Snapshot parent directory; each process uses its instance UUID subdirectory. |
| `BEACON_SECURITY_EVIDENCE_FILE` | Unset | Optional finding JSONL path; requires Security and local output to be enabled. |

These are environment-variable bindings. Setting an output path alone does not enable local files. To disable Security, remove the enablement variable or set it to `false`, then restart the application.

## Coverage and compatibility

[Security CI](https://github.com/beacon-observability/beacon-dotnet/actions/runs/49568607387) covers CoreCLR .NET 10 and 11 on Linux glibc x64, Windows x64 and macOS ARM64. The [local Wire tests](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.5/beacon/security/VALIDATION.md) used Linux x64. Package availability does not extend this coverage. The .NET Framework transport is limited to HTTP with system trust. Its runtime hooks, cross-AppDomain identity and native AOT remain outside this validation scope.

The model tracks ASP.NET Core query values by string identity through the two-, three- and four-string `String.Concat` overloads. Supported sensitive calls observe file reads through `File.ReadAllText(string)`, ADO.NET text-command templates, asynchronous HTTP destinations and `Process.Start` invocations. Bound SQL parameter values do not taint a constant command template.

These are bounded candidate observations, not confirmed exploits or blocking decisions. Headers, cookies, request bodies, forms and transformations outside the concat model are not covered. File path boundaries and SQL dialect attack syntax are not assessed. Raw query values, SQL, command lines and scripts are not exported in finding fields.

Runtime inventory describes observed loaded CLR assembly names and assembly versions. It is not a full NuGet dependency graph, package-version mapping, artifact-hash inventory or reachability analysis. Collection is limited to 4,096 unique non-dynamic assembly identities; failed or incomplete scans do not replace the accepted snapshot. The first successful scan and changes trigger publication. Unchanged inventories are resent on the next scan after the resend interval. Findings and inventory use independent bounded queues and retries. Delivery is best effort.

## Optional local diagnostics

Enable `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED=true` separately when local snapshots are needed. The process directory contains `inventory.jsonl` for the latest complete inventory round and `finding.json` for the latest finding. An optional `BEACON_SECURITY_EVIDENCE_FILE` contains finding JSONL with an 8 MiB current file and one `.1` rotated file; use a distinct path per process.

Local writing is asynchronous and bounded. Overload or filesystem failure can lose diagnostics while Security Wire export continues independently. Files are neither a durable history nor a multi-process aggregation mechanism, and old process directories are not automatically removed. Return local output to `false` after diagnosis and manage retained files separately.

See the [versioned Security reference](https://github.com/beacon-observability/beacon-dotnet/tree/v1.1.5/beacon/security) for modeled calls, request budgets and contract provenance, and the [release notes](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.5) for release support and limitations.

## Migrate from Logs {#migration}

Before replacing 1.1.4, deploy a [Wire v1 receiver](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.5/beacon/security/WIRE-PROTOCOL.md) and configure Security headers and TLS independently. On modern .NET, use `BEACON_SECURITY_EXPORTER_TLS_CA_FILE` for custom PEM roots and pair `BEACON_SECURITY_EXPORTER_TLS_CERT_FILE` with `BEACON_SECURITY_EXPORTER_TLS_KEY_FILE` for mTLS. Keep credentials out of URLs.

Security shares SDK resource identity but never inherits OTLP endpoints or credentials.
There is no Logs fallback or dual writing. Ordinary telemetry keeps its existing settings.
Local diagnostics retain schema 2 and fingerprint v1. Set the mode to `none` and restart
to stop remote export while retaining enabled diagnostics. To restore Security over Logs,
reinstall [1.1.4](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.4),
restore its Logs configuration and consumer, then restart and verify both signals.
