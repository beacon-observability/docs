---
sidebar_position: 5
title: PHP
description: 通过统一安装脚本部署 Beacon PHP，并在应用代码运行前自动加载 Agent。
---

# PHP 零代码接入

[Beacon PHP 1.3.5](https://github.com/beacon-observability/beacon-php/releases/tag/v1.3.5) 支持 Linux glibc x86_64 上的 PHP 8.2–8.4。独立安装需要 `tar` 或 PHP Phar。安装器会部署隔离运行时，无需 Composer，也不修改应用依赖。

## 下载与校验

下载该版本的编译安装器。校验失败时请停止安装。发行附件中的 `SHA256SUMS` 还列出了运行时压缩包、库 ZIP、安装器及许可证的摘要。

```bash
curl --fail --location --output beacon-setup.php \
  https://github.com/beacon-observability/beacon-php/releases/download/v1.3.5/beacon-setup.php &&
echo '760a58ce031ad0b73287e69dddb88f142797f9f6314bcb5bff019b2e20a9d311  beacon-setup.php' | sha256sum -c -
```

## 安装

安装器固定使用 [Beacon 原生扩展 1.1.0](https://github.com/beacon-observability/beacon-php-instrumentation/releases/tag/v1.1.0)，`phpversion("opentelemetry")` 显示的是引擎版本 `1.5.0`。自行管理扩展时，请先升级到 Beacon 1.1.0。确保有权写入 PHP 扩展目录、INI 目录和 `/opt/beacon/php`。可加 `--dry-run` 预览变更。

```bash
php beacon-setup.php --php-bin=all \
  --service-name=my-php-service \
  --otlp-endpoint=http://127.0.0.1:4318
```

## 升级到 1.3.5

使用实验性 Security 时，请先[迁移接收端](../security/php.md#migration)。历史 2.x、3.x 构建的版本排序高于 1.3.5。独立安装升级时请明确使用上面已校验的 **1.3.5 安装器**。

```bash
php beacon-setup.php upgrade --php-bin=all
```

使用 [Composer 项目模式](https://github.com/beacon-observability/beacon-php/blob/v1.3.5/docs/standalone.md#advanced-composer-project-integration) 时，改由应用所有者执行以下命令，需安装 Composer 和 PHP ZIP。安装器会使用发行版 ZIP 作为 Composer artifact，更新项目文件并将 `beacon-observability/beacon-php` 精确固定为 `1.3.5`。

```bash
php beacon-setup.php --mode=project --project=/srv/application --components=auto
```

## 启动与管理

安装或升级后重启 PHP-FPM 或 Apache。通过 FPM 池配置将环境变量传给 Worker。按原启动方式运行应用并产生请求。如需卸载，执行 `php beacon-setup.php uninstall --php-bin=all` 并重启服务。PHP 暂无性能分析组件。

```bash
php beacon-setup.php doctor --php-bin=all
php public/index.php
```

## 数据库别名 {#db-alias}

实验性数据库组件别名在未设置或关闭 DBM 时同样生效。在启动 PHP 前于 Worker 环境变量中设置 `BEACON_SERVICE_MAPPING`；使用 PHP-FPM 时通过池配置传入，并在修改后重启 Worker。

```bash
export BEACON_SERVICE_MAPPING='postgres=Orders DB,mysql=inventory,mongodb=documents'
```

- **行为与匹配规则**：命中规则会在导出前为符合条件的 `CLIENT` Span 设置或替换 `db.system.alias`（按顺序读取 `db.system.name`、`db.system` 中首个非空字符串），保持 `peer.service`、资源属性、Span 名称、Trace 上下文、端点及原始数据库属性不变。冲突规则会禁用对应键（包括后续重复项）并输出一条不含配置值的启动警告。未设置或留空时关闭映射。
- **独立包与 Composer 支持范围**：独立运行时内置 PDO（`io.opentelemetry.contrib.php.pdo`：SQLite、PostgreSQL、MySQL、MariaDB）以及 Laravel 查询（`io.opentelemetry.contrib.php.laravel.query`）和 Redis（`io.opentelemetry.contrib.php.laravel.redis`）监听器（需触发 Laravel 数据库和 Redis 命令事件）。Composer 项目（`--mode=project` 或应用自行管理）还可使用 `mysqli`、MongoDB、原生 PostgreSQL（`open-telemetry/opentelemetry-auto-postgresql`，用于 `pg_*` 调用，需单独安装）以及 Doctrine DBAL 连接 Span（需安装对应官方插桩包）。无数据库系统的 Span、通用 Laravel/HTTP/队列/缓存作用域、直接 Predis 或 phpredis 作用域，以及 Composer 中在 Beacon 启动前已结束的 Span 均不包含在内。详见[已测试包与匹配规则](https://github.com/beacon-observability/beacon-php/blob/v1.3.5/docs/database-aliases.md)。
- **回滚**：取消设置 `BEACON_SERVICE_MAPPING`（或设为空）并重启 PHP Worker 即可停用别名并从 DBM 注释中移除映射别名。如需恢复 v1.3.4 行为，请重新安装 v1.3.4、恢复原映射并重启 Worker。

## 可选数据库监控（DBM） {#dbm}

实验性 SQL 注释传播默认关闭（`BEACON_DBM_PROPAGATION_MODE=disabled`）。该能力仅适用于独立运行时，仅从启动前的 Worker 环境变量读取配置（PHP INI 指令和 CLI `-d` 参数均不生效），修改后需重启 Worker。使用 PHP-FPM 时，请通过池配置传入这些环境变量。

```bash
export OTEL_SERVICE_NAME=orders
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_SERVICE_MAPPING='postgresql=orders-db,mysql=inventory'
```

- **PDO MariaDB 映射变更**：独立 PDO DBM 注释现对 MySQL 和 MariaDB 统一使用 `mysql` 映射（因为 PDO MySQL 对 MariaDB 连接上报 `mysql`）。请将原 `mariadb=...` 规则替换为 `mysql=...`，并在需要时协调两类服务器的别名；注释中的 MariaDB 服务端标识仍为 `mariadb`。
- **模式与位置**：`service` 注入静态服务与目标元数据（`db.namespace`、`db.system.alias`、`db.system.name`、`deployment.environment.name`、`server.address`、`service.name`、`service.version`）。`full` 在直接调用 `PDO::query` 和 `PDO::exec` 时还会附加当前数据库 `CLIENT` span 的 `traceparent`（需同时启用 SDK 与 PDO 链路追踪）。`BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` 默认为 `false`（在首个 SQL 词法单元前插入，调用语句与 PostgreSQL 优化器提示会自动改为追加）；设为 `true` 时在末尾分号前追加。末尾存在有效行注释、存在歧义的引号边界、PostgreSQL 驱动转义语法以及边界已包含 DBM 元数据的语句将原样透传。
- **支持路径与边界**：已在独立 CLI（PHP 8.2–8.4、Beacon 原生扩展 1.1.0 / 引擎版本 `1.5.0`、官方 `auto-pdo` 0.6.0）下验证 PostgreSQL 16.15（`pdo_pgsql`）、MySQL 8.4.9（`pdo_mysql` + `mysqlnd`）和 MariaDB 11.4.14（`pdo_mysql` + `mysqlnd`）的同步 PDO。`PDO::prepare` 及复用的预处理执行仅携带静态元数据。应用自行管理的 Composer 安装（`--mode=project`）、`mysqli`、原生 `pg_*` 函数、异步客户端以及其他 PDO 驱动、DSN 别名和 URI 连接均不注入 DBM 注释。上游测试仅校验数据库服务端观测到的 SQL 与内存 span，不验证外部 OTLP 接收端、PHP-FPM 部署或数据库监控入库。
- **隐私**：注释会出现在数据库和代理日志、摘要表、进程视图及 `PDOStatement::queryString` 中，请使用低基数、非敏感的名称。注释仅包含文档列出的键（UTF-8 百分号编码）以及直接 DSN 中的简单主机和数据库名，绝不添加凭据、SQL 字面量或绑定参数值。
- **回滚**：在 Worker 环境变量中设置 `BEACON_DBM_PROPAGATION_MODE=disabled`（或取消该变量）并重启 Worker。如需恢复此前 `mariadb=` 的 PDO DBM 映射行为，请重新安装 v1.3.4、恢复原映射并重启 Worker。

完整规则与边界行为见 [DBM 配置与位置指南](https://github.com/beacon-observability/beacon-php/blob/v1.3.5/docs/dbm.md)。

## 调试与诊断

```bash
php beacon-setup.php doctor --php-bin=all > beacon-php-doctor.txt
OTEL_LOG_LEVEL=debug OTEL_PHP_LOG_DESTINATION=stderr \
  php public/index.php 2> beacon-php-debug.log
```

`doctor` 检查托管的启动配置、Beacon 扩展，并对 CLI 目标检查独立运行时实际加载情况；它不确认 OTLP 投递。每个 FPM 池都需要通过真实请求验证：CLI 与 FPM 可能使用不同的 INI、环境变量和池级覆盖配置。

使用 PHP-FPM 时，将调试变量传给实际 Worker，并通过 FPM 日志配置收集标准错误。排障后移除调试覆盖变量并重启 Worker。
