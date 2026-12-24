---
sidebar_position: 5
title: PHP
description: 通过统一安装脚本部署 Beacon PHP，并在应用代码运行前自动加载 Agent。
---

# PHP 零代码接入

[Beacon PHP 1.3.4](https://github.com/beacon-observability/beacon-php/releases/tag/v1.3.4) 支持 Linux glibc x86_64 上的 PHP 8.2–8.4。独立安装需要 `tar` 或 PHP Phar。安装器会部署隔离运行时，无需 Composer，也不修改应用依赖。

## 下载与校验

下载该版本的编译安装器。校验失败时请停止安装。发行附件中的 `SHA256SUMS` 还列出了运行时压缩包、库 ZIP、安装器及许可证的摘要。

```bash
curl --fail --location --output beacon-setup.php \
  https://github.com/beacon-observability/beacon-php/releases/download/v1.3.4/beacon-setup.php &&
echo 'bb196f179da245d55066a08ec43fd0deababcedb0cf3e9ae1d44b68092b41996  beacon-setup.php' | sha256sum -c -
```

## 安装

安装器固定使用 [Beacon 原生扩展 1.1.0](https://github.com/beacon-observability/beacon-php-instrumentation/releases/tag/v1.1.0)，`phpversion("opentelemetry")` 显示的是引擎版本 `1.5.0`。自行管理扩展时，请先升级到 Beacon 1.1.0。确保有权写入 PHP 扩展目录、INI 目录和 `/opt/beacon/php`。可加 `--dry-run` 预览变更。

```bash
php beacon-setup.php --php-bin=all \
  --service-name=my-php-service \
  --otlp-endpoint=http://127.0.0.1:4318
```

## 升级到 1.3.4

使用实验性 Security 时，请先[迁移接收端](../security/php.md#migration)。历史 2.x、3.x 构建的版本排序高于 1.3.4。独立安装升级时请明确使用上面已校验的 **1.3.4 安装器**。

```bash
php beacon-setup.php upgrade --php-bin=all
```

使用 [Composer 项目模式](https://github.com/beacon-observability/beacon-php/blob/v1.3.4/docs/standalone.md#advanced-composer-project-integration) 时，改由应用所有者执行以下命令，需安装 Composer 和 PHP ZIP。安装器会使用发行版 ZIP 作为 Composer artifact，更新项目文件并将 `beacon-observability/beacon-php` 精确固定为 `1.3.4`。

```bash
php beacon-setup.php --mode=project --project=/srv/application --components=auto
```

## 启动与管理

安装或升级后重启 PHP-FPM 或 Apache。通过 FPM 池配置将环境变量传给 Worker。按原启动方式运行应用并产生请求。如需卸载，执行 `php beacon-setup.php uninstall --php-bin=all` 并重启服务。PHP 暂无性能分析组件。

```bash
php beacon-setup.php doctor --php-bin=all
php public/index.php
```

## 可选数据库监控（DBM）

实验性 SQL 注释传播默认关闭（`BEACON_DBM_PROPAGATION_MODE=disabled`）。该能力仅适用于独立运行时，仅从启动前的 Worker 环境变量读取配置（PHP INI 指令和 CLI `-d` 参数均不生效），修改后需重启 Worker。使用 PHP-FPM 时，请通过池配置传入这些环境变量。

```bash
export OTEL_SERVICE_NAME=orders
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_SERVICE_MAPPING='postgresql=orders-db,mysql=inventory,mariadb=catalog'
```

- **模式与位置**：`service` 注入静态服务与目标元数据（`db.namespace`、`db.system.alias`、`db.system.name`、`deployment.environment.name`、`server.address`、`service.name`、`service.version`）。`full` 在直接调用 `PDO::query` 和 `PDO::exec` 时还会附加当前数据库 `CLIENT` span 的 `traceparent`（需同时启用 SDK 与 PDO 链路追踪）。`BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` 默认为 `false`（在首个 SQL 词法单元前插入，调用语句与 PostgreSQL 优化器提示会自动改为追加）；设为 `true` 时在末尾分号前追加。末尾存在有效行注释、存在歧义的引号边界、PostgreSQL 驱动转义语法以及边界已包含 DBM 元数据的语句将原样透传。
- **支持路径与边界**：已在独立 CLI（PHP 8.2–8.4、Beacon 原生扩展 1.1.0 / 引擎版本 `1.5.0`、官方 `auto-pdo` 0.6.0）下验证 PostgreSQL 16.15（`pdo_pgsql`）、MySQL 8.4.9（`pdo_mysql` + `mysqlnd`）和 MariaDB 11.4.14（`pdo_mysql` + `mysqlnd`）的同步 PDO。`PDO::prepare` 及复用的预处理执行仅携带静态元数据。应用自行管理的 Composer 安装（`--mode=project`）、`mysqli`、原生 `pg_*` 函数、异步客户端以及其他 PDO 驱动、DSN 别名和 URI 连接均不注入 DBM 注释。上游测试仅校验数据库服务端观测到的 SQL 与内存 span，不验证外部 OTLP 接收端、PHP-FPM 部署或数据库监控入库。
- **隐私**：注释会出现在数据库和代理日志、摘要表、进程视图及 `PDOStatement::queryString` 中，请使用低基数、非敏感的名称。注释仅包含文档列出的键（UTF-8 百分号编码）以及直接 DSN 中的简单主机和数据库名，绝不添加凭据、SQL 字面量或绑定参数值。
- **回滚**：在 Worker 环境变量中设置 `BEACON_DBM_PROPAGATION_MODE=disabled`（或取消该变量）并重启 Worker。

完整规则与边界行为见 [DBM 配置与位置指南](https://github.com/beacon-observability/beacon-php/blob/v1.3.4/docs/dbm.md)。

## 调试与诊断

```bash
php beacon-setup.php doctor --php-bin=all > beacon-php-doctor.txt
OTEL_LOG_LEVEL=debug OTEL_PHP_LOG_DESTINATION=stderr \
  php public/index.php 2> beacon-php-debug.log
```

`doctor` 检查托管的启动配置、Beacon 扩展，并对 CLI 目标检查独立运行时实际加载情况；它不确认 OTLP 投递。每个 FPM 池都需要通过真实请求验证：CLI 与 FPM 可能使用不同的 INI、环境变量和池级覆盖配置。

使用 PHP-FPM 时，将调试变量传给实际 Worker，并通过 FPM 日志配置收集标准错误。排障后移除调试覆盖变量并重启 Worker。
