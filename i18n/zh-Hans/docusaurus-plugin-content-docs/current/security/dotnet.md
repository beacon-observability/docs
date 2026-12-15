---
sidebar_label: .NET
sidebar_position: 4
title: .NET Security
description: 在 Beacon .NET 中启用实验性 Security 与运行时程序集清单。
---

# .NET Security

[Beacon .NET 1.1.5](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.5) 在现有零代码软件包中包含实验性 Security。它默认关闭，沿用常规的 [`beacon-dotnet run` 启动器](../zero-code/dotnet.md)。

## 启用与验证

保持自动 SDK 初始化开启（`OTEL_DOTNET_AUTO_SETUP_SDK=true`）。将示例地址换成支持 Security Wire v1（`beacon.security.v1` protobuf）的接收端。仅支持 OTLP Logs 的端点无法接收这些消息。

```bash
export OTEL_SERVICE_NAME=my-dotnet-service
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:9529
beacon-dotnet run dotnet MyApp.dll
```

HTTP 在基础 URL 后追加 `/v1/security/findings` 和 `/v1/security/sbom/snapshots`。使用基于 HTTP/2 的托管 gRPC 时，将模式改为 `grpc`，并填写不含路径的服务地址，例如 `https://receiver.example.com:443`。单独覆盖地址时，`BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` 和 `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT` 接受完整 HTTP URL 或 gRPC 服务地址。

先检查异步采集的初始程序集清单，再发送经过已建模来源和敏感调用的请求。在后端核对事件 ID、采集 ID 和原始链路关联。收齐分片并校验完整清单的 SHA-256 后再替换旧快照。安装状态、旧 Logs 测试和传输确认均不能证明 DataKit 已接收数据或后端可检索。

## 配置

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | 开启 Security 生命周期。 |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | 选择 `http` 或 `grpc` 启用远程导出。 |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | 未设置 | 没有有效地址的信号不会远程发送。 |
| `BEACON_SECURITY_EXPORTER_HEADERS` | 未设置 | 逗号分隔的 `name=value`，值使用百分号编码。 |
| `BEACON_SECURITY_FINDINGS_EXPORTER_ENABLED` | `true` | 允许远程导出安全发现。 |
| `BEACON_SECURITY_SBOM_EXPORTER_ENABLED` | `true` | 允许远程导出清单。 |
| `BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` | `1800` | 未变化清单的最短重发间隔（秒）。 |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | 在在线和本地输出中包含 `no_evidence` findings。 |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | 在 Security 开启时采集已加载程序集清单。 |
| `BEACON_SECURITY_SBOM_REFRESH_SECONDS` | `300` | 每轮采集完成后的正整数延迟秒数；无效值或零使用 300。 |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | 单独开启本地诊断输出。 |
| `BEACON_SECURITY_OUTPUT` | 系统临时目录 + `/beacon-security` | 快照父目录；每个进程使用其实例 UUID 子目录。 |
| `BEACON_SECURITY_EVIDENCE_FILE` | 未设置 | 可选的安全发现 JSONL 路径；需同时开启 Security 和本地输出。 |

这些参数通过环境变量绑定。仅设置输出路径不会启用本地文件。停用 Security 时，删除启用变量或将其设为 `false`，然后重启应用。

## 覆盖范围与兼容性

[Security CI](https://github.com/beacon-observability/beacon-dotnet/actions/runs/49568607387) 覆盖 Linux glibc x64、Windows x64 和 macOS ARM64 上的 CoreCLR .NET 10 和 11。[Wire 本地测试](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.5/beacon/security/VALIDATION.md)使用 Linux x64。其他平台提供下载包不代表通过相同验证。.NET Framework 的传输仅限使用系统信任的 HTTP，其运行时 Hook、跨 AppDomain 标识以及原生 AOT 均不在验证范围内。

模型按字符串对象标识跟踪 ASP.NET Core 查询参数值，并支持经过双字符串、三字符串和四字符串 `String.Concat` 重载的传播。受支持的敏感调用包括 `File.ReadAllText(string)` 文件读取、ADO.NET 文本命令模板、异步 HTTP 目标和 `Process.Start` 调用。绑定的 SQL 参数值不会污染常量命令模板。

这些是有边界的候选风险观测，不是已确认漏洞或阻断决策。请求头、Cookie、请求体、表单和拼接模型之外的变换不在覆盖范围内；模型不判断文件路径是否越界，也不解析 SQL 方言攻击语法。安全发现字段不导出原始查询参数值、SQL、命令行或脚本。

运行时清单描述观测到的已加载 CLR 程序集名称和程序集版本，不是完整 NuGet 依赖图、软件包版本映射、产物哈希清单或可达性分析。每轮最多采集 4,096 个唯一的非动态程序集标识；失败或不完整的扫描不会替换已接受的快照。首次成功扫描和清单变化均触发发布。未变化的清单在达到重发间隔后的下一次扫描时重发。安全发现与清单分别使用有容量限制的队列并独立重试，交付为尽力而为。

## 可选本地诊断

需要本地快照时，单独设置 `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED=true`。进程目录内的 `inventory.jsonl` 保存最新一轮完整清单，`finding.json` 保存最新安全发现。可选的 `BEACON_SECURITY_EVIDENCE_FILE` 保存安全发现 JSONL，当前文件上限为 8 MiB，并保留一个 `.1` 轮转文件；每个进程应使用独立路径。

本地写入异步执行且有容量限制。过载或文件系统错误可能丢失诊断数据，Security Wire 导出仍独立继续。这些文件不提供持久历史或多进程聚合，旧进程目录也不会自动删除。诊断结束后将本地输出恢复为 `false`，并单独管理保留的文件。

已建模调用、请求预算和合约来源请参阅[版本化 Security 参考](https://github.com/beacon-observability/beacon-dotnet/tree/v1.1.5/beacon/security)，版本说明与限制请参阅[发布说明](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.5)。

## 从 Logs 迁移 {#migration}

替换 1.1.4 前先部署 [Wire v1 接收端](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.5/beacon/security/WIRE-PROTOCOL.md)，单独配置 Security 请求头和 TLS。现代 .NET 可通过 `BEACON_SECURITY_EXPORTER_TLS_CA_FILE` 指定自定义 PEM 根证书。使用 mTLS 时配对设置 `BEACON_SECURITY_EXPORTER_TLS_CERT_FILE` 和 `BEACON_SECURITY_EXPORTER_TLS_KEY_FILE`。请勿在 URL 中放置凭据。

Security 复用 SDK 资源标识，不继承 OTLP 端点或凭据，不回退到 Logs，也不双写。常规遥测沿用现有配置。本地诊断保留 schema 2 和 fingerprint v1。将模式设为 `none` 并重启，可停止远程导出并保留已启用的本地诊断。若需恢复通过 Logs 发送 Security 数据，请重新安装 [1.1.4](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.4)，恢复原 Logs 配置和消费者，重启后验证两类信号。
