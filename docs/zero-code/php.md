---
sidebar_position: 5
title: PHP
description: Install Beacon PHP with one setup script and automatically load the Agent.
---

# PHP zero-code instrumentation

[Beacon PHP 1.3.3](https://github.com/beacon-observability/beacon-php/releases/tag/v1.3.3) supports PHP 8.2–8.4 on Linux glibc x86_64. Standalone installation requires `tar` or PHP Phar. It installs an isolated runtime without Composer or changes to application dependencies.

## Download and verify

Download the compiled installer for this exact version. Stop if verification fails. The release also provides `SHA256SUMS` for the runtime archive, library ZIP, installer and license.

```bash
curl --fail --location --output beacon-setup.php \
  https://github.com/beacon-observability/beacon-php/releases/download/v1.3.3/beacon-setup.php &&
echo '3ad570f9b459c288c06b623262bb0e0bbc9fae61c8578eab2625e5ef92b58895  beacon-setup.php' | sha256sum -c -
```

## Install

The installer pins [Beacon native extension 1.1.0](https://github.com/beacon-observability/beacon-php-instrumentation/releases/tag/v1.1.0) (engine version `1.5.0` reported by `phpversion("opentelemetry")`). If you manage the extension separately, upgrade it to Beacon 1.1.0 first. Allow writes to PHP extension and INI directories and `/opt/beacon/php`. Add `--dry-run` to preview changes.

```bash
php beacon-setup.php --php-bin=all \
  --service-name=my-php-service \
  --otlp-endpoint=http://127.0.0.1:4318
```

## Upgrade to 1.3.3

If you use experimental Security, [migrate the receiver](../security/php.md#migration) first. Historical 2.x and 3.x builds sort above 1.3.3. Use the verified **1.3.3 installer** above explicitly for a standalone upgrade.

```bash
php beacon-setup.php upgrade --php-bin=all
```

For [Composer project mode](https://github.com/beacon-observability/beacon-php/blob/v1.3.3/docs/standalone.md#advanced-composer-project-integration), run the following alternative as the application owner with Composer and PHP ZIP. It updates project files using the release ZIP as a Composer artifact and pins `beacon-observability/beacon-php` to exactly `1.3.3`.

```bash
php beacon-setup.php --mode=project --project=/srv/application --components=auto
```

## Run and manage

Restart PHP-FPM or Apache after installation or upgrade. Pass environment overrides to the FPM workers through pool settings. Generate traffic using the usual application command. To uninstall, run `php beacon-setup.php uninstall --php-bin=all` and restart services. PHP has no profiling component.

```bash
php beacon-setup.php doctor --php-bin=all
php public/index.php
```

## Debugging and diagnostics

```bash
php beacon-setup.php doctor --php-bin=all > beacon-php-doctor.txt
OTEL_LOG_LEVEL=debug OTEL_PHP_LOG_DESTINATION=stderr \
  php public/index.php 2> beacon-php-debug.log
```

`doctor` checks managed startup configuration, the Beacon extension and actual standalone bootstrap for CLI targets. It does not acknowledge OTLP delivery. Verify an actual request for each FPM pool: CLI and FPM may use different INI files, environment variables and pool overrides.

For PHP-FPM, pass the debug variables to actual workers and collect standard error through FPM logging. Remove debug overrides and restart workers after troubleshooting.
