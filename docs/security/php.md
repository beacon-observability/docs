---
sidebar_label: PHP
sidebar_position: 4
title: PHP Security
description: Enable experimental Security and runtime SBOM in the released Beacon PHP Agent.
---

# PHP Security

Beacon PHP 1.3.3 includes experimental Security in the normal Agent runtime. It is disabled by default and uses the same native extension and installation lifecycle as [PHP zero-code instrumentation](../zero-code/php.md).

## Migrate from Logs {#migration}

Before [upgrading to 1.3.3](../zero-code/php.md), prepare a Security Wire v1 HTTP/protobuf receiver. Retire Security LogRecord parsers for the new traffic. There is no dual write or fallback to OTLP Logs. Ordinary Logs and local diagnostic JSONL keep their formats.

HTTP requires PHP `ext-curl` with asynchronous DNS. gRPC is unavailable. Security is off by default. Even when enabled, remote export defaults to `none`. For CLI, replace the example base URL and run:

```bash
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=https://security.example.com
php public/index.php
```

Beacon appends `/v1/security/findings` and `/v1/security/sbom/snapshots`. Use `BEACON_SECURITY_EXPORTER_HEADERS` for credentials or configure mutual TLS. URLs cannot contain credentials, query strings or fragments. Per-signal overrides `BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` and `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT` require full URLs including paths.

The installer option `--enable-security` enables collection only. Pass exporter settings to each FPM pool and restart workers. Check both signals at the receiver. Neither `doctor` nor HTTP 200 proves per-event acceptance or storage.

To roll back, restore the 1.3.2 installer, runtime and matching Security Logs receiver and parser together. Remove dedicated exporter settings and restart.

## Configuration and coverage

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | Enables Security. |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | Set `http` for remote export. |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | Unset | Receiver base URL. A missing effective URL disables that signal. |
| `BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` | `1800` | Resend unchanged inventory when due. |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | Collects partial runtime SBOM while Security is enabled. |
| `BEACON_SECURITY_SBOM_REFRESH_SECONDS` | `300` | Positive refresh delay, checked at native Hook boundaries; no independent idle scheduling. |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | Include `no_evidence` findings; unknown/suspected remain eligible. |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | Enables local diagnostic snapshots. |
| `BEACON_SECURITY_OUTPUT` | System temporary directory + `/beacon-security` | Selects the diagnostic parent directory. |

Selected PDO, mysqli, file, command and cURL sinks observe bounded value correlations with current query, form and cookie inputs. Findings are conservative candidate observations, not confirmed vulnerabilities or blocking decisions. Transformed values and framework request bodies are outside this model.

Conventional CLI and PHP request lifecycles are covered. Long-running multi-request workers do not have request-reset integration. Runtime SBOM is explicitly partial and includes loaded extensions and Composer packages observed through included files.

The first collection runs synchronously. Selected hooks and explicit progress calls check refresh deadlines. Shutdown collects again. The Agent publishes the first inventory, changes and scheduled resends. Replace inventory only after receiving all parts. A failed scan leaves the last complete snapshot intact.

Use `--disable-security` and remove application overrides to disable collection. See the [1.3.3 Security reference](https://github.com/beacon-observability/beacon-php/blob/v1.3.3/docs/security.md#migration-and-rollback).
