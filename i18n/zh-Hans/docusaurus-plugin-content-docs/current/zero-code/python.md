---
sidebar_position: 2
title: Python
description: 通过 beacon 命令启动 Python 应用。
---

# Python 零代码接入

Beacon Python 1.5.1 的零代码流程支持 Python 3.10 至 3.14。请将它安装在应用使用的
同一个虚拟环境中。

## 安装

选择与应用框架匹配的 extra：

```bash
# FastAPI；使用 Flask 或 requests 时替换对应 extra
python -m pip install --upgrade 'beacon-otel[fastapi]==1.5.1'
```

## 升级到 1.5.1

使用 Security 时，请**先[准备 Wire v1 接收端](../security/python.md#migration)再升级**。仅支持 Logs 的接收端将无法收到安全发现和运行时 SBOM。

升级 [beacon-otel](https://pypi.org/project/beacon-otel/1.5.1/) 时保留原有 extras。使用性能分析时请包含 `profiling`。检查锁文件是否满足核心依赖 `protobuf>=6.33.6,<7` 和 `grpcio>=1.78.0,<2`。OpenTelemetry Core 仍为 `1.45.2`，Contrib 仍为 `0.66b2`。执行 `python -m pip check` 后重启应用。

## 启动

```bash
export OTEL_SERVICE_NAME=my-python-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
beacon uvicorn myapp:app
```

将 `uvicorn myapp:app` 替换为应用原有启动命令。可用 `beacon --version` 检查当前生效的版本。

## 容器镜像

[正式镜像](https://github.com/beacon-observability/beacon-python/actions/runs/49714433419) 使用 Debian Bookworm（glibc）和标准 GIL 的 CPython 3.13。Linux `amd64` 与 `arm64` 共用同一标签。可用以下命令检查启动器版本。

```bash
docker run --rm ghcr.io/beacon-observability/beacon-python:1.5.1 beacon --version
```

镜像预装 Requests 探针和性能分析组件。Profiling 与 Security 默认关闭。应用及其依赖需自行提供。以下示例在包含 `app.py` 和 `requirements.txt` 的目录中构建，通过固定多架构索引摘要确保部署使用同一版本。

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

使用其他框架时，请在依赖文件中加入对应的探针 extra，保留固定的 Beacon 和 OpenTelemetry 版本。运行时传入 `OTEL_SERVICE_NAME` 和容器内可达的接收端地址。请在此镜像中使用内置虚拟环境，不支持将其复制到其他运行环境或将此镜像用作初始化容器。

## 调试与诊断

Beacon Python 1.5.1 的零代码入口没有统一的 SDK 调试日志开关，`OTEL_LOG_LEVEL=debug` 不会自动配置 Python 的 `logging` 级别。需要详细日志时，通过应用已有的日志配置将 `opentelemetry` Logger 设为 `DEBUG` 并配置输出 Handler。

无需修改应用源码的初步诊断，可以在保留 OTLP 导出的同时增加控制台 Span 输出：

```bash
beacon --version
OTEL_TRACES_EXPORTER=otlp,console \
  beacon uvicorn myapp:app > beacon-python-diagnostic.log 2>&1
```

沿用上文的服务名、OTLP 地址和协议，访问一个受支持框架的接口，再检查文件中的 Span。控制台副本可帮助区分“未生成 Span”和“向接收端导出失败”，不代表 OTLP 投递成功，也不是 SDK 调试日志。

排障后恢复原启动命令，移除额外的 `console` 导出器，并恢复应用日志级别。

## Profile

Python 可以通过 multipart HTTP 上传 pprof 格式的 Profile，或在本地写入 gzip pprof 文件。参阅 [Python Profile 指南](../profiling/python.md)。

## Security

同一个 `beacon-otel` wheel 已包含需主动启用的 Security，支持标准 GIL 的 CPython
3.11 至 3.14。参阅 [Python Security 指南](../security/python.md)。

## 按需安装探针

按应用需要选择探针，例如 `python -m pip install --upgrade 'beacon-otel[fastapi,redis,pymysql]==1.5.1'`。
`[all]` 安装 51 个支持的 instrumentation 插件，`[all,profiling]` 额外包含 Profiling。
基础安装保持精简。extras 安装探针插件，不安装应用框架或数据库客户端。
全部安装会同时应用所有插件的依赖约束，按需选择可减少依赖冲突。
