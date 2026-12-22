<?php
/**
 * Return types of the untyped Flux Certificates helpers the page services call (log, system, settings,
 * dashboard, queue, bulk, events, templates). PHPStan reads these instead of the sources
 * (tools/phpstan/packages/flx-certificates.php); the older helpers are in tools/phpstan/stubs/flx-certificates.php.
 */

/** @return array<string, string> */
function flxs_log_actions(): array {}

/** @return bool */
function flxs_can_dashboard(): bool {}

/** @return bool */
function flxs_iletisim_active(): bool {}

/** @return list<array<string, mixed>> */
function flxs_system_checks(): array {}

/** @return bool */
function flxs_render_available(): bool {}

/** @return int|list<int> */
function flxs_certificates_missing_files( mixed $limit = 0 ): int|array {}

/** @return array{0: int, 1: int, 2: int} */
function flxs_render_missing( mixed $limit = 25 ): array {}
