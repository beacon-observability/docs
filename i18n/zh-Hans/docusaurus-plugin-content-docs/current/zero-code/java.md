---
sidebar_position: 1
title: Java
description: 使用 -javaagent 为 Java 应用挂载 Beacon。
---

# Java 零代码接入

Beacon Java 1.5.4 以单个 Agent JAR 交付，包含可选的 Security 能力。

本指南使用 [v1.5.4](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.4)，采用官方 OTel Java Instrumentation v2.34.0。升级旧版时，请同步迁移 [Profiling 配置](../profiling/java.md#upgrade-from-13x)。从 1.3.5 起，`telemetry.distro.name` 为 `beacon-java-instrumentation`；升级时检查依赖旧名称的查询或过滤条件。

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

在临时目录下载 [JAR](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.4/beacon-javaagent-1.5.4.jar) 并核对[发布的校验文件](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.4/beacon-javaagent-1.5.4.jar.sha256)。

```bash
base=https://github.com/beacon-observability/beacon-java/releases/download/v1.5.4
jar=beacon-javaagent-1.5.4.jar
curl -fLO "$base/$jar" &&
curl -fLO "$base/$jar.sha256" &&
sha256sum -c "$jar.sha256" &&
cp "$jar" beacon-javaagent.jar
```

SHA-256 `93d286c97c2b8a2af5a9144beed7fadf0a06206b8e982c47729f660896d6d8b9`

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

[1.5.3 镜像](https://github.com/beacon-observability/beacon-java/blob/v1.5.3/beacon/docker/javaagent/README.md) 是当前最新已完成核验的 Linux amd64 和 arm64 多平台 GHCR 镜像，不包含 JVM 或应用。`1.5.4` 的 GHCR 镜像尚待核验；部署 `1.5.4` 时请使用上文已校验的 `1.5.4` JAR 下载包。如需使用 `1.5.3`，在应用 Dockerfile 的运行时阶段 `FROM` 指令后添加以下一行，使用清单摘要锁定两个平台的镜像。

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

MongoDB 3.x 和自定义埋点范围不适用。原有数据库和对端属性、服务标识及 Span 名称保持不变。分组与展示取决于接收端。参阅[驱动支持范围](https://github.com/beacon-observability/beacon-java/blob/v1.5.4/beacon/TRACE-DB-COMPONENT-ALIAS.md)。

## 可选数据库监控（DBM） {#dbm}

JDBC DBM 上下文传播默认关闭（`BEACON_DBM_PROPAGATION_MODE=disabled`），出站 SQL 保持不变。需在 JVM 启动前设置选项，修改后需重启 JVM 生效。JVM 系统属性（`beacon.dbm.propagation.mode` 和 `beacon.dbm.always-append-sql-comment`）优先于对应的环境变量（`BEACON_DBM_PROPAGATION_MODE` 和 `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT`）。取值不区分大小写；无效值会在启动时记录一条告警并回退到默认值。显式设置的 Beacon 选项会覆盖实验性 JDBC SQLCommenter 配置。

```bash
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=prod,service.version=1.0.0
export BEACON_SERVICE_MAPPING=postgresql=orders-db
export BEACON_DBM_PROPAGATION_MODE=full
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

- **传播模式**：`service` 注入静态服务与数据库元数据（`db.namespace`、`db.system.alias`、`db.system.name`、`deployment.environment.name`，缺省时回退到 `deployment.environment`、`server.address`、`service.name` 和 `service.version`），省略空字段。`full` 在符合条件的直连调用中还会附带数据库 `CLIENT` Span 的 `traceparent`（含根 Span 和有效的未采样上下文）。需保持 JDBC 插桩启用；DBM 自身不会开启链路追踪。
- **支持的 JDBC 数据库与边界**：仅作用于同步 JDBC 插桩，不增加数据库往返请求。
  - **PostgreSQL、MySQL、MariaDB**：`full` 模式下，同步直连执行方法携带静态元数据与 `traceparent`；`prepareStatement` 和 `prepareCall` 仅携带静态元数据（依赖已缓存的连接元数据）。
  - **Oracle 与 Microsoft SQL Server**：仅通过防护测试（无实时驱动认证）。无论是直连执行还是 `prepareStatement`/`prepareCall`，均仅携带静态元数据，避免动态 ID 进入共享执行计划缓存；SQL Server 采用尾部追加。
  - **不适用范围**：白名单之外或缺失系统名的数据库、普通 `Statement.addBatch`、响应式 R2DBC 与 Vert.x 客户端，以及未挂载 Agent 的独立封装库均保持原样。
- **注释位置**：默认插入在开头空白之后的 SQL 之前。设置 `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT=true` 可改为追加在末尾分号之前（`CALL`、MySQL/MariaDB 与 SQL Server 转义语法以及顶层 PostgreSQL 优化器提示也会自动切换为追加）。有效行注释、歧义引号、PostgreSQL 转义或边界已含 DBM 注释块的 SQL 会跳过注入。
- **隐私**：SQL 注释会出现在数据库日志、慢查询日志、会话视图和摘要表中。请勿将敏感信息放入 Resource 字段或别名。绑定参数值、SQL 字面量和凭据绝不会写入注释。
- **回滚**：设置 `BEACON_DBM_PROPAGATION_MODE=disabled`（或 `-Dbeacon.dbm.propagation.mode=disabled`）并重启 JVM，即使开启了上游 SQLCommenter 也可恢复原始 SQL；或恢复之前已校验的 JAR 与配置。

优先级规则与边界行为详见 [JDBC DBM 参考](https://github.com/beacon-observability/beacon-java/blob/v1.5.4/beacon/TRACE-DBM.md)。

## 文本日志关联

Java 1.5.4 可在 JVM 启动时自动为现有文本日志格式补齐 `service.name`、`trace_id` 和 `span_id`，无需修改应用日志配置。此功能默认关闭：

```bash
export OTEL_INSTRUMENTATION_LOGGING_PATTERN_INJECTION_ENABLED=true
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

也可使用 JVM 参数 `-Dotel.instrumentation.logging.pattern-injection.enabled=true`。支持 Logback classic 1.0+、Log4j 1.2 PatternLayout 和 Log4j2 2.7+ PatternLayout，需要保留对应的 MDC/context-data instrumentation。JSON 布局和 Log4j2 PatternSelector 分支不在此范围内。有效 Span 之外仍可输出服务名，但不会生成 Trace/Span ID。参阅[该版本的日志关联说明](https://github.com/beacon-observability/beacon-java/blob/v1.5.4/beacon/LOGGING.md)。

## HTTP 响应 Trace ID

Java 1.5.4 可在 HTTP 响应中添加请求 SERVER Span 的 Trace ID，无需修改应用代码。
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
参见[已发布的配置与验收范围](https://github.com/beacon-observability/beacon-java/blob/v1.5.4/beacon/HTTP-RESPONSE-TRACE-ID.md)。

## Profile

Java 11 及以上可采集实验性 JFR Profile，导出为本地 JFR 文件或通过 HTTP 上传 JFR。参阅 [Java Profile 指南](../profiling/java.md)。

## Security

Security 默认关闭。通过 Security Wire v1 发送安全发现和运行时 SBOM 快照的步骤见 [Java Security](../security/java.md)。
