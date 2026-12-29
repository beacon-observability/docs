---
sidebar_label: Node.js
sidebar_position: 3
title: Node.js Profile
description: 通过 HTTP 上传 Beacon Node.js wall 与 heap profile。
---

# Node.js Profile

`@beacon-observability/nodejs` 已包含 Profile 能力。保留 [Node.js 零代码指南](../zero-code/nodejs.md)中的预加载配置，并设置支持兼容 pprof multipart 格式的 HTTP 接收端：

```bash
export NODE_OPTIONS="--require @beacon-observability/nodejs/register"
export OTEL_SERVICE_NAME=my-node-service
export OTEL_PROFILING_ENABLED=true
export OTEL_PROFILING_EXPORTER=http
export OTEL_PROFILING_ENDPOINT=http://127.0.0.1:9529/profiling/v1/input
node app.js
```

默认启用 wall profile。如需增加 heap profile：

```bash
export OTEL_PROFILING_MEMORY_ENABLED=true
```

:::caution 全新安装已知问题
全新安装并解析到原生 pprof 依赖 `5.21.0` 时，启用 `OTEL_PROFILING_MEMORY_ENABLED=true` 会出现 heap profile 类型不兼容。请暂保持内存 Profiling 关闭；默认 wall profiling 不受影响。详情参阅 [4.1.3 发布说明](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.3)与 [4.1.4 发布说明](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.4)。
:::

默认上传周期为 60 秒。`OTEL_PROFILING_EXPORT_INTERVAL` 可以按秒调整周期，`OTEL_PROFILING_PPROF_HEADERS` 用于设置以逗号分隔的 `名称:值` HTTP Header。


本指南对应 [Beacon Node.js 4.1.4](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.4)。导出格式仍是 multipart/pprof，原生采样器与编码不变。旧的 `OTEL_PROFILING_PPROF_UPLOAD_URL` 继续有效；同时设置时，它优先于 `OTEL_PROFILING_ENDPOINT`。`OTEL_PROFILING_EXPORTER=none` 可关闭 Profiling；`otlp` 尚不支持，也不是 HTTP multipart 的别名。

## 参数参考

环境变量名称区分大小写。

| 环境变量 | 类型 / 可选值 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `OTEL_PROFILING_ENABLED` | 布尔值；`true`、`1`、`yes`、`on` 表示启用 | `false` | 启用 pprof 采集。 |
| `OTEL_PROFILING_EXPORTER` | `http`、`none` | `http` | 使用 multipart/pprof 导出器，或关闭 Profiling。 |
| `OTEL_PROFILING_ENDPOINT` | HTTP(S) URL | 未设置 | 共享 Profiling 端点；需要支持 multipart/pprof。 |
| `OTEL_PROFILING_PPROF_UPLOAD_URL` | HTTP(S) URL | 未设置 | 旧的端点配置，优先于共享端点；启用时至少配置其中一个地址。 |
| `OTEL_PROFILING_EXPORT_INTERVAL` | 正数，秒 | `60` | Profile 采集和上传间隔。 |
| `OTEL_PROFILING_MEMORY_ENABLED` | 布尔值 | `false` | 在默认 wall-time Profile 之外增加 heap Profile。 |
| `OTEL_PROFILING_PPROF_HEADERS` | 逗号分隔的 `名称=值` 或 `名称:值` | 空 | 附加 HTTP 请求头。 |

## 升级 Profile 消费端

从 4.1.2 开始，读取 `event.json.tags_profiler` 时，将 `service`、`env` 和 `version` 分别改为 `service.name`、`deployment.environment.name` 和 `service.version`。缺失的身份字段会省略。设置 `OTEL_SERVICE_NAME`，并将 `OTEL_RESOURCE_ATTRIBUTES` 中的 `deployment.environment` 改为 `deployment.environment.name`。启用 [Security](../security/nodejs.md) 时保留 ESM `--import` 预加载。
