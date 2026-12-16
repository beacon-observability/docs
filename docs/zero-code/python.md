---
sidebar_position: 2
title: Python
description: Run a Python application through the Beacon command.
---

# Python zero-code instrumentation

Beacon Python 1.5.1 supports the documented zero-code workflow on Python 3.10
through 3.14. Install it in the same virtual environment as the application.

## Install

Choose the extra that matches the application:

```bash
# FastAPI; use flask or requests for those integrations
python -m pip install --upgrade 'beacon-otel[fastapi]==1.5.1'
```

## Upgrade to 1.5.1

If you use Security, [prepare a Wire v1 receiver](../security/python.md#migration) **before upgrading**. A Logs-only receiver will stop receiving findings and runtime SBOMs.

Keep your existing extras when upgrading [beacon-otel](https://pypi.org/project/beacon-otel/1.5.1/). Include `profiling` if you use the profiler. Check your lockfile for the core dependencies `protobuf>=6.33.6,<7` and `grpcio>=1.78.0,<2`. OpenTelemetry Core stays at `1.45.2` and Contrib at `0.66b2`. Run `python -m pip check` and restart the application.

## Run

```bash
export OTEL_SERVICE_NAME=my-python-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
beacon uvicorn myapp:app
```

Replace `uvicorn myapp:app` with the application's existing command. `beacon --version` verifies which distribution is active.

## Container image

The [published image](https://github.com/beacon-observability/beacon-python/actions/runs/49714433419) uses standard-GIL CPython 3.13 on Debian Bookworm (glibc). One tag covers Linux `amd64` and `arm64`. Check the launcher version:

```bash
docker run --rm ghcr.io/beacon-observability/beacon-python:1.5.1 beacon --version
```

The image includes Requests instrumentation and the profiler. Profiling and Security default to off. Supply your own application and dependencies. For example, build from a directory containing `app.py` and `requirements.txt`. Pin the multi-platform index for reproducible deployments.

```dockerfile
FROM ghcr.io/beacon-observability/beacon-python:1.5.1@sha256:6b518a0724acf1aef19243e001538518a0da2fc88c49c0cb03a047c1c37341be
USER root
WORKDIR /srv/app
COPY requirements.txt .
RUN /opt/beacon-python/bin/pip install --no-cache-dir -r requirements.txt && /opt/beacon-python/bin/pip check
COPY app.py .
USER 65532:65532
CMD ["beacon", "python", "app.py"]
```

For other frameworks, add the matching instrumentation extra to your requirements and preserve the pinned Beacon and OpenTelemetry versions. Pass `OTEL_SERVICE_NAME` and a receiver address reachable from the container at runtime. Keep the bundled virtual environment in this image. Copying it into another runtime or using the image as an init container is unsupported.

## Debugging and diagnostics

The Beacon Python 1.5.1 zero-code entry point does not provide a unified SDK debug-log switch. `OTEL_LOG_LEVEL=debug` does not automatically configure Python `logging` levels. For detailed logs, use the application's existing logging configuration to set the `opentelemetry` logger to `DEBUG` and attach an output handler.

For an initial check without application source changes, add console Span output while retaining OTLP export:

```bash
beacon --version
OTEL_TRACES_EXPORTER=otlp,console \
  beacon uvicorn myapp:app > beacon-python-diagnostic.log 2>&1
```

Keep the service name, OTLP endpoint, and protocol above. Send a request through a supported framework and inspect Spans in the file. Console output helps distinguish missing Spans from receiver export failures; it neither confirms OTLP delivery nor enables SDK debug logs.

Return to the normal launch command, remove the additional `console` exporter, and restore application logging levels after troubleshooting.

## Profiling

Python can export profiles as multipart pprof over HTTP or write gzip pprof files locally. See the [Python profiling guide](../profiling/python.md).

## Security

The same `beacon-otel` wheel contains opt-in Security for standard-GIL CPython
3.11 through 3.14. See the [Python Security guide](../security/python.md).

## Instrumentation extras

Install only the plugins needed by your application, for example
`python -m pip install --upgrade 'beacon-otel[fastapi,redis,pymysql]==1.5.1'`. `[all]` installs the
51 supported instrumentation plugins; `[all,profiling]` also includes profiling.
The base package stays minimal. Extras install plugins, not application frameworks
or database clients. Installing all plugins applies their combined dependency
constraints; selected extras minimize dependency conflicts.
