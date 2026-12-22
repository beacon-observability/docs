---
sidebar_position: 4
title: Security
description: 启用已发布的 Beacon Security 运行时并导出安全发现与运行时 SBOM。
---

# Security

Java、Python、Node.js、.NET、PHP 的 Beacon Security 是现有零代码软件包中的可选能力；
Ruby 通过可选 gem 分发，需要显式配置 Rack/SDK。Security 默认关闭。

| 语言 | 本指南采用的版本 | 运行时范围 | 部署方式 |
| --- | --- | --- | --- |
| [Java](java.md) | [1.5.3](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.3) | 完整 Java Agent | 单个 Agent JAR |
| [Python](python.md) | [1.5.1](https://github.com/beacon-observability/beacon-python/releases/tag/v1.5.1) | 标准 GIL 的 CPython 3.11–3.14 | 现有 `beacon` 命令 |
| [Node.js](nodejs.md) | [4.1.2](https://github.com/beacon-observability/beacon-nodejs/releases/tag/v4.1.2) | Node.js 22.22.3+ 或 24.11.1+ | 现有软件包加 ESM 预加载 |
| [.NET](dotnet.md) | [1.1.5](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.5)，实验性 | CoreCLR .NET 10–11：Linux glibc x64、Windows x64、macOS ARM64 | 现有 `beacon-dotnet run` 命令 |
| [PHP](php.md) | [1.3.3](https://github.com/beacon-observability/beacon-php/releases/tag/v1.3.3)，实验性 | PHP 8.2–8.4，Linux glibc x86_64 | 现有安装器与 Agent 运行时 |
| [Ruby](ruby.md) | [1.3.3](https://github.com/beacon-observability/beacon-ruby/releases/tag/v1.3.3) / gem 0.4.2 | Linux CRuby 3.3/3.4/4.0 | GitHub gem 与 Rack 中间件 |
| [C++](cpp.md) | [0.1.1](https://github.com/beacon-observability/beacon-cpp/releases/tag/v0.1.1) | Debian 13 x86_64 | 可选静态库与显式上报 |

[Java 1.5.3](java.md#migration)、[Python 1.5.1](python.md#migration)、[Ruby Security 0.4.2](ruby.md#migration)、[Node.js 4.1.2](nodejs.md#migration)、[.NET 1.1.5](dotnet.md#migration) 和 [C++ 0.1.1](cpp.md) 远程导出需要支持 Security Wire v1 的接收端。请显式选择 HTTP 或 gRPC，默认模式为 `none`。
[PHP 1.3.3](php.md#migration) 也需要 Security Wire v1，仅支持 HTTP/protobuf，远程导出默认模式为 `none`。

运行时 SBOM 在 Security 生命周期中默认开启；进程本地诊断文件仍保持关闭，
除非显式启用。

安全发现表示有边界的已建模数据流观测或候选风险，并不确认应用存在漏洞。请先选择
应用运行时对应的指南，并在扩大配置范围前验证接收端的安全发现和清单。

Java 1.5.2、Python 1.5.0、Node.js 4.1.1、.NET 1.1.4、PHP 1.3.2 和 Ruby Security 0.4.1 使用 OpenTelemetry Logs，在安全发现和运行时 SBOM 的 LogRecord 上都提供字符串属性 `language_version`。它表示应用进程中的语言运行时版本。Java 上报主版本号，例如 `8` 或 `21`。请从 LogRecord 属性中读取该字段。

## 解读安全发现

参见[安全发现与证据](findings.md)，了解代码风险、请求攻击证据与利用结果的区别，
以及逐请求计数、Trace 关联和证据采样。该页列出了 Java、Node.js、Python 的最低版本与
schema v1/v2 差异；不能据此推断 PHP、.NET 或 Ruby 具有相同覆盖；.NET 已发布范围见
[.NET Security](dotnet.md)。Ruby findings 始终保留 unknown 攻击证据与近似关联精度，
具体覆盖见 [Ruby Security](ruby.md)。

## 安全发现的导出策略 {#finding-export-policy}

Java 1.5.3、Node.js 4.1.2、Python 1.5.1、Ruby 1.3.3、C++ 0.1.1、PHP 1.3.3 和 .NET 1.1.5 默认过滤 `no_evidence` 事件，没有收到事件不代表没有检测到风险。设置 `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED=true` 可恢复导出，默认值为 `false`。参见[安全发现与证据](findings.md)，了解状态含义、同请求升级与投递限制。

通用事件约定、Schema 和一致性测试向量见[Beacon Security 规范](https://github.com/beacon-observability/beacon-spec/blob/main/SECURITY-SPEC.md)。
