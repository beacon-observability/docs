---
slug: /
sidebar_position: 1
title: Beacon 文档
description: 了解 Beacon 语言探针、源码集成、链路追踪 SDK 与浏览器 RUM。
---

# 使用 Beacon 观测应用

Beacon 提供独立发布的 OpenTelemetry 服务端探针、源码集成和链路追踪 SDK，以及通过 [Rumable](rumable.md) 接入的浏览器 RUM。使用服务端探针时，选择语言，配置服务名和 OTLP 接收地址，再通过探针启动原有应用即可。

Rust 应用请使用 **[Fastrace Rust SDK](fastrace.md)**，可用版本与下载资源请参阅 [Releases](https://github.com/beacon-observability/fastrace/releases)。该英文接入指南涵盖固定 Git 标签的 Cargo 依赖、显式代码埋点、通过 OTLP/gRPC 向本地 DataKit 上报链路、链路上下文、验证和回滚。

C++ 应用使用 [Beacon C++ SDK](cpp.md) 源码发行版。构建固定版本源码归档、初始化 SDK 并显式修改应用代码埋点；指南涵盖 OTLP/HTTP 链路接收验证及回滚。

使用 [OBI（eBPF）](zero-code/obi.md)时，通过独立进程采集选定的 Linux 应用；应用保持原有启动方式。其权限要求与本文支持范围见 OBI 指南。

## 从这里开始

1. 从[语言项目](#语言项目)中选择语言或项目，打开对应指南。
2. 按对应接入指南安装已发布的探针、软件包或源码发行包。
3. 配置指南中要求的应用标识和接收端。
4. 按指南加载探针、初始化 SDK，或执行 Rumable 生成的 Nginx/IIS 接入命令。

服务端探针使用 `OTEL_SERVICE_NAME`、`OTEL_EXPORTER_OTLP_ENDPOINT` 等 OpenTelemetry 配置。Rumable 使用[配置页](https://beacon-observability.github.io/rumable/latest/setup/index.html)中的浏览器应用和上报设置。

零代码接入仍需调整部署配置，但无需修改应用源代码。自动采集范围以各指南中列明的框架、依赖库或网站响应为准。

## 支持的语言版本

以下版本对应各语言指南中的 Beacon 发行版；Profile 和 Security 的额外要求见对应指南。

| 语言 | 版本要求 |
| --- | --- |
| [Java](zero-code/java.md) | JDK 1.8（Java 8）、11、17、21、25、26 |
| [Python](zero-code/python.md) | Python 3.10、3.11、3.12、3.13、3.14 |
| [Node.js](zero-code/nodejs.md) | Node.js 18.19+、20.6+、22、24 |
| [.NET](zero-code/dotnet.md) | 主线支持 CoreCLR .NET 10、11。CentOS 7.9 x86_64 上的 .NET 8 请参阅[维护版 1.1.2.1](zero-code/dotnet.md#centos-7-maintenance-release) |
| [PHP](zero-code/php.md) | Linux glibc x86_64，PHP 8.2、8.3、8.4 |
| [Ruby](ruby.md) | CRuby 3.3.12；源码 gem 要求 Ruby 3.3+，其他运行时支持请参阅语言指南 |
| [Rust / Fastrace](fastrace.md) | Rust 1.91.0+ 与 Cargo |
| [C++](cpp.md) | C++17；构建环境见语言指南 |

## 语言项目

| 语言 / 项目 | 接入类型 | 接入方式 | Profile | Security | 发布地址 |
| --- | --- | --- | --- | --- | --- |
| [Java](zero-code/java.md) | 零代码 | Agent：`-javaagent` | [实验性 JFR](profiling/java.md)，需主动开启 | [需主动开启](security/java.md) | [v1.5.5](https://github.com/beacon-observability/beacon-java/releases/tag/v1.5.5) |
| [Python](zero-code/python.md) | 零代码 | 启动器：`beacon` | [需主动开启](profiling/python.md) | [需主动开启](security/python.md) | [Releases](https://github.com/beacon-observability/beacon-python/releases) |
| [Node.js](zero-code/nodejs.md) | 零代码 | 预加载：`NODE_OPTIONS` | [需主动开启](profiling/nodejs.md) | [需主动开启](security/nodejs.md) | [Releases](https://github.com/beacon-observability/beacon-nodejs/releases) |
| [.NET](zero-code/dotnet.md) | 零代码 | 启动器：`beacon-dotnet run` | 暂无受支持的配置 | [实验性，显式开启](security/dotnet.md) | [Releases](https://github.com/beacon-observability/beacon-dotnet/releases) |
| [PHP](zero-code/php.md) | 零代码 | 统一安装器：`beacon-setup.php` | 暂无受支持的配置 | [实验性，显式开启](security/php.md) | [Releases](https://github.com/beacon-observability/beacon-php/releases) |
| [Ruby](ruby.md) | SDK（源码集成） | Net::HTTP 链路追踪、[可选 SQL 注释](ruby.md#dbm)与[数据库别名](ruby.md#db-alias) | [实验性 Profiling](ruby.md#profiling) | [可选 gem](security/ruby.md) | [Releases](https://github.com/beacon-observability/beacon-ruby/releases) |
| [Rust / Fastrace](fastrace.md) | SDK | 链路追踪 SDK：显式代码埋点 | 不提供 | 不提供 | [Releases](https://github.com/beacon-observability/fastrace/releases) |
| [C++](cpp.md) | SDK | 源码 SDK：显式埋点 | 未提供 | [可选库](security/cpp.md) | [Releases](https://github.com/beacon-observability/beacon-cpp/releases) |
| [OBI（eBPF）](zero-code/obi.md) | 零代码 | 独立 eBPF 进程 | 不在本文支持范围 | 不在本文支持范围 | [Releases](https://github.com/beacon-observability/beacon-obi/releases) |
| [浏览器 / Rumable](rumable.md) | 零代码 | Web SDK 注入：Nginx / IIS | 不提供 | 不提供 | [Releases](https://github.com/beacon-observability/rumable/releases) |

各项目独立维护版本与发布节奏。请通过发布链接查看可用版本与下载资源，通过对应语言指南查看运行时要求。表中的 Profile 和 Security 指服务端能力；Rumable 提供浏览器 RUM。

Ruby 当前提供源码发行包，支持 Net::HTTP 链路追踪、可选 SQL 注释和 `BEACON_SERVICE_MAPPING` 数据库别名；v1.3.4 通过 GitHub 分发可选的 Security 0.4.2（Security Wire v1）和实验性 Profiling 0.1.2 gem（两个 gem 版本均保持不变），链路追踪和 Security 仍需显式 SDK 配置，Profiling 提供独立预加载入口，示例环境与限制请参阅 [Ruby 指南](ruby.md)。Fastrace 需要在应用代码中显式埋点并初始化 reporter。

Security 默认关闭。已发布的 Java、Python、Node.js、.NET、PHP、Ruby 和 C++ 启用方式及运行时范围请参阅 [Security 指南](security/index.md)。

Java 1.5.5、Python 1.5.2 和 Node.js 4.1.3 默认过滤无利用证据的安全发现，并提供恢复导出的开关。参阅 [Security 导出策略](security/index.md#finding-export-policy)。
