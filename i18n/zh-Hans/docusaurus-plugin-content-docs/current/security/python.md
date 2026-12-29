---
sidebar_label: Python
sidebar_position: 2
title: Python Security
description: 通过现有 beacon 命令启用 Beacon Security。
---

# Python Security

Beacon Python 1.5.3 已在 `beacon-otel` wheel 中包含 Security。它支持标准 GIL 的
CPython 3.11 至 3.14，并继续使用现有 `beacon` 命令，无需独立 Security 发行包。

## 从 Logs 迁移 {#migration}

从基于 Logs 的版本升级到 [1.5.3](https://github.com/beacon-observability/beacon-python/releases/tag/v1.5.3) 前，先准备支持 Security Wire v1 protobuf 的接收端。仅支持 Logs 的接收端将无法收到安全发现和运行时 SBOM。Security 默认关闭，启用后远程导出模式仍默认为 `none`。`OTEL_LOGS_EXPORTER` 和 `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` 均不控制 Security 导出。

按[升级步骤](../zero-code/python.md)保留原有 extras。选择以下一种传输方式，将示例地址替换为实际接收端。

### HTTP

填写基础 URL。Beacon 分别追加 `/v1/security/findings` 和 `/v1/security/sbom/snapshots`，通过 POST 发送 `application/x-protobuf` 请求。

```bash
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:8080
```

### gRPC

填写不带路径的 URL。接收端须实现 `beacon.security.v1.SecurityExportService` 的 `ExportFindings` 和 `PublishSbom` 方法。

```bash
export BEACON_SECURITY_EXPORTER_MODE=grpc
export BEACON_SECURITY_EXPORTER_ENDPOINT=https://security.example.com:443
```

### 启用与验证

在同一终端中设置应用模块前缀，保留常规遥测配置，在原启动命令前加上 `beacon` 并重启应用。

```bash
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_PYTHON_INCLUDE=orders
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES=service.namespace=shop
beacon uvicorn orders.asgi:application --host 0.0.0.0 --port 8000
```

重启后在接收端分别核对两类信号。每次更改导出配置后都需要重启。

- **安全发现**：发送经过已建模数据流的请求。未设置模块前缀时仍可采集 SBOM，但不会转换应用模块。按 `event_id` 对重试记录去重，稳定指纹为 `finding_id`。
- **SBOM**：首次成功采集、依赖变化和定期重发时上报。默认每隔 300 秒异步采集，清单未变化时默认满 1,800 秒后重发。收齐同一 `collection_id` 的所有分片后再替换上一次完整快照，忽略重复分片和更早的采集轮次。完整的空快照会清空清单。

成功响应也可能包含单条拒收。通过 `delivery()` 分别检查各信号的失败与丢失计数。重试次数和时间有限，不支持持久化重放。接收端确认不代表后端已存储。

### 历史记录与回滚 {#原生日志输出与升级}

解码 1.5.0 Logs 时，解析一次紧凑的 v2 JSON Body，读取原生 `time_unix_nano`、LogRecord 属性 `event_id` 和 `language_version`，以及 Body 中的 `finding_id`。更早的 1.3.0 信封使用 `message`。保留各版本的历史解码器。可选的本地证据 JSONL 仍使用包含十进制字符串 `time_unix_nano`、`body` 和 `attributes` 的诊断包装，独立于远程导出。

回滚时使用原有 extras 重装 1.5.0，若使用性能分析也要回退到匹配版本。恢复原 Logs 配置和接收端后重启。

从 1.5.0 起，Security 支持 HTTPX 0.29 的同步与异步客户端。

## 安全发现与分析

逐请求记录与请求级攻击证据自 1.2.0 起提供，schema v2 自 1.2.3 起提供。
详细证据采样独立于请求记录导出和
Trace 采样；空证据数组可以省略，采样本身不表示截断。Wire 事件没有累计发生次数，
消费端应对已收到的 occurrence 去重后聚合。参见[安全发现与证据](findings.md)，了解
`unknown`、`no_evidence`、`suspected`、证据升级及投递限制；任何状态都不保证利用成功。

SQL 分析默认 `unknown`；仅为兼容 SQL 设置 `BEACON_SECURITY_ANALYSIS_SQL_DIALECT=ansi`，
启用带引号字符串及标识符、双写引号转义、数字、简单运算符和注释的有边界词法子集。
这不是完整解析器。其他方言、反斜杠或 dollar quoting、不支持的语法、不精确污点，以及
超过 8,192 个 Unicode 码点或 64 个污点标记的输入仍为 `unknown`。
固定模板绑定值与准备语句前拼接不可信模板应分别处理。

Shell 分析支持简单 POSIX `sh`、`bash`、`dash`、`ksh`、`zsh` 命令、引号、转义及控制
分隔符；展开、重定向、复合语法和其他 Shell 保持 `unknown`。普通 argv 与固定目标的
路径/查询输入是独立的观测。未实现网络允许列表或文件系统根目录策略，相关边界判断
仍为 `unknown`；规范化不代表安全。字节串不按已知文本方言分析。
详见[固定版本的分析参考](https://github.com/beacon-observability/beacon-python/blob/v1.5.3/beacon-otel/README.md)。

### 无攻击证据发现的导出

自 1.5.1 起，Beacon Python 默认不向远程接收端和证据 JSONL 导出 `no_evidence` 发现。
设置 `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED=true` 可恢复导出。`unknown`、
`suspected` 仍可导出，SBOM 不受影响。过滤发生在入队前，不算导出丢失；内部检测、
同请求去重和证据升级仍会执行。本地发现快照和 Span 摘要可保留未导出的观测。
`no_evidence` 不表示安全，没有导出事件也不证明没有检测到风险。

## 参数参考

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | 启用 Security 生命周期和运行时 SBOM。 |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | 选择 `http` 或 `grpc` 启用远程导出。 |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | 未设置 | 包含 `http://` 或 `https://` 的基础 URL。没有有效端点的信号不会远程导出。 |
| `BEACON_SECURITY_EXPORTER_HEADERS` | 未设置 | 逗号分隔的 `key=value`，值采用百分号编码。不要将凭据放入 URL。 |
| `BEACON_SECURITY_EXPORTER_COMPRESSION` | `gzip` | 设为 `none` 关闭压缩。 |
| `BEACON_SECURITY_EXPORTER_TIMEOUT_MS` | `10000` | 请求超时（毫秒）。 |
| `BEACON_SECURITY_SBOM_REFRESH_SECONDS` | `300` | 采集间隔（秒）。 |
| `BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` | `1800` | 未变化清单重发间隔（秒）。 |
| `BEACON_SECURITY_PYTHON_INCLUDE` | 空 | 选择参与安全发现采集的应用模块前缀。 |
| `BEACON_SECURITY_PYTHON_EXCLUDE` | 空 | 排除模块前缀，优先级高于 include。 |
| `BEACON_SECURITY_FINDINGS_SAMPLE_SECONDS` | `300` | 每个发现的完整证据采样间隔（秒）。 |
| `BEACON_SECURITY_ANALYSIS_SQL_DIALECT` | `unknown` | `ansi` 启用受支持的 SQL 词法子集。 |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | 同时导出 `no_evidence` 事件。 |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | 在 Security 启用时采集运行时 SBOM。 |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | 启用进程本地诊断文件。 |
| `BEACON_SECURITY_OUTPUT` | `./beacon-security-output/<instance-id>` | 设置诊断目录。 |
| `BEACON_SECURITY_EVIDENCE_FILE` | 未设置 | 设置可选的诊断 JSONL 文件。 |

`BEACON_SECURITY_FINDINGS_EXPORTER_ENABLED` 和 `BEACON_SECURITY_SBOM_EXPORTER_ENABLED` 默认均为 `true`，仍受 `none` 模式限制。可用 `BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` 和 `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT` 分别覆盖基础端点。HTTP 覆盖地址须包含完整路径，gRPC 地址不能带路径。自定义 CA 使用 `BEACON_SECURITY_EXPORTER_TLS_CA_FILE`，双向 TLS 需同时设置 `BEACON_SECURITY_EXPORTER_TLS_CERT_FILE` 和 `BEACON_SECURITY_EXPORTER_TLS_KEY_FILE`。

## Kubernetes 与 Gunicorn

在应用镜像中安装 `beacon-otel==1.5.3`，并参考
[固定版本的 Deployment 示例](https://github.com/beacon-observability/beacon-python/blob/v1.5.3/beacon-otel/examples/kubernetes/deployment.yaml)。
不需要 Security sidecar 或 init container。

Gunicorn 必须在每个 Worker fork 后初始化遥测。请使用该版本提供的
`beacon_security.gunicorn` 配置，不要在此命令前添加 `beacon`，也不要启用
`preload_app`。

移除 `BEACON_SECURITY_ENABLED` 或将其设为 `false` 即可关闭 Security，同时保留常规
零代码遥测。
