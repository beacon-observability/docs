---
sidebar_position: 4
title: .NET
description: 使用 beacon-dotnet 启动未修改的 .NET 应用。
---

# .NET 零代码接入

Beacon .NET 1.1.6 提供原生安装包和跨平台 `beacon-dotnet` 命令。以下示例适用于 x64 Debian 或 Ubuntu；其他系统与架构请在[发布页面](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.6)选择对应安装包。

该版本采用 [OpenTelemetry .NET Automatic Instrumentation v1.20.0](https://github.com/open-telemetry/opentelemetry-dotnet-instrumentation/releases/tag/v1.20.0)。Beacon 安装包使用独立的发布版本号。

## 支持版本

| 运行时 | 版本 |
| --- | --- |
| CoreCLR | .NET 10、11 |

Security 的系统与架构要求见 [Security 指南](../security/dotnet.md)。

在 CentOS 7.9 x86_64 上接入 .NET 8 时，请使用 [CentOS 7 维护版](#centos-7-maintenance-release)。

## 安装

在新目录中下载安装包并校验摘要。

```bash
(
  set -eo pipefail
  base=https://github.com/beacon-observability/beacon-dotnet/releases/download/v1.1.6
  package=beacon-dotnet-1.1.6-linux-amd64.deb
  curl -fLO "$base/$package"
  curl -fLO "$base/checksums.txt"
  awk -v package="$package" '$2 == package' checksums.txt | sha256sum --check -
)
```

<details>
<summary>产物来源验证（可选）</summary>

使用支持产物证明的新版本 GitHub CLI，在安装前执行：

```bash
gh attestation verify beacon-dotnet-1.1.6-linux-amd64.deb \
  --repo beacon-observability/beacon-dotnet \
  --signer-workflow beacon-observability/beacon-dotnet/.github/workflows/beacon-release.yml \
  --source-ref refs/tags/v1.1.6 \
  --source-digest 983a17c150fb5f5e94fdf3eff9355f9ac315bbba
```

</details>

校验成功后再安装并检查状态。

```bash
sudo apt install ./beacon-dotnet-1.1.6-linux-amd64.deb
beacon-dotnet status
```

## 启动

```bash
export OTEL_SERVICE_NAME=my-dotnet-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
beacon-dotnet run dotnet MyApp.dll
```

`run` 只对其子进程启用探针。Beacon .NET 当前未提供受支持的用户级持续 Profile 配置，因此无需设置 Profile 环境变量。

## 升级与验证

如果正在导出 Security 数据，升级前先[迁移接收端和配置](../security/dotnet.md#migration)。常规遥测继续使用现有 OTLP 设置。

从发布页下载相同系统和架构的 1.1.6 软件包，使用原包管理器安装。升级后重启已接入的应用，再检查 `beacon-dotnet version` 和 `beacon-dotnet status`。

如果安装过已撤回的 Beacon .NET 2.x，请先停止受影响的应用，使用原安装方式卸载旧版，再安装 1.1.6。如有需要，重新注册探针，然后重启应用并核对已安装的版本。

发布资源包含 Linux glibc/musl x64 和 ARM64 归档、Windows 归档与 x64 MSI、macOS ARM64 归档（macOS 14 或更高版本）、Linux DEB/RPM 软件包和 NuGet 软件包。原生软件包尚未配置操作系统签名；需要核对产物来源时，可使用上面的验证命令。

macOS 的[发布后安装验证](https://github.com/beacon-observability/beacon-dotnet/actions/runs/51501717345)与 Security CI 分开执行，请单独核对结果。

[可选的 CentOS 7 构建](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.6/packaging/linux/centos7.md)用于在 glibc 2.17 上加载原生 profiler。单独构建的兼容 RPM 和 ZIP 未包含在 1.1.6 发布附件中。主线使用的 .NET 10/11 运行时要求 glibc 2.27 或更高版本，无法在原生 CentOS 7.9 上运行。主线 1.1.6 不面向 .NET 8 或 9。

## CentOS 7 维护版 {#centos-7-maintenance-release}

[Beacon .NET 1.1.2.1](https://github.com/beacon-observability/beacon-dotnet/releases/tag/v1.1.2.1) 适用于使用 glibc 2.17 且具备可正常运行的 .NET 8 运行时的 CentOS 7.9 x86_64。[发布验收](https://github.com/beacon-observability/beacon-dotnet/actions/runs/48273823105) 使用 .NET 8.0.16，覆盖 RPM 全新安装、ZIP 解压安装，以及从 1.0.0 和 1.1.2 升级 RPM。每种场景均确认 profiler 成功附加、应用正常响应 HTTP 请求，且本地 OTLP Collector 收到 ASP.NET Core 服务端 span。

下载 [CentOS 7 x86_64 RPM](https://github.com/beacon-observability/beacon-dotnet/releases/download/v1.1.2.1/beacon-dotnet-1.1.2.1-linux-x86_64-centos7.rpm) 或 [Linux glibc x64 ZIP](https://github.com/beacon-observability/beacon-dotnet/releases/download/v1.1.2.1/beacon-dotnet-auto-1.1.2.1-linux-glibc-x64.zip)，并下载 [checksums.txt](https://github.com/beacon-observability/beacon-dotnet/releases/download/v1.1.2.1/checksums.txt)。旧版在线安装脚本要求三段式版本号，请直接下载对应文件。

将两个下载文件放在同一目录，安装前使用支持产物证明的新版本 GitHub CLI 进行验证。如需登录，先运行 `gh auth login`。RPM 没有原生包签名。

```bash
(
  set -eo pipefail
  package=beacon-dotnet-1.1.2.1-linux-x86_64-centos7.rpm
  # 如果下载的是 ZIP，请设置 package=beacon-dotnet-auto-1.1.2.1-linux-glibc-x64.zip
  awk -v package="$package" '$2 == package' checksums.txt | sha256sum --check -
  for file in checksums.txt "$package"; do
    gh attestation verify "$file" \
      --repo beacon-observability/beacon-dotnet \
      --signer-workflow beacon-observability/beacon-dotnet/.github/workflows/beacon-release-centos7.yml \
      --source-ref refs/tags/v1.1.2.1 \
      --source-digest c663891b856ddba2cfb1c44b630355f0beea1036
  done
)
```

两个下载文件均通过验证后，参考[启动](#启动)一节配置 OTLP 变量，将端点设为你的 Collector，并选择对应的安装方式。

- **RPM。** 使用 `sudo rpm -Uvh beacon-dotnet-1.1.2.1-linux-x86_64-centos7.rpm` 安装或升级。用 `rpm -q beacon-dotnet` 检查已安装版本，再重启通过 `beacon-dotnet run` 启动的应用。回退时，用 `sudo rpm -Uvh --oldpackage <previous-rpm>` 安装此前已验证的 RPM，然后重启应用。回退到 1.0.0 会重现 CentOS 7 上已知的 profiler 加载错误。
- **ZIP。** 使用 `unzip beacon-dotnet-auto-1.1.2.1-linux-glibc-x64.zip -d "$HOME/beacon-dotnet-1.1.2.1"` 解压到新目录。将服务环境中的 `OTEL_DOTNET_AUTO_HOME` 设为该目录的绝对路径，然后用 `"$OTEL_DOTNET_AUTO_HOME/instrument.sh" dotnet MyApp.dll` 启动应用。升级或回退时，将环境变量和启动脚本路径都指向所需版本的已验证解压目录，然后重启应用。

向已接入的 ASP.NET Core 应用发送 HTTP 请求，在配置的 OTLP Collector 中确认收到该请求的服务端 span。

## 可选数据库监控（DBM）

DBM 默认关闭（`BEACON_DBM_PROPAGATION_MODE=disabled`），默认不修改 SQL。该能力依赖原生 CLR profiler（`beacon-dotnet run`），在启动前读取配置，修改后需重启应用生效。AppContext 字符串属性（`beacon.dbm.propagation.mode` 和 `beacon.dbm.always-append-sql-comment`）优先级高于同名环境变量。

```bash
export OTEL_SERVICE_NAME=orders
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_SERVICE_MAPPING=postgresql=orders-db
beacon-dotnet run dotnet MyApp.dll
```

- **模式。** `service` 注入服务与数据库元数据（`db.namespace`、`db.system.alias`、`db.system.name`、`deployment.environment.name`、`server.address`、`service.name`、`service.version`），可选配合 `BEACON_SERVICE_MAPPING`。`full` 在直接命令存在有效驱动 Span 时还会附加 `traceparent`。DBM 本身不会自动开启链路追踪。
- **注释位置。** `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` 默认为 `false`（在安全位置前置注释，对 `CALL`、MySQL/MariaDB 转义调用和 PostgreSQL 优化器提示改为后置）；设为 `true` 时在末尾分号前追加。
- **支持驱动与边界。** 已在 Linux x64 与 .NET 10 上验证 PostgreSQL 16.15（`Npgsql` 10.0.3）、MySQL 8.4.9（`MySqlConnector` 2.6.2）和 MariaDB 11.4.14（`MySqlConnector` 2.6.2）。直接同步文本命令（绑定连接的 `ExecuteReader`、`ExecuteScalar`、`ExecuteNonQuery`）支持 `service` 和 `full`（`NpgsqlDataSource.CreateCommand` 会隐藏连接并被跳过）。同步预编译（`Prepare`）仅附加静态元数据。异步 API、批处理、存储过程命令、多路复用、.NET Framework、其他驱动版本、`MySql.Data`、Oracle 和 SQL Server 不在此支持矩阵内。
- **隐私。** SQL 注释会出现在数据库日志和查询视图中。请勿在服务或数据库元数据中放入敏感信息；绑定参数值和 SQL 字面量绝不会被写入注释。
- **配置回滚。** 将 `BEACON_DBM_PROPAGATION_MODE` 设为 `disabled`（或移除该变量）并重启应用即可恢复。

优先级规则与边界行为请参阅 [DBM 配置参考](https://github.com/beacon-observability/beacon-dotnet/blob/v1.1.6/docs/config.md#beacon-database-monitoring-dbm)。

## 可选 Security

1.1.6 包含默认关闭的实验性 [Security 和运行时程序集清单](../security/dotnet.md)。请配置独立的 Security Wire v1 接收端并验证两类信号；其运行时支持范围小于可下载平台集合。

## 调试与诊断

先检查安装状态，再指定可写目录保存探针的调试日志：

```bash
beacon-dotnet status
mkdir -p beacon-dotnet-logs
OTEL_LOG_LEVEL=debug OTEL_DOTNET_AUTO_LOGGER=file \
  OTEL_DOTNET_AUTO_LOG_DIRECTORY="$PWD/beacon-dotnet-logs" \
  beacon-dotnet run dotnet MyApp.dll
```

`OTEL_DOTNET_AUTO_LOG_DIRECTORY` 必须对实际应用进程的运行身份可写。需要在终端查看诊断日志时，可将 `OTEL_DOTNET_AUTO_LOGGER` 改为 `console`。

排障后恢复原启动命令；若在服务配置中设置了这些调试变量，请移除并重启应用。
