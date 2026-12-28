---
sidebar_label: Ruby
sidebar_position: 5
title: Ruby Security
description: Enable the GitHub-distributed Beacon Ruby Security gem and verify findings and runtime inventories.
---

# Ruby Security

[Beacon Ruby v1.3.3](https://github.com/beacon-observability/beacon-ruby/releases/tag/v1.3.3)
distributes `beacon-security-0.4.2.gem` alongside its source archive. Security is
disabled by default and requires explicit Rack middleware and SDK setup.
Use the [Ruby download guide](../ruby.md) to verify the five Release assets first.
Install the verified GitHub gem with `gem install ./beacon-security-0.4.2.gem --no-document`.
RubyGems supplies dependencies including `google-protobuf` 4.36.2 and `grpc` 1.86.0,
but does not host this release. [Upgrade the receiver first](#migration).

## Application setup

After installing the downloaded gem, use these Gemfile entries:

```ruby
gem 'beacon-security', '= 0.4.2'
gem 'opentelemetry-sdk'
gem 'rack'
```

Load Rack and optional clients before starting Security. In a Rack application's
`config.ru`, after configuring the application's OpenTelemetry providers:

```ruby
require 'rack'
require 'net/http'
# require 'pg'
# require 'mysql2'
require 'opentelemetry/sdk'
require 'beacon/security'

OpenTelemetry::SDK.configure
security = Beacon::Security.start
use Beacon::Security::Middleware, runtime: security
run MyApplication
```

Place Security middleware inside the OTel Rack server-span middleware for trace
correlation. Security shares the SDK Resource. Replace the example URL with the base URL of a Security Wire v1 receiver.

```bash
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:9529
bundle exec rackup
```

Start once per worker after fork. On shutdown call `security.force_flush`, then
`security.shutdown`, then flush/shut down the application's OTel providers.
Clients loaded later need an explicit `Beacon::Security::Hooks.install` call.

## Configuration and scope

HTTP appends `/v1/security/findings` and `/v1/security/sbom/snapshots` to the base URL.
For gRPC use `grpc` and an authority URL such as `http://127.0.0.1:4317` without an RPC path.
Use `https` for verified TLS in either mode. Per-signal overrides
`BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` and `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT`
take complete HTTP URLs or gRPC authorities.

| Variable | Default | Meaning |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | Enable the runtime. |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | Select `http` or `grpc` for remote delivery. |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | unset | Without an effective endpoint the signal stays local. |
| `BEACON_SECURITY_FINDINGS_EXPORTER_ENABLED` | `true` | Allow finding export. |
| `BEACON_SECURITY_SBOM_EXPORTER_ENABLED` | `true` | Allow inventory export. |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | Include `no_evidence` findings; unknown/suspected remain eligible. |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | Collect activated gems while Security is enabled. |
| `BEACON_SECURITY_SBOM_REFRESH_SECONDS` | `300` | Positive delay after collection; invalid/zero values use 300. |
| `BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` | `1800` | Minimum interval before resending unchanged inventory; invalid/zero values use 1800. |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | Enable process-local diagnostics. |
| `BEACON_SECURITY_OUTPUT` | `beacon-security-output` | Diagnostic directory. |
| `BEACON_SECURITY_EVIDENCE_FILE` | unset | Optional findings JSONL, only when local output is enabled. |

Rack flat query/header values are correlated with selected PG/mysql2 SQL template,
Kernel system/spawn, File and Net::HTTP calls. Bound SQL parameter values are
excluded from template matching. Authorization and cookie headers are excluded.
No request values, SQL or shell text are exported. An application route override
must be a static template, never a raw request path.

This is bounded substring correlation: unrelated equal strings can match and
transformed values can lose matches. Findings use fingerprint v1,
`precision=approximate`, `collection_complete=false` and attack evidence `unknown`.
They are invocation observations, not confirmed vulnerabilities. Body capture,
async propagation, streaming bodies, sanitizer/attack analysis, Rails-specific
adapters and other client APIs are outside the model.

Each request retains at most 64 sources (4096 bytes each, 65,536 bytes total),
128 fingerprints and 1024 sink observations. Query/sink inputs over 65,536 bytes
are not analyzed. Findings and SBOM have separate 1024-entry queues and independent retries.
Overflow can lose records. There is no durable replay.

Runtime inventory observes at most
10,000 activated gems. It publishes the first valid inventory and any changes to
the activated gem list. It resends unchanged inventory on the next collection
after the minimum resend interval. Consumers must assemble every part before
replacing a large inventory.
Linux procfs and boot-time clocks supply process timing; unsupported timing emits
no inventory.

## Migrate from Logs {#migration}

Upgrade the receiver to support Security Wire v1 protobuf (`beacon.security.v1`,
`beacon-security-proto-v1`) for both signals. Require it to assemble every SBOM part
and verify the full snapshot hash before replacing inventory. If your receiver
only supports OTLP Logs, stay on Ruby v1.3.1 with Security 0.4.1.

Remove the `logger:` argument to `Beacon::Security.start`. Security 0.4.2 ignores
host Logs settings and never dual-writes. Keep application Logs configured separately.
Local diagnostics retain compact schema v2 JSON without `observed_at` or `occurrence_id`.
To roll back, restore v1.3.1, gem 0.4.1, the old lockfile, Logs initialization and
matching LogRecord consumer together. Restart and verify both signals.

## Verify delivery

From the extracted source root, run this probe with the export settings above
and a compatible test receiver. The development bundle needs database client
libraries and MySQL development headers.

```bash
cd security
BUNDLE_FROZEN=true bundle install
BEACON_VALIDATION_RUN="ruby-wire-$(date +%s)" bundle exec python3 test/collector_smoke.py
```

Match the probe’s finding and inventory IDs in the backend. Neither a successful
flush nor a Trace Collector or legacy Logs test proves storage. Earlier receiver
tests found gaps in snapshot hash validation and equal-timestamp metadata.
DataKit and backend acceptance remain unconfirmed. See the [test limits](https://github.com/beacon-observability/beacon-ruby/blob/v1.3.3/security/ACCEPTANCE.md) and [configuration reference](https://github.com/beacon-observability/beacon-ruby/blob/v1.3.3/security/README.md).

If data is missing, check `security.stats.snapshot` for configuration errors,
overflow, rejection and exhausted retries by signal. Check middleware order
and exercise a modeled input and sink. Set `BEACON_SECURITY_ENABLED=false`
and restart to disable Security.
