---
sidebar_label: C++
title: C++ Security
description: 构建可选的 C++ 库，通过 Security Wire v1 验证应用上报的安全发现和已加载映像快照。
---

# C++ Security

[Beacon C++ v0.1.1](https://github.com/beacon-observability/beacon-cpp/releases/tag/v0.1.1) 在构建和运行时均默认关闭 Security。应用需要描述从输入到敏感调用的数据流。SDK 不会自动拦截调用，也不能判断漏洞是否可利用。

## 构建示例

按 [C++ SDK 指南](../cpp.md) 完成首次 CMake 配置，另安装 `libssl-dev` 和 `zlib1g-dev`。在解压后的源码根目录复用已配置的构建目录，安装到新前缀。若需一元 gRPC，在第一条命令中添加 `-DBEACON_SECURITY_GRPC=ON`，并使用支持 HTTP/2 的 libcurl。

```bash
cmake -S . -B build -DBEACON_SECURITY=ON
cmake --build build --parallel 3
cmake --install build --prefix "$PWD/install-security"
cmake -S beacon/security/example -B build/app -DCMAKE_PREFIX_PATH="$PWD/install-security"
cmake --build build/app
BEACON_SECURITY_ENABLED=true ./build/app/report
```

[示例](https://github.com/beacon-observability/beacon-cpp/blob/v0.1.1/beacon/security/example/main.cc) 模拟文件查找，不打开文件。远程导出默认为 `none`。在应用中使用 `find_package(beacon-security CONFIG REQUIRED)` 并链接 `beacon::security`。在 fork 后使用链路 SDK 的同一份 Resource 为每个进程创建一个 `Security` 客户端。若需关联链路，在对应 Span 活跃时于敏感调用处执行 `Report`。仅传入结构化标签，避免传入密钥和原始请求值。

## 导出到接收端

Security Wire v1 独立于链路和 OTLP Logs。创建客户端前设置以下变量，将示例 HTTP 基础 URL 换成兼容接收端的地址。

```bash
export BEACON_SECURITY_ENABLED=true
export BEACON_SECURITY_EXPORTER_MODE=http
export BEACON_SECURITY_EXPORTER_ENDPOINT=http://127.0.0.1:9529
./build/app/report
```

HTTP 在基础 URL 后追加 `/v1/security/findings` 和 `/v1/security/sbom/snapshots` 发送 protobuf。构建时启用 gRPC 后，可将模式改为 `grpc`，地址需带协议且不含 RPC 路径，例如 `http://127.0.0.1:4317`。非回环地址请使用 HTTPS。客户端证书和分信号地址配置见[传输设置](https://github.com/beacon-observability/beacon-cpp/blob/v0.1.1/beacon/security/README.md#configuration)。

启用 Security 后默认采集运行时 SBOM。扫描仅上报当时可见的已加载映像的文件名，不推断包版本、文件哈希或静态链接依赖。设置 `BEACON_SECURITY_SBOM_ENABLED=false` 可关闭扫描。默认过滤标记为 `no_evidence` 的安全发现。

## 验证与关闭

将输出的 `event` 和 `collection` ID 与接收端记录核对。检查 `config_error`、`findings_accepted`、`parts_accepted` 和 `lost`。不支持的 gRPC 配置会关闭远程导出，不会回退到 Logs。通过 `Inspect()` 查看诊断信息。SDK 不写入载荷文件，也不提供磁盘重放。先调用 `Flush(timeout)`，再调用 `Shutdown(timeout)`。若关闭超时，保留客户端和模块并重试，直到关闭返回 true 后再卸载。

[发布清单](https://github.com/beacon-observability/beacon-cpp/releases/download/v0.1.1/release-manifest.json) 记录了 Debian 13 x86_64 上关闭 Logs 后与本地 HTTP 和 gRPC 接收端的 mTLS 验证。这些结果不能证明 DataKit 互操作性或后端持久化。
