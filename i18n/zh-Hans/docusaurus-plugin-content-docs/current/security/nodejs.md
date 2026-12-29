---
sidebar_label: Node.js
sidebar_position: 3
title: Node.js Security
description: 通过 Node.js ESM 预加载启用 Beacon Security。
---

# Node.js Security

Beacon Node.js 4.1.4 已在 `@beacon-observability/nodejs` 中包含 Security。应用通常只需
安装这个完整软件包。Security 使用同步模块 Hook 进行限定范围的源码转换，因此要求
Node.js 22.22.3+ 或 24.11.1+。

## 启用 Security

必须使用 ESM `--import` 预加载。CommonJS `--require` 预加载仍可启动常规遥测与
Profile，但不能启用 Security 源码转换。

将示例地址替换为 Security Wire v1 接收端。通用 OTLP Logs 端点无法接收这些请求。

```bash
npm install --save-exact @beacon-observability/nodejs@4.1.4

export NODE_OPTIONS="--import @beacon-observability/nodejs/register"
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_NODE_INCLUDE=/srv/app
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES=service.namespace=shop
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:4318
node /srv/app/server.mjs
```

`BEACON_SECURITY_NODE_INCLUDE` 用于选择应用源码根目录。依赖包、Node.js 内置模块和
显式排除的根目录不会被转换。

## 安全发现与分析

逐请求记录与请求级攻击证据自 1.3.0 起提供，schema v2 自 2.0.0 起提供。
本页使用 4.1.4，以 Security Wire v1 的 `event_id` 标识请求记录。详细证据采样独立于请求记录导出和
Trace 采样；空证据数组可以省略，采样本身不表示截断。在线载荷没有累计发生次数，
消费端应对已收到的 occurrence 去重后聚合。参见[安全发现与证据](findings.md)，了解
`unknown`、`no_evidence`、`suspected`、证据升级及投递限制；任何状态都不保证利用成功。

SQL 分析默认 `unknown`；仅为兼容 SQL 设置 `BEACON_SECURITY_ANALYSIS_SQL_DIALECT=ansi`，
启用带引号字符串及标识符、双写引号转义、数字、简单运算符和注释的有边界词法子集。
这不是完整解析器。其他方言、反斜杠或 dollar quoting、不支持的语法、不精确污点，以及
超过 8,192 个 UTF-16 代码单元或 64 个污点标记的输入仍为 `unknown`。
固定模板绑定值与准备语句前拼接不可信模板应分别处理。

Shell 分析支持简单 POSIX `sh`、`bash`、`dash`、`ksh`、`zsh` 命令、引号、转义及控制
分隔符；展开、重定向、复合语法和其他 Shell 保持 `unknown`。普通 argv 与固定目标的
路径/查询输入是独立的观测。未实现网络允许列表或文件系统根目录策略，相关边界判断
仍为 `unknown`；规范化不代表安全。字节串不按已知文本方言分析。
详见[固定版本的分析参考](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.4/packages/security-nodejs/README.md)。

### 无攻击证据发现的导出

4.1.4 默认不向远程接收端和证据 JSONL 导出 `no_evidence` 发现。
设置 `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED=true` 可恢复导出。`unknown`、
`suspected` 仍可导出，SBOM 不受影响。过滤发生在入队前，不算导出丢失；内部检测、
同请求去重和证据升级仍会执行。本地发现快照和 Span 摘要可保留未导出的观测。
`no_evidence` 不表示安全，没有导出事件也不证明没有检测到风险。

## 参数参考

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | 启用 Security 生命周期和运行时 SBOM。 |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | 选择 `http` 或 `grpc` 开启远程导出。 |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | 未设置 | HTTP 基础 URL 或 gRPC 服务地址。 |
| `BEACON_SECURITY_EXPORTER_HEADERS` | 未设置 | 逗号分隔的 `name=value`，值使用百分号编码。 |
| `BEACON_SECURITY_NODE_INCLUDE` | 空 | 选择参与安全发现采集的应用源码根目录。 |
| `BEACON_SECURITY_NODE_EXCLUDE` | 空 | 排除源码根目录，优先级高于 include。 |
| `BEACON_SECURITY_FINDINGS_SAMPLE_SECONDS` | `300` | 每个发现的完整证据采样间隔（秒）。 |
| `BEACON_SECURITY_ANALYSIS_SQL_DIALECT` | `unknown` | `ansi` 启用受支持的 SQL 词法子集。 |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | 同时导出 `no_evidence` 事件。 |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | 在 Security 启用时采集运行时 SBOM。 |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | 启用进程本地诊断文件。 |
| `BEACON_SECURITY_OUTPUT` | `./beacon-security-output/<instance-id>` | 设置诊断目录。 |

HTTP/protobuf 在基础 URL 后追加 `/v1/security/findings` 和 `/v1/security/sbom/snapshots`。使用一元 gRPC 时将模式设为 `grpc`，填写带协议且不含 RPC 路径的地址，例如 `https://host:port`。单独覆盖地址时，`BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` 和 `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT` 接受完整 HTTP URL 或 gRPC 服务地址。没有有效地址的信号不会远程发送。

## 从 Logs 迁移 {#migration}

1. 先升级接收端。Security 4.1.4 使用独立的 `beacon.security.v1` protobuf 协议。将 Security 路由和请求头迁移到上表变量。常规 Logs 独立运行，Security 不双写，也不回退到 Logs。
2. [同时升级三个包](../zero-code/nodejs.md)。预加载方式复用 SDK Resource，独立接入时必须显式提供同一份 Resource。使用 Kubernetes 时，在应用镜像中安装完整包，在应用容器中设置 ESM 预加载和 Security 环境变量。
3. 在接收端按 `event_id` 核对请求级安全发现，并检查完整的运行时清单。收齐分片并校验完整快照哈希后再替换清单。本地协议检查不能证明 DataKit 兼容性、后端持久化或可检索性。

SBOM 在首次成功采集、清单变化和定期刷新时发布。`BEACON_SECURITY_SBOM_REFRESH_SECONDS` 默认为每轮扫描完成后等待 300 秒，`BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` 默认为未变化清单每 1800 秒重发。将两者设为相同值可在每次成功扫描后发布。本地诊断保留 schema v2 和 fingerprint v1。启用本地 CycloneDX 输出时默认为 `full`，设置 `BEACON_SECURITY_SBOM_LOCAL_OUTPUT_MODE=package` 可省略位置和冗余诊断信息。

设置 `BEACON_SECURITY_ENABLED=false` 并重启即可关闭 Security。如需在保留 Security Wire v1 的前提下从 4.1.4 回滚，请将三个包同时锁回 `4.1.3`、恢复旧锁文件并重启；如需完整回滚至 Logs 导出，请将三个包恢复为 4.1.1，恢复旧锁文件、OTLP Logs 路由和 Profile 标签映射后重启。参阅[版本化协议指南](https://github.com/beacon-observability/beacon-nodejs/blob/v4.1.4/packages/security-nodejs/WIRE-PROTOCOL.md)。
