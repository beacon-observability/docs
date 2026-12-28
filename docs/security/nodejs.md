---
sidebar_label: Node.js
sidebar_position: 3
title: Node.js Security
description: Enable Beacon Security through the Node.js ESM preload.
---

# Node.js Security

Beacon Node.js 4.1.3 includes Security in
`@beacon-observability/nodejs`. Applications normally install only that
complete package. Security requires Node.js 22.22.3+ or 24.11.1+ because it
uses synchronous module hooks for scoped source transformation.

## Enable Security

Use the ESM `--import` preload. The CommonJS `--require` preload still starts
normal telemetry and profiling but cannot activate Security transformation.

Replace the example URL with a Security Wire v1 receiver. A generic OTLP Logs endpoint cannot accept these requests.

```bash
npm install --save-exact @beacon-observability/nodejs@4.1.3

export NODE_OPTIONS="--import @beacon-observability/nodejs/register"
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_NODE_INCLUDE=/srv/app
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES=service.namespace=shop
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:4318
node /srv/app/server.mjs
```

`BEACON_SECURITY_NODE_INCLUDE` selects application source roots. Package
dependencies, Node.js built-ins, and explicitly excluded roots are not
transformed.

## Findings and analysis

Per-request occurrences and request-specific attack evidence are available from
1.3.0; schema v2 is available from 2.0.0. This page uses 4.1.3, with
Security Wire v1 `event_id` identifying the request occurrence. Detail sampling is independent
of occurrence export and trace sampling; empty evidence arrays may be omitted,
and sampling alone does not mean truncation. Online bodies have no cumulative
occurrence total; consumers aggregate received occurrences after deduplication.
See [Findings and evidence](findings.md) for `unknown`, `no_evidence`, `suspected`,
evidence upgrades, and delivery limits. No status guarantees successful exploitation.

SQL analysis defaults to `unknown`. Set `BEACON_SECURITY_ANALYSIS_SQL_DIALECT=ansi`
only for compatible SQL to enable the bounded lexical subset: quoted strings and
identifiers, doubled quote escapes, numbers, simple operators, and comments.
This is not a complete parser. Other dialects, backslash or dollar quoting,
unsupported syntax, imprecise taint, and inputs exceeding 8,192 UTF-16 code units or
64 taint marks remain `unknown`. Fixed bound values are separate from untrusted
templates assembled before preparation.

Shell analysis supports simple POSIX `sh`, `bash`, `dash`, `ksh`, and `zsh`
commands, quotes, escapes, and control separators. Expansion, redirection,
compound syntax, and other shells remain `unknown`. Ordinary argv and
fixed-destination path/query input are separate observations. Network allowlist
and filesystem-root policies are not implemented, so related boundary judgments
remain `unknown`; normalization does not establish safety. Byte strings are not
analyzed as a known textual dialect. See the
[version-pinned analysis reference](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.3/packages/security-nodejs/README.md).

### Exporting findings without attack evidence

4.1.3 excludes `no_evidence` findings from remote export and evidence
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
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | Select `http` or `grpc` for remote export. |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | Unset | HTTP base URL or gRPC authority. |
| `BEACON_SECURITY_EXPORTER_HEADERS` | Unset | Comma-separated `name=value` pairs with percent-encoded values. |
| `BEACON_SECURITY_NODE_INCLUDE` | Empty | Selects application source roots for finding collection. |
| `BEACON_SECURITY_NODE_EXCLUDE` | Empty | Excludes source roots and takes precedence over include. |
| `BEACON_SECURITY_FINDINGS_SAMPLE_SECONDS` | `300` | Full-evidence interval per finding in seconds. |
| `BEACON_SECURITY_ANALYSIS_SQL_DIALECT` | `unknown` | `ansi` enables the supported SQL lexical subset. |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | Also export `no_evidence` events. |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | Collects runtime SBOM while Security is enabled. |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | Enables process-local diagnostic files. |
| `BEACON_SECURITY_OUTPUT` | `./beacon-security-output/<instance-id>` | Sets the diagnostic directory. |

HTTP/protobuf appends `/v1/security/findings` and `/v1/security/sbom/snapshots`
to the base URL. For unary gRPC, use `grpc` with a channel authority such as
`https://host:port` without an RPC path. Per-signal overrides
`BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` and `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT`
take full HTTP URLs or gRPC authorities. A signal without an endpoint has no remote sender.

## Migrate from Logs {#migration}

1. Upgrade the receiver before the producer. Security 4.1.3 uses dedicated `beacon.security.v1` protobuf. Move Security routing and headers to the variables above. Ordinary Logs remain independent, with no dual writing or Logs fallback.
2. [Upgrade all three packages](../zero-code/nodejs.md) together. The preload shares the SDK Resource. Standalone integrations must supply that Resource explicitly. For Kubernetes, install the complete package in the application image and set the ESM preload and Security variables in the application container.
3. Verify request findings by `event_id` and check the complete runtime inventory on your receiver. Assemble every part and verify the full snapshot hash before replacing inventory. Local protocol checks do not establish DataKit compatibility, persistence or search visibility.

SBOM publishes the first successful inventory, changes and periodic refreshes.
`BEACON_SECURITY_SBOM_REFRESH_SECONDS` defaults to 300 seconds after each scan.
`BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` defaults to 1800 seconds for unchanged
inventory. Set both intervals equal to publish each successful scan. Local diagnostics
retain schema v2 and fingerprint v1. Local CycloneDX defaults to `full` when enabled.
Set `BEACON_SECURITY_SBOM_LOCAL_OUTPUT_MODE=package` to omit locations and redundant diagnostics.

Set `BEACON_SECURITY_ENABLED=false` and restart to disable Security. To roll back from 4.1.3 while keeping Security Wire v1, pin all three packages to `4.1.2`, restore the previous lockfile, and restart. For a full rollback to Logs-based export, restore all three packages at 4.1.1, the previous lockfile, OTLP Logs routing and profile tag mappings, then restart. See the [versioned protocol guide](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.3/packages/security-nodejs/WIRE-PROTOCOL.md).
