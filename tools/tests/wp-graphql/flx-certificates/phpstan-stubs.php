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
