---
sidebar_position: 2
title: Python
description: 通过 beacon 命令启动 Python 应用。
---

# Python 零代码接入

Beacon Python 1.5.2 的零代码流程支持 Python 3.10 至 3.14。请将它安装在应用使用的
同一个虚拟环境中。

## 安装

选择与应用框架匹配的 extra：

```bash
# FastAPI；使用 Flask 或 requests 时替换对应 extra
python -m pip install --upgrade 'beacon-otel[fastapi]==1.5.2'
```

## 升级到 1.5.2

使用 Security 且从基于 Logs 的版本升级时，请**先[准备 Wire v1 接收端](../security/python.md#migration)再升级**。仅支持 Logs 的接收端将无法收到安全发现和运行时 SBOM。

升级 [beacon-otel](https://pypi.org/project/beacon-otel/1.5.2/) 时保留原有 extras。使用性能分析时请包含 `profiling`。检查锁文件是否满足核心依赖 `protobuf>=6.33.6,<7` 和 `grpcio>=1.78.0,<2`。OpenTelemetry Core 仍为 `1.45.2`，Contrib 仍为 `0.66b2`。执行 `python -m pip check` 后重启应用。

## 启动

```bash
export OTEL_SERVICE_NAME=my-python-service
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
beacon uvicorn myapp:app
```

将 `uvicorn myapp:app` 替换为应用原有启动命令。可用 `beacon --version` 检查当前生效的版本。

## 容器镜像

[正式镜像](https://github.com/beacon-observability/beacon-python/actions/runs/52254721661) 使用 Debian Bookworm（glibc）和标准 GIL 的 CPython 3.13。Linux `amd64` 与 `arm64` 共用同一标签。可用以下命令检查启动器版本。

```bash
docker run --rm ghcr.io/beacon-observability/beacon-python:1.5.2 beacon --version
```

镜像预装 Requests 探针和性能分析组件。Profiling 与 Security 默认关闭。应用及其依赖需自行提供。以下示例在包含 `app.py` 和 `requirements.txt` 的目录中构建，通过固定多架构索引摘要确保部署使用同一版本。

```dockerfile
FROM ghcr.io/beacon-observability/beacon-python:1.5.2@sha256:e5b265505c0fcc7245538c00de19fa8778cee9b4df0b4d194e2dde7e5a59bbc0
USER root
WORKDIR /srv/app
COPY requirements.txt .
RUN /opt/beacon-python/bin/pip install --no-cache-dir -r requirements.txt && /opt/beacon-python/bin/pip check
COPY app.py .
USER 65532:65532
CMD ["beacon", "python", "app.py"]
```

使用其他框架时，请在依赖文件中加入对应的探针 extra，保留固定的 Beacon 和 OpenTelemetry 版本。运行时传入 `OTEL_SERVICE_NAME` 和容器内可达的接收端地址。请在此镜像中使用内置虚拟环境，不支持将其复制到其他运行环境或将此镜像用作初始化容器。

## 调试与诊断

Beacon Python 1.5.2 的零代码入口没有统一的 SDK 调试日志开关，`OTEL_LOG_LEVEL=debug` 不会自动配置 Python 的 `logging` 级别。需要详细日志时，通过应用已有的日志配置将 `opentelemetry` Logger 设为 `DEBUG` 并配置输出 Handler。

无需修改应用源码的初步诊断，可以在保留 OTLP 导出的同时增加控制台 Span 输出：

```bash
beacon --version
OTEL_TRACES_EXPORTER=otlp,console \
  beacon uvicorn myapp:app > beacon-python-diagnostic.log 2>&1
```

沿用上文的服务名、OTLP 地址和协议，访问一个受支持框架的接口，再检查文件中的 Span。控制台副本可帮助区分“未生成 Span”和“向接收端导出失败”，不代表 OTLP 投递成功，也不是 SDK 调试日志。

排障后恢复原启动命令，移除额外的 `console` 导出器，并恢复应用日志级别。

## 可选数据库监控（DBM）{#dbm}

DBM SQL 注释传播默认关闭（`BEACON_DBM_PROPAGATION_MODE=disabled`），保持原 SQL 不变。Beacon 配置器在启动时读取配置并缓存 Resource 标识，修改配置后需重启应用。空值使用默认值；非空无效值会在启动时输出一条不含配置值的警告，并各自回退到默认值。

```bash
pip install 'beacon-otel[psycopg2]==1.5.2' psycopg2-binary
export OTEL_SERVICE_NAME=orders
export OTEL_RESOURCE_ATTRIBUTES='service.version=1.0,deployment.environment.name=prod'
export BEACON_DBM_PROPAGATION_MODE=full
export BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT=false
beacon python app.py
```

- **模式。** `service` 注入可用的 `db.namespace`、`db.system.alias`、`db.system.name`、`deployment.environment.name`、`server.address`、`service.name` 和 `service.version`；可选的 `BEACON_SERVICE_MAPPING`（例如 `postgresql=orders-db,mysql=catalog-db`）同时会在记录的驱动 Span 上设置 `db.system.alias`。`full` 还会在符合条件的直接执行中附加数据库 `CLIENT` Span 的 W3C `traceparent`（包含未采样 Span 及其实际标志）；预编译 SQL 及无有效数据库 Span 的调用仅保留静态归因。显式启用的 DBM 模式在受支持的 DB-API 和 SQLAlchemy 路径上优先于 SQLCommenter。
- **插入位置。** `BEACON_DBM_ALWAYS_APPEND_SQL_COMMENT` 默认为 `false`：通常前置插入，对 `CALL`、MySQL 转义调用和 PostgreSQL 优化器提示自动改为后置追加，并跳过 PostgreSQL 转义调用、已有边界标记以及未闭合行注释等不安全追加位置。若路由器要求保留首个 SQL 关键字不变，可设为 `true`。
- **支持范围与边界。** 已在 CPython 3.12.3 与 OpenTelemetry Contrib 0.66b2 上验证的同步路径包括：PostgreSQL 16.15（`psycopg2` `psycopg2-binary` 2.9.13 直接执行；`psycopg` `psycopg` 3.3.10 与 `psycopg-pool` 3.3.4 在 `prepare=False` 下直接执行及连接池显式 prepare）、MySQL 8.4.9（`pymysql` `PyMySQL` 1.2.4、`mysqlclient` 2.3.2 直接执行；`mysql` `mysql-connector-python` 26.10.0 纯 Python 直接与预编译游标）以及 MariaDB 10.11.7（`pymysql` `PyMySQL` 1.2.4 直接执行）。SQLAlchemy 依赖底层驱动探针。异步驱动、其他数据库引擎、二进制或可组合 SQL、`callproc` 及普通批处理均不在支持矩阵内。
- **隐私与开销。** 注释会出现在数据库日志、慢查询日志、进程视图和语句摘要表中。仅允许白名单元数据进入注释；驱动接收原始绑定参数，Span SQL 属性保留原始模板，参数采集默认保持关闭，DBM 不发起额外数据库调用。
- **回滚。** 将 `BEACON_DBM_PROPAGATION_MODE=disabled`（或取消设置）并重启应用即可关闭 SQL 注释改写，也可使用原有 extras 重装 `beacon-otel==1.5.1` 后重启。

完整规则参见 [Beacon Python DBM 说明](https://github.com/beacon-observability/beacon-python/blob/v1.5.2/beacon-otel/README.md#database-monitoring-dbm-sql-comments)。

## Profile

Python 可以通过 multipart HTTP 上传 pprof 格式的 Profile，或在本地写入 gzip pprof 文件。参阅 [Python Profile 指南](../profiling/python.md)。

## Security

同一个 `beacon-otel` wheel 已包含需主动启用的 Security，支持标准 GIL 的 CPython
3.11 至 3.14。参阅 [Python Security 指南](../security/python.md)。

## 按需安装探针

按应用需要选择探针，例如 `python -m pip install --upgrade 'beacon-otel[fastapi,redis,pymysql]==1.5.2'`。
`[all]` 安装 51 个支持的 instrumentation 插件，`[all,profiling]` 额外包含 Profiling。
基础安装保持精简。extras 安装探针插件，不安装应用框架或数据库客户端。
全部安装会同时应用所有插件的依赖约束，按需选择可减少依赖冲突。
