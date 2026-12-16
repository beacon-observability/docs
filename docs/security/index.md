---
sidebar_position: 4
title: Security
description: Enable released Beacon Security runtimes and export findings and runtime SBOM records.
---

# Security

Beacon Security is an optional capability inside the normal zero-code packages
for Java, Python, Node.js, .NET and PHP. Ruby distributes an opt-in gem with
explicit Rack/SDK setup. Security is disabled by default.

| Language | Version used by this guide | Runtime scope | Deployment |
| --- | --- | --- | --- |
| [Java](java.md) | [1.5.3](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.3) | The complete Java Agent | One Agent JAR |
| [Python](python.md) | [1.5.1](https://github.com/beacon-observability/beacon-python/releases/tag/v1.5.1) | Standard-GIL CPython 3.11–3.14 | The existing `beacon` command |
| [Node.js](nodejs.md) | [4.1.2](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.2) | Node.js 22.22.3+ or 24.11.1+ | The existing package with ESM preload |
| [.NET](dotnet.md) | [1.1.5](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.5), experimental | CoreCLR .NET 10–11: Linux glibc x64, Windows x64, macOS ARM64 | The existing `beacon-dotnet run` command |
| [PHP](php.md) | [1.3.3](https://github.com/beacon-observability/beacon-php/releases/tag/v1.3.3), experimental | PHP 8.2–8.4, Linux glibc x86_64 | The existing installer and Agent runtime |
| [Ruby](ruby.md) | [1.3.2](https://github.com/beacon-observability/beacon-ruby/releases/tag/v1.3.2) / gem 0.4.2 | Linux CRuby 3.3/3.4/4.0 | GitHub gem and Rack middleware |
| [C++](cpp.md) | [0.1.1](https://github.com/beacon-observability/beacon-cpp/releases/tag/v0.1.1) | Debian 13 x86_64 | Optional static library and explicit reporting |

[Java 1.5.3](java.md#migration), [Python 1.5.1](python.md#migration), [Ruby Security 0.4.2](ruby.md#migration), [Node.js 4.1.2](nodejs.md#migration), [.NET 1.1.5](dotnet.md#migration) and [C++ 0.1.1](cpp.md) require a Security Wire v1 receiver for remote export.
Choose HTTP or gRPC explicitly. The default mode is `none`.
[PHP 1.3.3](php.md#migration) also requires Security Wire v1 and supports HTTP/protobuf only. Remote export defaults to `none`.

Runtime SBOM collection is on
by default within the enabled Security lifecycle. Process-local diagnostic
files remain off unless explicitly enabled.

Findings describe bounded modeled-flow observations or candidate risks. They
are not confirmation that an application is vulnerable. Start with the guide
for the application's runtime and validate the findings and inventory at the receiver before
rolling the configuration out broadly.

Java 1.5.2, Python 1.5.0, Node.js 4.1.1, .NET 1.1.4, PHP 1.3.2, and Ruby Security 0.4.1
use OpenTelemetry Logs and include the string attribute `language_version` on both finding and runtime SBOM
LogRecords. Read it from the LogRecord attributes to identify the language
runtime version of the instrumented process. Java reports the major version,
for example `8` or `21`.

## Interpret findings

See [Findings and evidence](findings.md) for code risk, request attack evidence,
unassessed outcomes, per-request counts, trace correlation, and evidence sampling.
It lists minimum Java, Node.js, and Python versions and schema v1/v2 differences;
these do not imply PHP, .NET or Ruby parity. See [.NET Security](dotnet.md) for
its released scope. Ruby findings always retain unknown attack evidence and
approximate correlation; see [Ruby Security](ruby.md) for its coverage.

## Finding export policy {#finding-export-policy}

Java 1.5.3, Node.js 4.1.2, Python 1.5.1, Ruby 1.3.2, C++ 0.1.1, PHP 1.3.3, and .NET 1.1.5 filter `no_evidence` events by default, so an absent event does not mean no risk was detected. Set `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED=true` to include them; the default is `false`. See [Findings and evidence](findings.md) for status meanings, same-request upgrades, and delivery limits.

For the shared event contract, schemas, and conformance vectors, see the [Beacon Security specification](https://github.com/beacon-observability/beacon-spec/blob/main/SECURITY-SPEC.md).
