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

[Java 1.5.5](../security/java.md#migration) 和 [Ruby Security 0.4.2](../security/ruby.md) 忽略 OTLP Logs 配置。设置 `BEACON_SECURITY_ENABLED=true`，将 `BEACON_SECURITY_EXPORTER_MODE` 从默认的 `none` 改为 `http` 或 `grpc`，并将 `BEACON_SECURITY_EXPORTER_ENDPOINT` 指向兼容接收端。

[C++ 0.1.1](../security/cpp.md) 使用相同的传输变量。构建时设置 `BEACON_SECURITY=ON` 并链接 `beacon::security`。gRPC 还需要 `BEACON_SECURITY_GRPC=ON` 和支持 HTTP/2 的 libcurl。

[Node.js 4.1.4](../security/nodejs.md#migration) 使用独立的 Security 模式、端点和 `BEACON_SECURITY_EXPORTER_HEADERS`。OTLP Logs 配置不再用于发送安全发现和清单。

[.NET 1.1.7](../security/dotnet.md#migration) 需要自动 SDK 初始化和独立的 Security 导出配置。请单独配置认证和 TLS。Security 不继承 OTLP 端点和凭据。

[PHP 1.3.5](../security/php.md#migration) 仅支持通过 HTTP/protobuf 使用 Security Wire v1（要求 PHP `ext-curl` 支持异步 DNS），并忽略 OTLP Logs 配置。

## 数据库组件别名

使用 `BEACON_SERVICE_MAPPING`（逗号分隔的 `key=alias` 规则）为符合条件的数据库客户端 Span 设置 `db.system.alias`，同时保持 `peer.service` 和原始数据库属性不变。支持的驱动、作用域及与 DBM 的交互参见 [Java 数据库别名](../zero-code/java.md#db-alias)、[PHP 数据库别名](../zero-code/php.md#db-alias)与 [.NET 数据库别名](../zero-code/dotnet.md#db-alias)。

## Security Logs

.NET 1.1.4 通过 OpenTelemetry Logs 管道导出 Security 数据。

Java 1.5.1–1.5.2 Security 沿用同一套 Logs 导出管道；事件时间和 occurrence ID 从原生元数据
读取，参见 [Java 日志迁移](../security/java.md#native-log-output-and-migration)。
