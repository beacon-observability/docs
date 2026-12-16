---
sidebar_position: 3
title: 公共配置
description: 配置服务标识、OTLP 传输、资源属性与认证信息。
---

# 公共配置

Beacon 服务端探针使用标准 OpenTelemetry 环境变量导出遥测数据。浏览器 RUM 的接收端与 TOML 配置请参阅 [Rumable](../rumable.md)。

| 环境变量 | 作用 | 示例 |
| --- | --- | --- |
| `OTEL_SERVICE_NAME` | 稳定的逻辑服务名 | `checkout-api` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OTLP 接收端基础地址 | `http://collector:4317` |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | 接收端支持的传输协议 | `grpc` 或 `http/protobuf` |
| `OTEL_EXPORTER_OTLP_HEADERS` | 逗号分隔的请求 Header | `authorization=Bearer%20token` |
| `OTEL_RESOURCE_ATTRIBUTES` | 补充资源标识 | `service.version=1.4.0,deployment.environment.name=prod` |

除非接收端另有配置，OTLP/gRPC 使用 `4317` 端口，OTLP/HTTP 使用 `4318` 端口。`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` 等信号专属变量会覆盖公共地址。

## 最小配置

```bash
export OTEL_SERVICE_NAME=checkout-api
export OTEL_EXPORTER_OTLP_ENDPOINT=http://collector:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
```

不要把凭证直接写入进程参数或提交到代码库。应通过部署平台的 Secret 管理能力注入 Header。


## Security Wire v1

[Java 1.5.3](../security/java.md#migration) 和 [Ruby Security 0.4.2](../security/ruby.md) 忽略 OTLP Logs 配置。设置 `BEACON_SECURITY_ENABLED=true`，将 `BEACON_SECURITY_EXPORTER_MODE` 从默认的 `none` 改为 `http` 或 `grpc`，并将 `BEACON_SECURITY_EXPORTER_ENDPOINT` 指向兼容接收端。

[C++ 0.1.1](../security/cpp.md) 使用相同的传输变量。构建时设置 `BEACON_SECURITY=ON` 并链接 `beacon::security`。gRPC 还需要 `BEACON_SECURITY_GRPC=ON` 和支持 HTTP/2 的 libcurl。

[Node.js 4.1.2](../security/nodejs.md#migration) 使用独立的 Security 模式、端点和 `BEACON_SECURITY_EXPORTER_HEADERS`。OTLP Logs 配置不再用于发送安全发现和清单。

## Security Logs

[.NET Security](../security/dotnet.md) 复用现有 OpenTelemetry Logs Provider、资源标识和 OTLP 配置。接收端需配置 Logs 管道，并设置 `OTEL_LOGS_EXPORTER=otlp`。Logs 专用的端点、协议和请求头设置会覆盖对应通用设置。Security 参数通过环境变量配置；.NET Security 不增加 YAML 或 App.config 绑定。

Java 1.5.1–1.5.2 Security 沿用同一套 Logs 导出管道；事件时间和 occurrence ID 从原生元数据
读取，参见 [Java 日志迁移](../security/java.md#native-log-output-and-migration)。
