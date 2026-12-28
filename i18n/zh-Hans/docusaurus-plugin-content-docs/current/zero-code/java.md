---
sidebar_position: 1
title: Java
description: 使用 -javaagent 为 Java 应用挂载 Beacon。
---

# Java 零代码接入

Beacon Java 1.5.5 以单个 Agent JAR 交付，包含可选的 Security 能力。

本指南使用 [v1.5.5](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.5)，采用官方 OTel Java Instrumentation v2.34.0。升级旧版时，请同步迁移 [Profiling 配置](../profiling/java.md#upgrade-from-13x)。从 1.3.5 起，`telemetry.distro.name` 为 `beacon-java-instrumentation`；升级时检查依赖旧名称的查询或过滤条件。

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

在临时目录下载 [JAR](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.5/beacon-javaagent-1.5.5.jar) 并核对[发布的校验文件](https://github.com/beacon-observability/beacon-java/releases/download/v1.5.5/beacon-javaagent-1.5.5.jar.sha256)。

```bash
base=https://github.com/beacon-observability/beacon-java/releases/download/v1.5.5
jar=beacon-javaagent-1.5.5.jar
curl -fLO "$base/$jar" &&
curl -fLO "$base/$jar.sha256" &&
sha256sum -c "$jar.sha256" &&
cp "$jar" beacon-javaagent.jar
```

SHA-256 `950774326a729bdff1c3372614e2915851b14808036f6a90b61b993daa343e66`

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

[1.5.4 镜像](https://github.com/beacon-observability/beacon-java/blob/v1.5.4/beacon/docker/javaagent/README.md) 为 Linux amd64 和 arm64 提供 1.5.4 版本的 Agent JAR（1.5.5 容器镜像尚未验收），不包含 JVM 或应用。在应用 Dockerfile 的运行时阶段 `FROM` 指令后添加以下一行，使用多架构索引摘要同时锁定两个平台。

```dockerfile
COPY --from=ghcr.io/beacon-observability/beacon-java:1.5.4@sha256:13238953b2ada5510d722ae773f3055380a0f2d0761ff29eb93a255095c34d4b /javaagent.jar /opt/beacon/javaagent.jar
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

MongoDB 3.x 和自定义埋点范围不适用。原有数据库和对端属性、服务标识及 Span 名称保持不变。分组与展示取决于接收端。参阅[驱动支持范围](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/TRACE-DB-COMPONENT-ALIAS.md)。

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

优先级规则与边界行为详见 [JDBC DBM 参考](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/TRACE-DBM.md)。

## 文本日志关联

Java 1.5.5 可在 JVM 启动时自动为现有文本日志格式补齐 `service.name`、`trace_id` 和 `span_id`，无需修改应用日志配置。此功能默认关闭：

```bash
export OTEL_INSTRUMENTATION_LOGGING_PATTERN_INJECTION_ENABLED=true
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

也可使用 JVM 参数 `-Dotel.instrumentation.logging.pattern-injection.enabled=true`。支持 Logback classic 1.0+、Log4j 1.2 PatternLayout 和 Log4j2 2.7+ PatternLayout，需要保留对应的 MDC/context-data instrumentation。JSON 布局和 Log4j2 PatternSelector 分支不在此范围内。有效 Span 之外仍可输出服务名，但不会生成 Trace/Span ID。参阅[该版本的日志关联说明](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/LOGGING.md)。

## HTTP 响应 Trace ID

Java 1.5.5 可在 HTTP 响应中添加请求 SERVER Span 的 Trace ID，无需修改应用代码。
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
参见[已发布的配置与验收范围](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/HTTP-RESPONSE-TRACE-ID.md)。

## 可选 JVM 线程池指标 {#executor-metrics}

Java 1.5.5 可采集可选的 JVM 线程池指标（`io.opentelemetry.executor-metrics`，遵循 OpenTelemetry Semantic Conventions 1.45.0）。该模块默认关闭，与独立的 `executors` 上下文传播模块互不影响。

### 启用与名称归一化

在启动 JVM 前设置 `OTEL_INSTRUMENTATION_EXECUTOR_METRICS_ENABLED=true` 或传入 `-Dotel.instrumentation.executor-metrics.enabled=true`：

```bash
export OTEL_INSTRUMENTATION_EXECUTOR_METRICS_ENABLED=true
export OTEL_INSTRUMENTATION_EXECUTOR_METRICS_EXPERIMENTAL_NAME_NORMALIZATION=trailing
java -javaagent:./beacon-javaagent.jar -jar app.jar
```

如需声明式配置，可在 Agent 配置文件中加入以下条目：

```yaml
file_format: "1.1"
distribution:
  javaagent:
    instrumentation:
      enabled: [executor_metrics]
instrumentation/development:
  java:
    executor_metrics:
      name_normalization/development: all
```

- **名称归一化**：`otel.instrumentation.executor-metrics.experimental.name-normalization`（`OTEL_INSTRUMENTATION_EXECUTOR_METRICS_EXPERIMENTAL_NAME_NORMALIZATION`）默认为 `trailing`，替换末尾数字段（例如 `pool-1-thread-3` 变为 `pool-1-thread-*`，Spring `orders-async-12` 变为 `orders-async-*`）。设为 `all` 时生成 `pool-*-thread-*`。无效值回退到 `trailing`。首个工作线程修剪后的名称决定该线程池整个生命周期的标识。
- **256 分组上限**：单进程最多跟踪 256 个分组，其中每个已准入的类型与 owner 组合包含一个预留 `unknown` 分组（两种标准线程池类型始终各有一个无 owner 的预留分组）。达到上限后，新名称归入对应预留分组；没有预留分组的新类型与 owner 组合将被跳过，Agent 仅记录一次告警。请使用不含请求 ID 或其他动态值的稳定前缀。

### 支持范围、指标与排除项

- **标准线程池（7 项指标）**：支持 JDK fixed、cached、single-thread 线程池、自定义 `ThreadPoolExecutor` 子类及 Spring `ThreadPoolTaskExecutor` 委托池，上报 `jvm.executor.thread.count`（通过 `jvm.executor.thread.state` 区分 `active` 与 `idle`）、`jvm.executor.thread.core`、`jvm.executor.thread.limit`（无界池即上限 `>= Integer.MAX_VALUE` 时省略）、`jvm.executor.queue.size`、`jvm.executor.queue.capacity`（同步移交队列报告为 `0`，无界队列省略）、`jvm.executor.task.completed` 和 `jvm.executor.task.rejected`（含首个工作线程启动前的拒绝，待其启动后计入）。所有数据点均携带 `jvm.executor.name`、具体类名 `jvm.executor.type`，以及可选的 `jvm.executor.owner.name`（仅当集成在首个工作线程启动前设置时才存在）。
- **JDK 21+ 每任务线程池**：仅上报活跃线程数（`jvm.executor.thread.count`）。匿名 `Executors.newVirtualThreadPerTaskExecutor()` 共用 `unknown` 分组；建议使用带名称的线程工厂（如 `Executors.newThreadPerTaskExecutor(Thread.ofVirtual().name("orders-vt-", 0).factory())`）区分不同业务负载。
- **取消与终止语义**：
  - *每任务线程池*：从工作线程成功启动开始计数，直至线程退出。工作线程仍在运行时取消 future 不会减少计数，即使线程池已报告终止。处于打开状态且无运行线程时上报为 `0`。关闭后，待全部工作线程退出且同组内无其他打开的线程池时，该分组才会消失。
  - *标准线程池*：关闭排空任务期间指标继续上报。同组最后一个常规线程池终止后，仅保留累计完成数和累计拒绝数，且每个指标读取器都可按各自周期观测到最终完成总数（即使在首次采集前已终止）。向已终止的线程池提交任务被拒绝时，仍按其原始标识计数。未关闭即被 GC 回收的线程池，仅保留最后一次采集所见的完成数（若在首次观测前被回收则可能贡献为 `0`）。
- **排除项**：不包括定时调度线程池（Scheduled pools）、`ForkJoinPool`，也不包装任务或测量任务耗时。

### 容器 JMX 共存与关闭回滚

可通过现有 JMX 规则在同一进程中同时采集 Tomcat（`tomcat.thread.*`）和 Jetty（`jetty.thread.*`）线程池指标，无需针对容器修改字节码：

```bash
java -javaagent:./beacon-javaagent.jar \
  -Dotel.instrumentation.executor-metrics.enabled=true \
  '-Dotel.jmx.metrics.experimental.included=tomcat.*,jetty.*' \
  -jar app.jar
```

若 Micrometer 桥接同时导出应用线程池指标（`executor.*`），请过滤或仅选用其中一类指标，避免重复计数。

如需关闭回滚，移除配置或设置 `OTEL_INSTRUMENTATION_EXECUTOR_METRICS_ENABLED=false`（或 `-Dotel.instrumentation.executor-metrics.enabled=false`）后重启 JVM，或在声明式配置中移除 `executor_metrics`。详见[已发布的线程池指标参考](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/beacon/EXECUTOR-METRICS.md)。

## Profile

Java 11 及以上可采集实验性 JFR Profile，导出为本地 JFR 文件或通过 HTTP 上传 JFR。参阅 [Java Profile 指南](../profiling/java.md)。

## Security

Security 默认关闭。通过 Security Wire v1 发送安全发现和运行时 SBOM 快照的步骤见 [Java Security](../security/java.md)。
