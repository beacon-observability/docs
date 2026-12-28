---
sidebar_label: Python
sidebar_position: 2
title: Python Security
description: Enable Beacon Security through the existing beacon command.
---

# Python Security

Beacon Python 1.5.2 includes Security in the `beacon-otel` wheel. It supports
standard-GIL CPython 3.11 through 3.14 and uses the existing `beacon` command;
there is no separate Security distribution.

## Migrate from Logs {#migration}

Before upgrading to [1.5.2](https://github.com/beacon-observability/beacon-python/releases/tag/v1.5.2) from a Logs-based release, prepare a Security Wire v1 protobuf receiver for findings and runtime SBOMs. A Logs-only receiver will stop receiving both. Security defaults to off. Even when enabled, remote export defaults to `none`. Neither `OTEL_LOGS_EXPORTER` nor `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` configures Security.

Follow the [upgrade steps](../zero-code/python.md) with your existing extras. Choose one transport below and replace the example URL with your receiver.

### HTTP

Use a base URL. Beacon appends `/v1/security/findings` and `/v1/security/sbom/snapshots` for the two POST requests (`application/x-protobuf`).

```bash
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:8080
```

### gRPC

Use a URL without a path. The receiver must implement `ExportFindings` and `PublishSbom` on `beacon.security.v1.SecurityExportService`.

```bash
export BEACON_SECURITY_EXPORTER_MODE=grpc
export BEACON_SECURITY_EXPORTER_ENDPOINT=https://security.example.com:443
```

### Enable and verify

In the same shell, set the application module prefix and restart with the application's usual command prefixed by `beacon`. Keep the normal telemetry settings.

```bash
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_PYTHON_INCLUDE=orders
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES=service.namespace=shop
beacon uvicorn orders.asgi:application --host 0.0.0.0 --port 8000
```

Check both signals separately at the receiver after restarting. Restart again after changing exporter settings.

- **Findings** — Send a request through a modeled flow. Without a module prefix, SBOM can still run but application modules are not transformed. Deduplicate retries by `event_id`. The stable fingerprint is `finding_id`.
- **SBOM** — Expect the first successful collection, then dependency changes and periodic resends. Collection runs asynchronously every 300 seconds by default. Unchanged inventories are due for resend after 1,800 seconds. Assemble all parts for a `collection_id` before replacing the last complete snapshot. Ignore duplicates and older collections. A complete empty snapshot clears inventory.

A successful response can contain individual rejections. Check `delivery()` for per-signal failures and losses. Retries are bounded and there is no durable replay. Receiver acknowledgment alone cannot confirm backend storage.

### Historical records and rollback {#native-log-output-and-migration}

For 1.5.0 Logs, parse the compact v2 JSON Body once. Read native `time_unix_nano`, LogRecord attributes `event_id` and `language_version`, and Body `finding_id`. The older 1.3.0 envelope uses `message`. Keep the corresponding decoders for historical data. Optional local evidence JSONL retains the diagnostic wrapper with decimal-string `time_unix_nano`, `body` and `attributes`, independent of remote export.

To roll back, reinstall 1.5.0 with the same extras and matching profiler if used, restore the Logs configuration and receiver, then restart.

Security supports synchronous and asynchronous HTTPX 0.29 clients starting with 1.5.0.

## Findings and analysis

Per-request occurrences and request-specific attack evidence are available from
1.2.0; schema v2 is available from 1.2.3. Detail sampling is independent
of occurrence export and trace sampling; empty evidence arrays may be omitted,
and sampling alone does not mean truncation. Wire events have no cumulative
occurrence total; consumers aggregate received occurrences after deduplication.
See [Findings and evidence](findings.md) for `unknown`, `no_evidence`, `suspected`,
evidence upgrades, and delivery limits. No status guarantees successful exploitation.

SQL analysis defaults to `unknown`. Set `BEACON_SECURITY_ANALYSIS_SQL_DIALECT=ansi`
only for compatible SQL to enable the bounded lexical subset: quoted strings and
identifiers, doubled quote escapes, numbers, simple operators, and comments.
This is not a complete parser. Other dialects, backslash or dollar quoting,
unsupported syntax, imprecise taint, and inputs exceeding 8,192 Unicode code points or
64 taint marks remain `unknown`. Fixed bound values are separate from untrusted
templates assembled before preparation.

Shell analysis supports simple POSIX `sh`, `bash`, `dash`, `ksh`, and `zsh`
commands, quotes, escapes, and control separators. Expansion, redirection,
compound syntax, and other shells remain `unknown`. Ordinary argv and
fixed-destination path/query input are separate observations. Network allowlist
and filesystem-root policies are not implemented, so related boundary judgments
remain `unknown`; normalization does not establish safety. Byte strings are not
analyzed as a known textual dialect. See the
[version-pinned analysis reference](https://github.com/beacon-observability/beacon-python/blob/v1.5.2/beacon-otel/README.md).

### Exporting findings without attack evidence

Since 1.5.1, Beacon Python excludes `no_evidence` findings from remote export and evidence
JSONL by default. Set `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED=true` to restore
their export. `unknown` and `suspected` remain eligible, and SBOM is unaffected.
Filtering happens before queue admission and is not export loss; internal
detection, same-request deduplication, and upgrades still run. Local finding
snapshots and span summaries can retain excluded observations. `no_evidence`
is not a safety verdict, and an absent exported event does not prove no risk
was detected.

## Configuration reference

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | Enables the Security lifecycle and runtime SBOM. |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | Choose `http` or `grpc` for remote export. |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | Unset | Base URL with `http://` or `https://`. A signal without an effective endpoint stays local. |
| `BEACON_SECURITY_EXPORTER_HEADERS` | Unset | Comma-separated `key=value` pairs with percent-encoded values. Keep credentials out of URLs. |
| `BEACON_SECURITY_EXPORTER_COMPRESSION` | `gzip` | Use `none` to disable compression. |
| `BEACON_SECURITY_EXPORTER_TIMEOUT_MS` | `10000` | Request timeout in milliseconds. |
| `BEACON_SECURITY_SBOM_REFRESH_SECONDS` | `300` | Delay between collections. |
| `BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` | `1800` | Resend interval for unchanged inventory. |
| `BEACON_SECURITY_PYTHON_INCLUDE` | Empty | Selects application module prefixes for finding collection. |
| `BEACON_SECURITY_PYTHON_EXCLUDE` | Empty | Excludes module prefixes and takes precedence over include. |
| `BEACON_SECURITY_FINDINGS_SAMPLE_SECONDS` | `300` | Full-evidence interval per finding in seconds. |
| `BEACON_SECURITY_ANALYSIS_SQL_DIALECT` | `unknown` | `ansi` enables the supported SQL lexical subset. |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | Also export `no_evidence` events. |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | Collects runtime SBOM while Security is enabled. |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | Enables process-local diagnostic files. |
| `BEACON_SECURITY_OUTPUT` | `./beacon-security-output/<instance-id>` | Sets the diagnostic directory. |
| `BEACON_SECURITY_EVIDENCE_FILE` | Unset | Sets an optional diagnostic JSONL file. |

Both `BEACON_SECURITY_FINDINGS_EXPORTER_ENABLED` and `BEACON_SECURITY_SBOM_EXPORTER_ENABLED` default to `true` and respect mode `none`. Override the base endpoint per signal with `BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` or `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT`. Supply the full path for HTTP overrides and no path for gRPC. For custom trust use `BEACON_SECURITY_EXPORTER_TLS_CA_FILE`. For mutual TLS set both `BEACON_SECURITY_EXPORTER_TLS_CERT_FILE` and `BEACON_SECURITY_EXPORTER_TLS_KEY_FILE`.

## Kubernetes and Gunicorn

Install `beacon-otel==1.5.2` in the application image and follow the
[version-pinned Deployment example](https://github.com/beacon-observability/beacon-python/blob/v1.5.2/beacon-otel/examples/kubernetes/deployment.yaml).
No Security sidecar or init container is needed.

Gunicorn must initialize telemetry after each worker fork. Use the release's
`beacon_security.gunicorn` configuration, do not prefix that command with
`beacon`, and do not enable `preload_app`.

Remove `BEACON_SECURITY_ENABLED` or set it to `false` to disable Security while
leaving normal zero-code telemetry active.
