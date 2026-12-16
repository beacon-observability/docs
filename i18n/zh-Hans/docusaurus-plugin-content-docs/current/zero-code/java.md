---
sidebar_position: 1
title: Java
description: 使用 -javaagent 为 Java 应用挂载 Beacon。
---

# Java 零代码接入

Beacon Java 1.5.3 以单个 Agent JAR 交付，包含可选的 Security 能力。

本指南使用 [v1.5.3](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.3)，采用官方 OTel Java Instrumentation v2.34.0。升级旧版时，请同步迁移 [Profiling 配置](../profiling/java.md#upgrade-from-13x)。从 1.3.5 起，`telemetry.distro.name` 为 `beacon-java-instrumentation`；升级时检查依赖旧名称的查询或过滤条件。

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

在临时目录下载 [JAR](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.3/beacon-javaagent-1.5.3.jar) 并核对[发布的校验文件](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.3/beacon-javaagent-1.5.3.jar.sha256)。

```bash
base=https://github.com/beacon-observability/beacon-java/releases/download/v1.5.3
jar=beacon-javaagent-1.5.3.jar
curl -fLO "$base/$jar" &&
curl -fLO "$base/$jar.sha256" &&
sha256sum -c "$jar.sha256" &&
cp "$jar" beacon-javaagent.jar
```

SHA-256 `2b40a3f993cf665139824c5c3f1acad4a227128e234d7072e151d98e422ccf75`

如已启用相关功能，请先调整 [Security 接收端](../security/java.md#migration)和 [HTTP Profiling 字段映射](../profiling/java.md#http-migration)。保留旧 JAR 和配置以便回滚，部署校验通过的 JAR 后重启 JVM。

## 启动

```bash
export OTEL_SERVICE_NAME=my-java-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

必须将 `-javaagent` 放在 `-jar` 或应用主类之前，其他 JVM 与应用参数保持不变。

## 将 Agent 复制到应用镜像 {#container}

[1.5.3 镜像](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/docker/javaagent/README.md) 为 Linux amd64 和 arm64 提供相同的 Agent JAR，不包含 JVM 或应用。在应用 Dockerfile 的运行时阶段 `FROM` 指令后添加以下一行，使用清单摘要锁定两个平台的镜像。

```dockerfile
COPY --from=ghcr.io/beacon-observability/beacon-java:1.5.3@sha256:01f703456d45ad5af1549cdc78faa88fb55c9bf7eb0826097fd061e0e8025f33 /javaagent.jar /opt/beacon/javaagent.jar
```

部署时将 `-javaagent:/opt/beacon/javaagent.jar` 追加到应用的 `JAVA_TOOL_OPTIONS`。

## 调试与诊断

沿用上文的服务名和 OTLP 配置，临时开启 Agent 调试日志并保存输出：

```bash
OTEL_JAVAAGENT_DEBUG=true \
  java -javaagent:./beacon-javaagent.jar -jar app.jar \
  > beacon-java-debug.log 2>&1
```

也可以在 `-jar` 之前添加 JVM 参数 `-Dotel.javaagent.debug=true`；JVM 系统属性优先于同名环境变量。日志用于检查 Agent 加载、插桩匹配和导出错误。

排障后恢复原启动命令；若在服务配置中设置了该变量或 JVM 参数，请移除并重启应用。

## 数据库别名 {#db-alias}

```bash
export BEACON_SERVICE_MAPPING='postgresql=orders-db,redis=orders-cache,mongodb=orders-docs'
```

在启动前设置此变量，为匹配的 JDBC、Jedis、Lettuce 和 MongoDB Java 驱动 4.0+ 的 `CLIENT` Span 添加 `db.system.alias`。未设置或留空时关闭映射。Agent 优先读取 `db.system.name`，为空时读取 `db.system`，例如 `postgres` 和 `postgresql` 都映射为 `orders-db`。

MongoDB 3.x 和自定义埋点范围不适用。原有数据库和对端属性、服务标识及 Span 名称保持不变。分组与展示取决于接收端。参阅[驱动支持范围](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/TRACE-DB-COMPONENT-ALIAS.md)。

## 文本日志关联

Java 1.5.3 可在 JVM 启动时自动为现有文本日志格式补齐 `service.name`、`trace_id` 和 `span_id`，无需修改应用日志配置。此功能默认关闭：

```bash
export OTEL_INSTRUMENTATION_LOGGING_PATTERN_INJECTION_ENABLED=true
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

也可使用 JVM 参数 `-Dotel.instrumentation.logging.pattern-injection.enabled=true`。支持 Logback classic 1.0+、Log4j 1.2 PatternLayout 和 Log4j2 2.7+ PatternLayout，需要保留对应的 MDC/context-data instrumentation。JSON 布局和 Log4j2 PatternSelector 分支不在此范围内。有效 Span 之外仍可输出服务名，但不会生成 Trace/Span ID。参阅[该版本的日志关联说明](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/LOGGING.md)。

## HTTP 响应 Trace ID

Java 1.5.3 可在 HTTP 响应中添加请求 SERVER Span 的 Trace ID，无需修改应用代码。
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
参见[已发布的配置与验收范围](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/HTTP-RESPONSE-TRACE-ID.md)。

## Profile

Java 11 及以上可采集实验性 JFR Profile，导出为本地 JFR 文件或通过 HTTP 上传 JFR。参阅 [Java Profile 指南](../profiling/java.md)。

## Security

Security 默认关闭。通过 Security Wire v1 发送安全发现和运行时 SBOM 快照的步骤见 [Java Security](../security/java.md)。
