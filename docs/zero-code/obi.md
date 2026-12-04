---
sidebar_position: 6
title: OBI (eBPF)
description: Collect Linux HTTP server traces and metrics with the standalone Beacon OBI executable.
---

# OBI eBPF instrumentation

Beacon OBI **0.1.0** is based on upstream OpenTelemetry eBPF Instrumentation 1.0.0. It attaches eBPF probes to a selected application without adding an application SDK. Beacon versions and upstream versions are independent.

The standalone archive was tested on Ubuntu 24.04 with kernel 6.11, CPython 3.14.3, HTTP/1 server requests, and a local OTLP HTTP/protobuf receiver.

## Download and verify the standalone executable

Download the Linux amd64 archive and checksum manifest from the [0.1.0 release](https://github.com/beacon-observability/beacon-obi/releases/tag/v0.1.0):

```bash
curl -fLO https://github.com/beacon-observability/beacon-obi/releases/download/v0.1.0/beacon-obi-0.1.0-linux-amd64.tar.gz
curl -fLO https://github.com/beacon-observability/beacon-obi/releases/download/v0.1.0/SHA256SUMS
sha256sum --check --ignore-missing SHA256SUMS
mkdir beacon-obi-0.1.0
tar -xzf beacon-obi-0.1.0-linux-amd64.tar.gz -C beacon-obi-0.1.0
cd beacon-obi-0.1.0
./obi --version
```

The command remains `obi`. Check that its output includes `Beacon OBI 0.1.0` and the release source commit. The release includes licenses, third-party notices, a component inventory, local build provenance, and a technical reference. It does not claim a Beacon artifact signature or GitHub build attestation; checksums detect corruption.

## Run

The host needs kernel BTF at `/sys/kernel/btf/vmlinux` and root privileges or equivalent probe capabilities. Leave the application running, then select its listening port and configure the receiver:

```bash
sudo env \
  OTEL_EBPF_OPEN_PORT=8080 \
  OTEL_SERVICE_NAME=my-service \
  OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 \
  OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf \
  OTEL_EBPF_ENFORCE_SYS_CAPS=true \
  OTEL_EBPF_JAVAAGENT_ENABLED=false \
  ./obi
```

Replace the port, service name, and endpoint. This command uses the retained upstream legacy environment configuration path. Keep Java injection disabled for the accepted 0.1.0 setup. Select only the intended application and avoid running another agent over the same target until duplicate telemetry has been checked.

## Run the container image

The [Beacon OBI image](https://github.com/beacon-observability/beacon-obi/pkgs/container/beacon-obi) uses the same version tag for Linux amd64 and arm64. Docker pulls the platform that matches the host. On both platforms, the image was tested against HTTP/1 server requests and a local OTLP HTTP/protobuf receiver.

```bash
docker run --rm --privileged --pid=host --network=host \
  -e OTEL_EBPF_OPEN_PORT=8080 \
  -e OTEL_SERVICE_NAME=my-service \
  -e OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 \
  -e OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf \
  -e OTEL_EBPF_ENFORCE_SYS_CAPS=true \
  -e OTEL_EBPF_JAVAAGENT_ENABLED=false \
  ghcr.io/beacon-observability/beacon-obi:0.1.0
```

Set the port, name, and receiver for your service. The Linux host needs kernel BTF. For a reproducible deployment, use the manifest digest from the package page. For Kubernetes deployment options, refer to the [upstream OBI Helm guide](https://opentelemetry.io/docs/zero-code/obi/setup/kubernetes-helm/) and validate the target cluster.

## Verify and diagnose

Send requests to the application. Verify the service name, nonzero trace/span identifiers, HTTP server spans with the expected response status, and `http.server.request.duration` observations in the receiver. Starting OBI successfully does not prove that telemetry arrived. A late metrics-upload message can appear after the exporter closes during shutdown; a successful exit does not establish lossless final flushing.

If data is absent, check the selected listening port, BTF availability, privileges, probe attachment logs, receiver reachability, and export errors. Add `OTEL_EBPF_LOG_LEVEL=debug` to the same command for diagnostics, then remove it afterward. Metadata and application details may appear in diagnostic logs.

## Upgrade and rollback

Verify each new archive, retain the previous executable and configuration, stop OBI with SIGTERM or Ctrl+C, and start one replacement with the same explicit settings. Check telemetry again. To roll back, stop the replacement and restart the retained executable. To remove instrumentation, stop OBI; application source changes are not required.

See the [versioned installation guide](https://github.com/beacon-observability/beacon-obi/blob/v0.1.0/beacon/INSTALLATION.md) for detailed scope and the [release record](https://github.com/beacon-observability/beacon-obi/releases/tag/v0.1.0) for artifact details. The downloaded upstream-derived source may contain additional features whose presence does not establish Beacon support.
