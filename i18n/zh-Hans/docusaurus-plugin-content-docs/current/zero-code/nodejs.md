---
sidebar_position: 3
title: Node.js
description: 无需修改应用源码，通过预加载方式接入 Beacon Node.js。
---

# Node.js 零代码接入

Beacon Node.js 4.1.3 支持 Node.js 18.19+、20.6+、22 和 24。
Security 的运行时要求更严格，详见下文。

## 安装

```bash
npm install --save-exact @beacon-observability/nodejs@4.1.3
```

## 升级

从基于 Logs 的版本升级到 [4.1.3](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.3) 前，使用 Security 的应用需先准备 [Security Wire v1 接收端](../security/nodejs.md#migration)，使用 Profiling 的应用需更新[标签映射](../profiling/nodejs.md)。按上文安装完整包，确保 `@beacon-observability` 下的 `nodejs`、`profiler-nodejs` 和 `security-nodejs` 均为 4.1.3。检查解析后的版本，提交锁文件并重启应用。

```bash
npm ls @beacon-observability/nodejs @beacon-observability/profiler-nodejs @beacon-observability/security-nodejs
```

如需从 4.1.3 回滚，请将 `@beacon-observability/nodejs`、`@beacon-observability/profiler-nodejs` 和 `@beacon-observability/security-nodejs` 三个包同时锁回 `4.1.2`，恢复之前的锁文件并重启应用。

## 启动

```bash
export OTEL_SERVICE_NAME=my-node-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
export NODE_OPTIONS="--require @beacon-observability/nodejs/register"
node app.js
```

保留应用原有的 `node` 命令。如果 `NODE_OPTIONS` 已有内容，请追加 `--require`，不要覆盖原参数。

## 容器镜像 {#container}

[4.1.3 镜像](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.3/beacon/docker/nodejs/README.md)（[构建运行](https://github.com/beacon-observability/beacon-nodejs/actions/runs/52263720838)）基于 Node.js 24 Debian bookworm（glibc）提供 Linux `amd64` 和 `arm64` 多架构镜像，在 `/opt/beacon-nodejs` 中打包了三个已发布包及其锁定生产依赖。在兼容的 `node:24-bookworm-slim` 阶段之后使用多架构索引摘要固定版本：

```dockerfile
COPY --from=ghcr.io/beacon-observability/beacon-nodejs:4.1.3@sha256:404d41752fd889241ef59bbe45c3f7e05ec71d88c833a72c54f6f86b8e30664e /opt/beacon-nodejs /opt/beacon-nodejs
```

CommonJS 请设置 `NODE_OPTIONS="--require=/opt/beacon-nodejs/node_modules/@beacon-observability/nodejs/build/src/register.js"`；ESM 及 [Security](../security/nodejs.md) 请使用 `--import=/opt/beacon-nodejs/node_modules/@beacon-observability/nodejs/register.mjs`。该 bundle 包含原生预编译二进制文件，不保证兼容 Alpine/musl、其他 Node.js 主版本或带 `noexec` 挂载的卷。

## 调试与诊断

保留上文的 `NODE_OPTIONS` 预加载配置，临时开启 OpenTelemetry 诊断日志：

```bash
OTEL_LOG_LEVEL=debug node app.js > beacon-nodejs-debug.log 2>&1
```

日志写入终端，上述命令将标准输出和标准错误一起保存。启用 Security 时，继续使用其要求的 ESM `--import` 预加载方式。

排障后恢复原启动命令；若在部署环境中设置了 `OTEL_LOG_LEVEL=debug`，请移除该设置并重启应用。

## 可选数据库监控（DBM）{#dbm}

DBM SQL 注释注入默认关闭（`BEACON_DBM_PROPAGATION_MODE=disabled`），保留上游查询埋点而不启用任何 Beacon 注释 Hook。必须在加载 `@beacon-observability/nodejs/register` 之前设置环境变量，修改配置后需重启应用生效。空值视为未设置；无效配置会在启动时输出一条警告并回退到默认值。

```bash
export NODE_OPTIONS="--require @beacon-observability/nodejs/register"
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES="service.version=1.0,deployment.environment.name=staging"
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_SERVICE_MAPPING="postgres=orders-db,mysql=inventory,mariadb=events"
node app.js
```

- **模式。** `service` 注入经过百分号编码的静态归因字段（服务名、版本与环境、数据库系统、别名、命名空间与服务端地址）。`full` 在可用时还会为直接查询附加数据库 `CLIENT` Span 的 W3C `traceparent`，保留完整 trace flags 字节（未采样的 Span 可能不会出现在后端；缺少数据库上下文时仅保留静态归因）。`BEACON_SERVICE_MAPPING` 用于配置可选的逗号分隔系统别名；同一系统存在冲突别名时会被丢弃。零代码路径会关闭上游 SQLCommenter，并在 `@beacon-observability/nodejs/dbm` 下的单个 `CLIENT` Span 上记录原始 SQL 模板。
- **注释位置。** `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` 默认为 `false`：通常在前导空白后、语句开头前注入；对于 `CALL`、MySQL 转义调用和 PostgreSQL 优化器提示则改用末尾追加；遇到已识别的边界注释、PostgreSQL 转义调用、歧义追加边界或未闭合的末尾行注释时会跳过注入。设为 `true` 时会在末尾分号前或 SQL 末尾追加。
- **已验证驱动与边界。** 基于 Node.js 24.16.0 的实测覆盖 PostgreSQL 16.15（`pg` 8.7.1：支持直接 JavaScript `Client.query` 回调或原生 Promise、从连接池借出的客户端及 `Pool.query`；命名和参数化预编译语句仅向 Parse 消息注入静态字段）、MySQL 8.4.9（`mysql2` 3.22.0：支持已连接实例的 `query` 回调、Promise 门面与连接池；`execute` 与显式 `prepare` 仅在缓存未命中时注入静态字段，句柄执行不发送新 SQL）以及 MariaDB 11.4.14（`mysql2` 3.22.0：握手识别为 MariaDB 后适用相同 API 与缓存规则）。预编译语句无法关联单次执行。其他驱动版本、`pg-native`、自定义查询对象、流式 API、第三方回调替换、自定义 Promise 库、`mysql2` 握手前的调用以及 Oracle、SQL Server 均无已验证的 Beacon Node.js DBM 支持。上述测试不能证明 Collector 接入或生产后端关联已验证。
- **SQL 日志隐私。** 注释会出现在数据库日志、查询视图和语句摘要表中，可能暴露服务与数据库元数据，并在 `full` 模式下暴露 Trace ID。启用 DBM 前请评估身份配置及对语句聚合的影响。注释字段不会复制凭据、绑定参数或 SQL 文本，但现有 SQL 遥测本身仍可能包含应用字面量。
- **回滚。** 设置 `BEACON_DBM_PROPAGATION_MODE=disabled`（或取消设置）并重启即可停止注入注释；如需完整回滚版本，请将三个 `@beacon-observability` 包同时锁回 `4.1.2`，恢复旧锁文件并重启。

详见 [Beacon Node.js DBM 参考](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.3/beacon/dbm/README.md)。

## Profile

同一个预加载模块可以采集 wall 与 heap profile，并通过 HTTP 上传。参阅 [Node.js Profile 指南](../profiling/nodejs.md)。

## Security

Security 已包含在软件包中，支持 Node.js 22.22.3+ 或 24.11.1+，需使用 ESM
`--import` 预加载而不是 `--require`。参阅
[Node.js Security 指南](../security/nodejs.md)。
