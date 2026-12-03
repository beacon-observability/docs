---
sidebar_position: 1
title: Java
description: 使用 -javaagent 为 Java 应用挂载 Beacon。
---

# Java 零代码接入

Beacon Java 1.5.2 以单个 Agent JAR 交付，包含可选的 Security 能力。

本指南使用 [v1.5.2](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.2)，采用官方 OTel Java Instrumentation v2.34.0。升级旧版时，请同步迁移 [Profiling 配置](../profiling/java.md#upgrade-from-13x)。从 1.3.5 起，`telemetry.distro.name` 为 `beacon-java-instrumentation`；升级时检查依赖旧名称的查询或过滤条件。

## 支持版本

| 运行时 | 链路追踪 | 实验性 Profile |
| --- | --- | --- |
| JDK 1.8（Java 8） | 支持 | 不支持 |
| JDK 11 | 支持 | 支持 |
| JDK 17 | 支持 | 支持 |
| JDK 21 | 支持 | 支持 |
| JDK 25 | 支持 | 支持 |
| JDK 26 | 支持 | 支持 |

## 安装

[下载 Agent JAR](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.2/beacon-javaagent-1.5.2.jar)，保存为 `beacon-javaagent.jar`；也可执行：

```bash
curl -fL -o beacon-javaagent.jar \
  https://github.com/beacon-observability/beacon-java/releases/download/v1.5.2/beacon-javaagent-1.5.2.jar
```

## 启动

```bash
export OTEL_SERVICE_NAME=my-java-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

必须将 `-javaagent` 放在 `-jar` 或应用主类之前，其他 JVM 与应用参数保持不变。

## 调试与诊断

沿用上文的服务名和 OTLP 配置，临时开启 Agent 调试日志并保存输出：

```bash
OTEL_JAVAAGENT_DEBUG=true \
  java -javaagent:./beacon-javaagent.jar -jar app.jar \
  > beacon-java-debug.log 2>&1
```

也可以在 `-jar` 之前添加 JVM 参数 `-Dotel.javaagent.debug=true`；JVM 系统属性优先于同名环境变量。日志用于检查 Agent 加载、插桩匹配和导出错误。

排障后恢复原启动命令；若在服务配置中设置了该变量或 JVM 参数，请移除并重启应用。

## 文本日志关联

Java 1.5.2 可在 JVM 启动时自动为现有文本日志格式补齐 `service.name`、`trace_id` 和 `span_id`，无需修改应用日志配置。此功能默认关闭：

```bash
export OTEL_INSTRUMENTATION_LOGGING_PATTERN_INJECTION_ENABLED=true
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

也可使用 JVM 参数 `-Dotel.instrumentation.logging.pattern-injection.enabled=true`。支持 Logback classic 1.0+、Log4j 1.2 PatternLayout 和 Log4j2 2.7+ PatternLayout，需要保留对应的 MDC/context-data instrumentation。JSON 布局和 Log4j2 PatternSelector 分支不在此范围内。有效 Span 之外仍可输出服务名，但不会生成 Trace/Span ID。参阅[该版本的日志关联说明](https://github.com/beacon-observability/beacon-java/blob/v1.5.2/beacon/LOGGING.md)。

## HTTP 响应 Trace ID

Java 1.5.2 可在 HTTP 响应中添加请求 SERVER Span 的 Trace ID，无需修改应用代码。
此功能默认关闭：

```bash
export OTEL_INSTRUMENTATION_COMMON_HTTP_SERVER_RESPONSE_TRACE_ID_ENABLED=true
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

默认响应头为 `btrace-id`。如需使用专用自定义头，可设置
`OTEL_INSTRUMENTATION_COMMON_HTTP_SERVER_RESPONSE_TRACE_ID_HEADER_NAME=x-trace-id`。
对应 JVM 参数为 `otel.instrumentation.common.http.server.response-trace-id.enabled`
和 `otel.instrumentation.common.http.server.response-trace-id.header-name`。

值为有效的 32 位小写十六进制 Trace ID，有效的未采样上下文也可使用。应用已有的响应头
值会保留；无效上下文不会生成响应头。当前实现范围为 Tomcat 响应提交路径（javax 与
Jakarta Servlet）及 Netty 4.1 HTTP/1，不代表支持所有 Servlet 容器、HTTP/2 或协议升级。
参见[已发布的配置与验收范围](https://github.com/beacon-observability/beacon-java/blob/v1.5.2/beacon/HTTP-RESPONSE-TRACE-ID.md)。

## Profile

Java 11 及以上可采集实验性 JFR Profile，导出为本地 JFR 文件或通过 HTTP 上传 JFR。参阅 [Java Profile 指南](../profiling/java.md)。

## Security

同一个 Agent 可以通过 OpenTelemetry Logs 导出需主动启用的安全发现和运行时 SBOM。
参阅 [Java Security 指南](../security/java.md)。

启用 Security 时，从 1.5.0 或更早版本升级前应同步调整接收端，参见[原生日志绑定迁移](../security/java.md#native-log-output-and-migration)。
