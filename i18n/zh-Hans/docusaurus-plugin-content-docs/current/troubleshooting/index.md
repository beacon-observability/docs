---
sidebar_position: 4
title: 故障排查
description: 排查零代码接入后没有遥测数据的问题。
---

# 故障排查

请按顺序检查：

1. 确认探针版本：检查 Java JAR 文件名，或运行 `beacon --version`、`npm ls @beacon-observability/nodejs`、`beacon-dotnet version`、`php beacon-setup.php doctor --php-bin=all`。
2. 确认启动应用的同一进程环境中存在 `OTEL_SERVICE_NAME`、接收地址和协议配置。
3. 从应用主机测试到接收端口的网络连通性。
4. 通过受支持的框架或依赖库产生实际请求；只启动应用不一定会生成 Span。
5. 按下表开启对应语言的诊断，复现问题后保存日志并恢复原配置。

## 按语言开启调试与诊断

各语言的调试入口不同。以下配置适用于本指南中的已发布版本，具体命令、日志位置和关闭方式见对应语言页面。

| 语言 | 调试或诊断方式 | 结果 |
| --- | --- | --- |
| [Java](../zero-code/java.md#调试与诊断) | `OTEL_JAVAAGENT_DEBUG=true` 或 `-Dotel.javaagent.debug=true` | Agent 调试日志 |
| [Python](../zero-code/python.md#调试与诊断) | 通过应用日志配置调节 `opentelemetry` Logger；可用 `OTEL_TRACES_EXPORTER=otlp,console` 初步诊断 | SDK 日志取决于 Python logging 配置；控制台 Span 用于验证是否生成遥测 |
| [Node.js](../zero-code/nodejs.md#调试与诊断) | `OTEL_LOG_LEVEL=debug`，保留原预加载配置 | 终端诊断日志 |
| [.NET](../zero-code/dotnet.md#调试与诊断) | `OTEL_LOG_LEVEL=debug`，配合 `OTEL_DOTNET_AUTO_LOG_DIRECTORY` | 指定目录下的探针日志；`beacon-dotnet status` 检查安装状态 |
| [PHP](../zero-code/php.md#调试与诊断) | `OTEL_LOG_LEVEL=debug`、`OTEL_PHP_LOG_DESTINATION=stderr`；`php beacon-setup.php doctor --php-bin=all` | SDK 内部日志和运行环境诊断报告 |

这些日志用于排查探针自身的问题，与 `OTEL_LOGS_EXPORTER` 控制的遥测日志导出分别配置。先保留原服务名、OTLP 地址和加载方式，再临时开启诊断，复现一次后恢复原启动配置。分享日志前移除认证信息及请求中的敏感内容。

若缺少 [Java 数据库别名](../zero-code/java.md#db-alias)，请查看启动时无效及冲突规则的计数，检查匹配的客户端 Span 上是否存在 `db.system.alias`，再核对界面分组。

若缺少 [Python 数据库别名](../zero-code/python.md#db-alias)，请检查启动时是否输出 `BEACON_SERVICE_MAPPING` 格式错误或冲突警告，确认数据库 `CLIENT` Span 上的 `db.system.name` 或 `db.system` 与支持范围（PyMySQL 连接 MariaDB 且 Span 上报 `mysql` 时需配置 `mysql`；DynamoDB 需 `botocore.dynamodb` 且 `rpc.service=DynamoDB`）。

若缺少 [Node.js 数据库别名](../zero-code/nodejs.md#db-alias)，请检查启动时关于无效或冲突 `BEACON_SERVICE_MAPPING` 规则的警告，核对 `CLIENT` Span 上的 `db.system.name` 或 `db.system`，并确认插桩作用域受支持（在关闭 DBM 时，`mysql2` 连接 MariaDB 仍会上报 `mysql`；AWS SDK 仅支持 `rpc.system=aws-api` 且 `rpc.service=DynamoDB` 的 DynamoDB 调用）。

若缺少 [PHP 数据库别名](../zero-code/php.md#db-alias)，请查看 `BEACON_SERVICE_MAPPING` 格式错误或冲突规则的启动警告，确认变量已传入 PHP-FPM Worker 且已重启 Worker，核对驱动/作用域是否属于独立包或 Composer 支持范围（PDO MariaDB 的 DBM 注释使用 `mysql=`，直接 Predis/phpredis 及 Composer 中在启动前已结束的 Span 均被排除），并检查匹配客户端 Span 上的 `db.system.alias`。

若缺少 [Ruby 数据库别名](../ruby.md#db-alias)，请检查启动时是否存在无效或冲突 `BEACON_SERVICE_MAPPING` 规则的警告，核对 `CLIENT` Span 上的 `db.system.name` 或 `db.system`（`mysql2` 和 `trilogy` 连接 MariaDB 时需配置 `mysql`），并确认插桩作用域受支持；对于 Redis、Mongo、Dalli、LMDB 和 DynamoDB，请确认在 `OpenTelemetry::SDK.configure` 之后调用了一次 `OpenTelemetry::Helpers::SqlProcessor::ServiceMapping.install`（使用 AWS SDK V3 Telemetry 时需为 DynamoDB 客户端传入 `telemetry_provider: Aws::Telemetry::OTelProvider.new`）。

若缺少 [.NET 数据库别名](../zero-code/dotnet.md#db-alias)，请检查启动时关于无效或冲突 `BEACON_SERVICE_MAPPING` 规则的警告，核对 `CLIENT` Activity 上的 `db.system.name` 或 `db.system`，确认 `ActivitySource` 属于支持的驱动/插桩列表，并确认应用使用的是自动链路追踪 Provider 而非独立构建的 SDK Provider。

## Ruby SQL 注释中没有 traceparent

检查应用锁文件，确保 SQL 处理库和驱动插桩库都来自[同一份 Ruby 源码](../ruby.md#dbm)。设置 `BEACON_DBM_PROPAGATION_MODE=full` 后重启，在隔离的测试库中直接执行 `SELECT 1`。检查数据库收到的 SQL。预编译语句或缺少有效数据库客户端 Span 的查询只能携带静态信息。

## 没有 Profile 数据

- Java：检查 JDK 11+、`OTEL_PROFILING_ENABLED=true` 和导出器。`file` 需要可写目录；`http` 需要接受 multipart JFR 上传的接收端，1.5.3 还需核对[新资源字段](../profiling/java.md#http-migration)，参见 [Java Profiling](../profiling/java.md)。
- Python 和 Node.js：确认已设置 `OTEL_PROFILING_ENABLED=true`、上传地址正确，且进程存活时间超过导出周期。
- 不要把 Profile 数据发送到 OTLP Trace 地址；接收端必须支持对应语言文档所述的 JFR multipart、OTLP Profiles 或 pprof 上传格式。

## 没有 Security 数据

- 确认 `BEACON_SECURITY_ENABLED=true`。使用 Logs 的版本还需检查 OTLP Logs 导出器。
- [Java 1.5.5](../security/java.md#migration) 需要 Wire v1 接收端。单独检查 `BEACON_SECURITY_EXPORTER_MODE` 和 `BEACON_SECURITY_EXPORTER_ENDPOINT`，Logs 配置不生效。分别检查 `security.remote.*` 和 `sbom.remote.*` 计数器。未变化的清单默认间隔 1,800 秒重发。
- [Ruby Security 0.4.2](../security/ruby.md) 需检查 Security Wire v1 接收端、模式和地址。`none` 模式关闭远程导出。通过 `security.stats.snapshot` 和后端 ID 分别验证安全发现和 SBOM。
- [C++](../security/cpp.md) 请检查构建选项、显式 `Report` 调用和 `Inspect()` 计数。远程模式默认为 `none`。C++ 不写入诊断载荷文件。
- [Node.js 4.1.4](../security/nodejs.md#migration) 需检查独立的导出模式、接收端和请求头。开启 Logs 导出器不能覆盖 `none` 模式。
- [PHP 1.3.5](../security/php.md#migration) 请确认 PHP cURL 支持异步 DNS，FPM 池收到 Security 基础 URL 和 `http` 模式，且 `OTEL_SDK_DISABLED` 未设置或为 false。Logs 配置无法启用远程导出。
- [Python 1.5.3](../security/python.md#migration) 请检查 Wire v1 模式、端点和 TLS，然后重启。即使开启 Logs，模式 `none` 仍会关闭远程导出。若只收到 SBOM，请检查 `BEACON_SECURITY_PYTHON_INCLUDE` 中的应用模块前缀。未变化的清单默认间隔 1,800 秒重发。
- Node.js
  需要通过 `BEACON_SECURITY_NODE_INCLUDE` 设置应用源码根目录，并使用 ESM
  `--import` 预加载。
- [.NET 1.1.7](../security/dotnet.md) 需保持自动 SDK 初始化开启，并检查 Security 模式、端点、请求头和 TLS。无效配置可能停用对应信号，请查看探针警告。开启 Logs 无法恢复交付。
- 运行时 SBOM 可能先于安全发现产生。请生成一条经过已建模 source 和 sink 的实际请求；
  仅启动应用不会产生安全发现。
- Java 1.5.5、Python 1.5.3、Node.js 4.1.4 默认不导出 `attack_evidence.status=no_evidence` 的安全发现，这不表示采集失败。按需设置 `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED=true`；参阅[导出策略](../security/index.md#finding-export-policy)。
- 除非设置 `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED=true`，否则本地诊断文件始终关闭。
  没有本地文件并不代表远程导出失败。

如果应用只在探针启用时失败，应先停用探针恢复服务，并保留探针调试日志、运行时版本、移除敏感信息后的命令行，以及最小可复现请求。

## 参数依据

- [Java 1.5.5](https://github.com/beacon-observability/beacon-java/blob/v1.5.5/javaagent-tooling/src/main/java/io/opentelemetry/javaagent/tooling/config/EarlyInitAgentConfig.java)
- [Python 1.5.3](https://github.com/beacon-observability/beacon-python/blob/v1.5.3/beacon-otel/src/beacon_otel/cli.py)
- [Node.js 4.1.4](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.4/packages/nodejs/README.md)
- [.NET 1.1.7](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.7/docs/config.md#internal-logs)
- [PHP 1.3.5](https://github.com/beacon-observability/beacon-php/blob/v1.3.5/docs/standalone.md)

Java 1.5.1、Python 1.5.0、Node.js 4.1.1、PHP 1.3.2、Ruby 1.3.1 和 .NET 1.1.4 Security 的 Body 不再包含 `message`、`observed_at` 或
`occurrence_id`，这是预期行为：读取原生时间戳与 LogRecord `event_id`，并解析一次
Body。历史 SIEM 记录仍需原解码器，参见 [Java 升级说明](../security/java.md#native-log-output-and-migration)与 [Python 升级说明](../security/python.md#migration)。
