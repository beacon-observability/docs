---
sidebar_position: 5
title: PHP
description: 通过统一安装脚本部署 Beacon PHP，并在应用代码运行前自动加载 Agent。
---

# PHP 零代码接入

[Beacon PHP 1.3.3](https://github.com/beacon-observability/beacon-php/releases/tag/v1.3.3) 支持 Linux glibc x86_64 上的 PHP 8.2–8.4。独立安装需要 `tar` 或 PHP Phar。安装器会部署隔离运行时，无需 Composer，也不修改应用依赖。

## 下载与校验

下载该版本的编译安装器。校验失败时请停止安装。发行附件中的 `SHA256SUMS` 还列出了运行时压缩包、库 ZIP、安装器及许可证的摘要。

```bash
curl --fail --location --output beacon-setup.php \
  https://github.com/beacon-observability/beacon-php/releases/download/v1.3.3/beacon-setup.php &&
echo '3ad570f9b459c288c06b623262bb0e0bbc9fae61c8578eab2625e5ef92b58895  beacon-setup.php' | sha256sum -c -
```

## 安装

安装器固定使用 [Beacon 原生扩展 1.1.0](https://github.com/beacon-observability/beacon-php-instrumentation/releases/tag/v1.1.0)，`phpversion("opentelemetry")` 显示的是引擎版本 `1.5.0`。自行管理扩展时，请先升级到 Beacon 1.1.0。确保有权写入 PHP 扩展目录、INI 目录和 `/opt/beacon/php`。可加 `--dry-run` 预览变更。

```bash
php beacon-setup.php --php-bin=all \
  --service-name=my-php-service \
  --otlp-endpoint=http://127.0.0.1:4318
```

## 升级到 1.3.3

使用实验性 Security 时，请先[迁移接收端](../security/php.md#migration)。历史 2.x、3.x 构建的版本排序高于 1.3.3。独立安装升级时请明确使用上面已校验的 **1.3.3 安装器**。

```bash
php beacon-setup.php upgrade --php-bin=all
```

使用 [Composer 项目模式](https://github.com/beacon-observability/beacon-php/blob/v1.3.3/docs/standalone.md#advanced-composer-project-integration) 时，改由应用所有者执行以下命令，需安装 Composer 和 PHP ZIP。安装器会使用发行版 ZIP 作为 Composer artifact，更新项目文件并将 `beacon-observability/beacon-php` 精确固定为 `1.3.3`。

```bash
php beacon-setup.php --mode=project --project=/srv/application --components=auto
```

## 启动与管理

安装或升级后重启 PHP-FPM 或 Apache。通过 FPM 池配置将环境变量传给 Worker。按原启动方式运行应用并产生请求。如需卸载，执行 `php beacon-setup.php uninstall --php-bin=all` 并重启服务。PHP 暂无性能分析组件。

```bash
php beacon-setup.php doctor --php-bin=all
php public/index.php
```

## 调试与诊断

```bash
php beacon-setup.php doctor --php-bin=all > beacon-php-doctor.txt
OTEL_LOG_LEVEL=debug OTEL_PHP_LOG_DESTINATION=stderr \
  php public/index.php 2> beacon-php-debug.log
```

`doctor` 检查托管的启动配置、Beacon 扩展，并对 CLI 目标检查独立运行时实际加载情况；它不确认 OTLP 投递。每个 FPM 池都需要通过真实请求验证：CLI 与 FPM 可能使用不同的 INI、环境变量和池级覆盖配置。

使用 PHP-FPM 时，将调试变量传给实际 Worker，并通过 FPM 日志配置收集标准错误。排障后移除调试覆盖变量并重启 Worker。
