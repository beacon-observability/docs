---
sidebar_label: PHP
sidebar_position: 4
title: PHP Security
description: 在已发布的 Beacon PHP Agent 中启用实验性 Security 与运行时 SBOM。
---

# PHP Security

Beacon PHP 1.3.3 已在正常 Agent 运行时中包含实验性 Security。它默认关闭，与 [PHP 零代码接入](../zero-code/php.md) 共用原生扩展和安装生命周期。

## 从 Logs 迁移 {#migration}

[升级到 1.3.3](../zero-code/php.md) 前，请准备 Security Wire v1 HTTP/protobuf 接收端。对新版流量停用 Security LogRecord 解析器。Security 不双写，也不会回退到 OTLP Logs。普通日志和本地诊断 JSONL 的格式保持不变。

HTTP 需要支持异步 DNS 的 PHP `ext-curl`。此版本不支持 gRPC。Security 默认关闭，启用后远程导出仍默认为 `none`。在 CLI 中替换示例基础地址后运行以下命令。

```bash
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=https://security.example.com
php public/index.php
```

Beacon 会分别追加 `/v1/security/findings` 和 `/v1/security/sbom/snapshots`。通过 `BEACON_SECURITY_EXPORTER_HEADERS` 提供凭据或配置双向 TLS。地址不能包含凭据、查询字符串或片段。单独覆盖 `BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` 或 `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT` 时，须填写含路径的完整 URL。

安装选项 `--enable-security` 仅启用采集。请向每个 FPM 池传入导出配置并重启 Worker。在接收端分别检查两类信号。`doctor` 通过或 HTTP 200 都不能证明每条记录已被接收或存储。

回滚时同时恢复 1.3.2 安装器、运行时及匹配的 Security Logs 接收端和解析器，移除专用导出配置并重启。

## 配置与覆盖范围

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | 开启 Security。 |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | 设为 `http` 启用远程导出。 |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | 未设置 | 接收端基础地址。未配置有效 URL 的信号不会远程导出。 |
| `BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` | `1800` | 未变化清单的重发间隔（秒）。 |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | Security 开启时采集部分运行时 SBOM。 |
| `BEACON_SECURITY_SBOM_REFRESH_SECONDS` | `300` | 正整数刷新间隔；在原生 Hook 边界检查，空闲期间不独立调度。 |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | 导出 `no_evidence` findings；unknown/suspected 不受影响。 |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | 开启本地诊断快照。 |
| `BEACON_SECURITY_OUTPUT` | 系统临时目录 + `/beacon-security` | 选择诊断父目录。 |

选定的 PDO、mysqli、文件、命令和 cURL Sink 会观测与当前查询参数、表单和 Cookie 输入之间有边界的值相关性。发现属于保守的候选观测，不确认漏洞，也不执行阻断。变换后的输入值和框架请求体不在该模型覆盖范围内。

覆盖常规 CLI 与 PHP 请求生命周期；长驻多请求 Worker 暂无请求重置集成。运行时 SBOM 明确为部分清单，包含已加载扩展和通过已包含文件观测到的 Composer 包。

首次同步采集，在选定 Hook 和显式进度调用时检查刷新时间，退出时再次采集。首次清单、依赖变化和到期重发时上报。接收端应在收齐全部分片后再替换清单。扫描失败时保留上一次完整快照。

使用 `--disable-security` 并移除应用覆盖配置即可关闭采集。详见 [1.3.3 Security 参考](https://github.com/beacon-observability/beacon-php/blob/v1.3.3/docs/security.md#migration-and-rollback)。
