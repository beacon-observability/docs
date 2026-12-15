---
sidebar_label: Ruby
sidebar_position: 5
title: Ruby Security
description: 启用通过 GitHub 分发的 Beacon Ruby Security gem，验证安全发现和运行时清单。
---

# Ruby Security

[Beacon Ruby v1.3.2](https://github.com/beacon-observability/beacon-ruby/releases/tag/v1.3.2)
在源码包之外分发 `beacon-security-0.4.2.gem`。Security 默认关闭，需要显式配置
Rack 中间件和 SDK。先按 [Ruby 下载指南](../ruby.md)校验五个 Release 资产。
使用 `gem install ./beacon-security-0.4.2.gem --no-document` 安装已校验的 GitHub 资产。该版本未发布到 RubyGems，依赖项（包括 `google-protobuf` 4.36.2 和 `grpc` 1.86.0）从 RubyGems 安装。升级用户请[先升级接收端](#migration)。

## 应用配置

安装已下载的 gem 后，在应用 Gemfile 中加入：

```ruby
gem 'beacon-security', '= 0.4.2'
gem 'opentelemetry-sdk'
gem 'rack'
```

启动 Security 前加载 Rack 和可选客户端。在 Rack 应用的 `config.ru` 中配置应用的
OpenTelemetry provider 后接入：

```ruby
require 'rack'
require 'net/http'
# require 'pg'
# require 'mysql2'
require 'opentelemetry/sdk'
require 'beacon/security'

OpenTelemetry::SDK.configure
security = Beacon::Security.start
use Beacon::Security::Middleware, runtime: security
run MyApplication
```

将 Security 中间件置于 OTel Rack 服务端 Span 中间件内部，以关联链路上下文。
Security 复用 SDK Resource。请将示例地址替换为 Security Wire v1 接收端的基础 URL。

```bash
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:9529
bundle exec rackup
```

每个 worker 在 fork 后启动一次。退出时先执行 `security.force_flush`、
`security.shutdown`，再刷新和关闭应用 OTel provider。晚加载客户端需显式调用
`Beacon::Security::Hooks.install`。

## 配置与范围

HTTP 在基础 URL 后追加 `/v1/security/findings` 和 `/v1/security/sbom/snapshots`。
使用 gRPC 时选择 `grpc`，填写不含 RPC 路径的地址，例如 `http://127.0.0.1:4317`。
两种模式均可用 `https` 启用 TLS 验证。单独覆盖地址时，`BEACON_SECURITY_FINDINGS_EXPORTER_ENDPOINT` 和 `BEACON_SECURITY_SBOM_EXPORTER_ENDPOINT` 接受完整 HTTP URL 或 gRPC 服务地址。

| 变量 | 默认值 | 含义 |
| --- | --- | --- |
| `BEACON_SECURITY_ENABLED` | `false` | 启用运行时。 |
| `BEACON_SECURITY_EXPORTER_MODE` | `none` | 选择 `http` 或 `grpc` 启用远程导出。 |
| `BEACON_SECURITY_EXPORTER_ENDPOINT` | 未设置 | 没有有效地址的信号不会远程导出。 |
| `BEACON_SECURITY_FINDINGS_EXPORTER_ENABLED` | `true` | 允许导出安全发现。 |
| `BEACON_SECURITY_SBOM_EXPORTER_ENABLED` | `true` | 允许导出清单。 |
| `BEACON_SECURITY_EXPORT_NO_EVIDENCE_ENABLED` | `false` | 导出 `no_evidence` findings；unknown/suspected 不受此开关影响。 |
| `BEACON_SECURITY_SBOM_ENABLED` | `true` | Security 启用时收集已激活的 gem。 |
| `BEACON_SECURITY_SBOM_REFRESH_SECONDS` | `300` | 每轮完成后的正整数间隔；非法或零值回退到 300。 |
| `BEACON_SECURITY_SBOM_RESEND_INTERVAL_SECONDS` | `1800` | 未变化清单的最短重发间隔；非法或零值回退到 1800。 |
| `BEACON_SECURITY_LOCAL_OUTPUT_ENABLED` | `false` | 启用进程本地诊断。 |
| `BEACON_SECURITY_OUTPUT` | `beacon-security-output` | 诊断目录。 |
| `BEACON_SECURITY_EVIDENCE_FILE` | 未设置 | 可选 findings JSONL，仅本地输出开启时生效。 |

将 Rack 扁平查询参数和请求头值与部分 PG/mysql2 SQL 模板、Kernel system/spawn、
File 和 Net::HTTP 调用进行关联。SQL 绑定参数值不参与模板匹配，授权与 Cookie 头被
排除。不会导出原始请求值、SQL 或 Shell 文本。应用提供的路由元数据必须是静态模板，
不能使用原始请求路径。

这是有预算限制的子串关联：不相关的相同字符串可能匹配，转换后的值可能无法关联。
安全发现采用 fingerprint v1、`precision=approximate`、
`collection_complete=false` 和 `unknown` 攻击证据。它表示调用观测，不确认漏洞。
请求体、异步传播、流式响应体、净化器/攻击分析、Rails 专属适配及其他客户端 API 不在
模型范围内。

每个请求最多保留 64 个输入源，每个 4096 字节、总计 65,536 字节，以及 128 个指纹和
1024 次敏感调用观测。超过 65,536 字节的查询或调用输入不参与分析。安全发现与 SBOM 分别使用容量为 1024 条的队列并独立重试。队列满时可能丢失记录，不提供持久化重放。

运行时清单最多观测 10,000 个已激活
gem。首次采集和已激活 gem 列表变化时发送，未变化的清单达到重发间隔后在下一轮采集时发送。大列表分片后，消费者必须收齐分片才能替换清单。
Linux procfs 和启动时钟提供进程时间；不支持的时间源不发送清单。

## 从 Logs 迁移 {#migration}

先升级接收端，使其能通过 Security Wire v1 protobuf（`beacon.security.v1`，`beacon-security-proto-v1`）接收两类信号。接收端必须收齐 SBOM 分片并验证完整快照哈希后才能替换清单。如果接收端仅支持 OTLP Logs，请继续使用 Ruby v1.3.1 和 Security 0.4.1。

移除 `Beacon::Security.start` 的 `logger:` 参数。Security 0.4.2 忽略应用的 Logs 配置，不双写。应用日志仍可独立配置。本地诊断保留紧凑的 schema v2 JSON，省略 `observed_at` 和 `occurrence_id`。回滚时同时恢复 v1.3.1、gem 0.4.1、旧锁文件、Logs 初始化及对应的 LogRecord 消费者。重启后验证两类信号。

## 验证交付

使用上文的导出配置和兼容的测试接收端，从解压后的源码根目录运行探针。开发依赖需要数据库客户端库和 MySQL 开发头文件。

```bash
cd security
BUNDLE_FROZEN=true bundle install
BEACON_VALIDATION_RUN="ruby-wire-$(date +%s)" bundle exec python3 test/collector_smoke.py
```

在后端核对探针的安全发现和清单 ID。刷新成功、链路 Collector 检查或旧 Logs 测试均不能证明入库。早期接收端测试发现快照哈希校验和相同时间戳的元数据处理存在缺口。DataKit 和后端验收仍未确认。参阅[测试限制](https://github.com/beacon-observability/beacon-ruby/blob/v1.3.2/security/ACCEPTANCE.md)和[配置参考](https://github.com/beacon-observability/beacon-ruby/blob/v1.3.2/security/README.md)。

缺少数据时，按信号检查 `security.stats.snapshot` 中的配置错误、队列溢出、拒收和重试耗尽计数。确认中间件顺序，并触发模型覆盖的输入与敏感调用。设置 `BEACON_SECURITY_ENABLED=false` 并重启即可关闭 Security。
