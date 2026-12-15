---
sidebar_label: C++
title: C++ Security
description: Build the optional C++ library and verify modeled findings and loaded-image snapshots over Security Wire v1.
---

# C++ Security

[Beacon C++ v0.1.1](https://github.com/beacon-observability/beacon-cpp/releases/tag/v0.1.1)
disables Security at build time and runtime by default. Applications describe the flow
from an input to a sink. The SDK has no automatic hooks and cannot establish exploitability.

## Build the example

Follow the [C++ SDK guide](../cpp.md) through the first CMake configuration step.
Install `libssl-dev` and `zlib1g-dev` as well. From the extracted source root,
reuse the configured build directory and install into a fresh prefix.
For optional unary gRPC, add `-DBEACON_SECURITY_GRPC=ON` to the first command
and use libcurl with HTTP/2 support.

```bash
cmake -S . -B build -DBEACON_SECURITY=ON
cmake --build build --parallel 3
cmake --install build --prefix "$PWD/install-security"
cmake -S beacon/security/example -B build/app -DCMAKE_PREFIX_PATH="$PWD/install-security"
cmake --build build/app
BEACON_SECURITY_ENABLED=true ./build/app/report
```

The [example](https://github.com/beacon-observability/beacon-cpp/blob/v0.1.1/beacon/security/example/main.cc)
models a file lookup without opening a file. Remote export defaults to `none`.
In your application, use `find_package(beacon-security CONFIG REQUIRED)` and link
`beacon::security`. Create one `Security` client per process after fork using the tracer’s
SDK Resource. Call `Report` at the sink while the relevant span is active for optional
trace correlation. Supply structural labels only. Omit secrets and raw request values.

## Export to a receiver

Use a Security Wire v1 receiver independent of Trace and OTLP Logs. Set these variables
before constructing the client. Replace the example HTTP base URL with your receiver’s URL.

```bash
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:9529
./build/app/report
```

HTTP sends protobuf to `/v1/security/findings` and `/v1/security/sbom/snapshots`
under the base URL. For a gRPC build, switch the mode to `grpc` and use an authority
with a scheme and no RPC path, such as `http://127.0.0.1:4317`. Use HTTPS off loopback.
See the [transport settings](https://github.com/beacon-observability/beacon-cpp/blob/v0.1.1/beacon/security/README.md#configuration)
for client certificates and per-signal overrides.

With Security enabled, runtime SBOM collection defaults to on. It reports basenames
of loaded images visible during the scan, without inferring package versions,
hashes or statically linked dependencies. Set `BEACON_SECURITY_SBOM_ENABLED=false`
to skip scans. Findings marked `no_evidence` are filtered by default.

## Verify and stop

Compare the printed `event` and `collection` IDs with receiver records.
Check `config_error`, `findings_accepted`, `parts_accepted` and `lost`.
An unsupported gRPC configuration disables remote export without falling back to Logs.
Use `Inspect()` for diagnostics. There are no payload files or disk replay.
Call `Flush(timeout)` before `Shutdown(timeout)`. If shutdown times out, keep the
client and module alive and retry until shutdown returns true before unloading.

The [release manifest](https://github.com/beacon-observability/beacon-cpp/releases/download/v0.1.1/release-manifest.json)
records mTLS checks with local HTTP and gRPC receivers on Debian 13 x86_64 with Logs disabled.
These checks establish neither DataKit interoperability nor backend persistence.
