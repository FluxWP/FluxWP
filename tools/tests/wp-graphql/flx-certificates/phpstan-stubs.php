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

/** @return array<string, mixed> */
function flxs_settings(): array {}

/** @return void */
function flxs_install_roles(): void {}

/** @return string */
function flxs_queue_runner_name(): string {}

/** @return void */
function flxs_log( mixed $action, mixed $object_type = '', mixed $object_id = 0, mixed $message = '', mixed $context = array(), mixed $user_id = null ): void {}

/**
 * @param array<string, mixed> $args
 * @return array<string, mixed>
 */
function flxs_stats( $args ): array {}

/** @return bool */
function flxs_dashboard_own_only(): bool {}

/** @return list<array<string, mixed>> */
function flxs_events_for_js( mixed $status = '' ): array {}

/** @return array<string, mixed>|null */
function flxs_get_provider( mixed $id ): ?array {}

/** @return array<string, int> */
function flxs_queue_counts( mixed $batch_id = 0, mixed $scope = false ): array {}

/** @return list<array<string, mixed>> */
function flxs_recent_batches( mixed $limit = 5 ): array {}

/** @return array<string, mixed> */
function flxs_run_queue( mixed $budget = null ): array {}

/** @return array<string, mixed>|null */
function flxs_get_message( mixed $id ): ?array {}

/** @return bool */
function flxs_retry_message( mixed $id ): bool {}

/** @return bool */
function flxs_cancel_message( mixed $id ): bool {}

/** @return int */
function flxs_create_batch( mixed $name, mixed $channel, mixed $source, mixed $meta = array() ): int {}

/**
 * @param array<string, mixed> $overrides
 * @return array<string, mixed>|WP_Error
 */
function flxs_build_certificate_message( mixed $cert, mixed $channel, $overrides = array() ): array|WP_Error {}

/**
 * @param array<string, mixed> $vars
 * @return string
 */
function flxs_fill( mixed $text, array $vars ): string {}

/** @return array<int, array<string, mixed>> */
function flxs_event_totals(): array {}

/**
 * @param array<string, mixed> $e
 * @return string
 */
function flxs_event_location_link( $e, mixed $src = 'qr' ): string {}

/**
 * @param array<string, mixed> $e
 * @return string
 */
function flxs_event_map_target( $e ): string {}

/** @return string */
function flxs_event_map_url( mixed $v ): string {}

/** @return string */
function flxs_event_location_qr_svg( mixed $link ): string {}

/**
 * @param array<string, mixed> $data
 * @return int|WP_Error
 */
function flxs_save_event( $data, mixed $id = 0 ): int|WP_Error {}

/** @return bool */
function flxs_set_event_status( mixed $id, mixed $status ): bool {}

/** @return bool */
function flxs_delete_event( mixed $id ): bool {}

/** @return int */
function flxs_event_ensure_post( mixed $id, mixed $publish = false ): int {}

/** @return string */
function flxs_tr_date( mixed $ymd, mixed $fmt = null ): string {}

/** @return mixed */
function flxs_site_opt( mixed $key ): mixed {}

/**
 * @param array<string, mixed> $data
 * @return void
 */
function flxs_site_save( $data ): void {}

/** @return array<string, array{label: string, url: string, subset: bool}> */
function flxs_fonts(): array {}

/** @return int */
function flxs_save_template( mixed $id, mixed $name, mixed $config, mixed $status = 'active', mixed $sort = null ): int {}

/** @return true|WP_Error */
function flxs_delete_template( mixed $id ): bool|WP_Error {}

/** @return string */
function flxs_bundled_path( mixed $file, mixed $sub = '' ): string {}

/**
 * @param array<string, mixed> $bg
 * @return string
 */
function flxs_background_url( $bg ): string {}

/** @return array{dir: string, url: string} */
function flxs_upload_dir(): array {}

/** @return bool */
function flxs_ecards_available(): bool {}

/** @return array<int, string> */
function flxs_fonzip_ecards(): array {}

/** @return array<int, array<string, mixed>> */
function flxs_fonzip_imported(): array {}

/** @return array{0: int, 1: int} */
function flxs_ecards_sync( mixed $add_missing = true, mixed $fix_old = true ): array {}
