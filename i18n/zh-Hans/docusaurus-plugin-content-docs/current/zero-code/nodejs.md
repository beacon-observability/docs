---
sidebar_position: 3
title: Node.js
description: 无需修改应用源码，通过预加载方式接入 Beacon Node.js。
---

# Node.js 零代码接入

Beacon Node.js 4.1.2 支持 Node.js 18.19+、20.6+、22 和 24。
Security 的运行时要求更严格，详见下文。

## 安装

```bash
npm install --save-exact @beacon-observability/nodejs@4.1.2
```

## 升级

升级到 [4.1.2](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.2) 前，使用 Security 的应用需先准备 [Security Wire v1 接收端](../security/nodejs.md#migration)，使用 Profiling 的应用需更新[标签映射](../profiling/nodejs.md)。按上文安装完整包，确保 `@beacon-observability` 下的 `nodejs`、`profiler-nodejs` 和 `security-nodejs` 均为 4.1.2。检查解析后的版本，提交锁文件并重启应用。

```bash
npm ls @beacon-observability/nodejs @beacon-observability/profiler-nodejs @beacon-observability/security-nodejs
```

## 启动

```bash
export OTEL_SERVICE_NAME=my-node-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
export NODE_OPTIONS="--require @beacon-observability/nodejs/register"
node app.js
```

保留应用原有的 `node` 命令。如果 `NODE_OPTIONS` 已有内容，请追加 `--require`，不要覆盖原参数。

## 调试与诊断

保留上文的 `NODE_OPTIONS` 预加载配置，临时开启 OpenTelemetry 诊断日志：

```bash
OTEL_LOG_LEVEL=debug node app.js > beacon-nodejs-debug.log 2>&1
```

日志写入终端，上述命令将标准输出和标准错误一起保存。启用 Security 时，继续使用其要求的 ESM `--import` 预加载方式。

排障后恢复原启动命令；若在部署环境中设置了 `OTEL_LOG_LEVEL=debug`，请移除该设置并重启应用。

## Profile

同一个预加载模块可以采集 wall 与 heap profile，并通过 HTTP 上传。参阅 [Node.js Profile 指南](../profiling/nodejs.md)。

## Security

Security 已包含在软件包中，支持 Node.js 22.22.3+ 或 24.11.1+，需使用 ESM
`--import` 预加载而不是 `--require`。参阅
[Node.js Security 指南](../security/nodejs.md)。
