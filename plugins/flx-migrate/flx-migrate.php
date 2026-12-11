<?php
/**
 * Plugin Name:       Flux Migrate
 * Description:       Administrator-only data transfers: old package names to FluxWP names and, between FluxWP plugins, the history of one plugin into another. Every transfer is started by hand, takes a Flux Backup backup first and can be rolled back.
 * Version:           0.3.1
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Requires Plugins:  flx-graphql
 * Author:            FluxWP
 * License:           GPL-2.0-or-later
 * Text Domain:       flx-migrate
 * Domain Path:       /languages
 *
 * @package FlxMigrate
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/languages/locale-loader.php'; // Native locale fallback; no Flux Lang dependency.
require_once __DIR__ . '/includes/flx-brand/loader.php'; // FluxWP signature (tools/brand).

define( 'FLX_MIGRATE_VERSION', '0.3.1' );
define( 'FLX_MIGRATE_FILE', __FILE__ );
define( 'FLX_MIGRATE_DIR', __DIR__ );
define( 'FLX_MIGRATE_URL', plugin_dir_url( __FILE__ ) );

require_once __DIR__ . '/includes/class-mapper.php';
require_once __DIR__ . '/includes/class-migrator.php';
require_once __DIR__ . '/includes/class-secrets.php';
require_once __DIR__ . '/includes/class-cleanup.php';
require_once __DIR__ . '/includes/class-flxm-store.php';
require_once __DIR__ . '/includes/class-flxm-job.php';
require_once __DIR__ . '/includes/jobs/class-flxm-job-legacy.php';
require_once __DIR__ . '/includes/jobs/class-flxm-job-payment.php';
require_once __DIR__ . '/includes/class-flxm-runner.php';
require_once __DIR__ . '/includes/services/class-flxm-service.php';

add_action(
	'init',
	static function () {
		load_plugin_textdomain( 'flx-migrate', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );
	},
	1
);
add_filter(
	'load_textdomain_mofile',
	static function ( $mofile, $domain ) {
		if ( 'flx-migrate' === $domain && ! is_readable( $mofile ) && ! is_readable( str_replace( '.mo', '.l10n.php', $mofile ) ) && preg_match( '/-en_[A-Z]{2}\.mo$/', $mofile ) ) {
			return FLX_MIGRATE_DIR . '/languages/flx-migrate-en_US.mo';
		}
		return $mofile;
	},
	10,
	2
);

/** Eşleme dosyası (map.json; filtreyle değiştirilebilir). */
function flx_migrate_map(): array {
	$file = (string) apply_filters( 'flx_migrate_map_file', __DIR__ . '/map.json' );
	$map  = json_decode( (string) file_get_contents( $file ), true ); // phpcs:ignore
	return is_array( $map ) ? $map : array();
}

function flx_migrate_migrator( bool $dry ): Flx_Migrate_Migrator {
	$map = flx_migrate_map();
	return new Flx_Migrate_Migrator( new Flx_Migrate_Mapper( $map ), $map, $dry );
}

function flx_migrate_cleanup(): Flx_Migrate_Cleanup {
	$map = flx_migrate_map();
	return new Flx_Migrate_Cleanup( new Flx_Migrate_Mapper( $map ), $map );
}

/*
 * Transfers. A job is a FLXM_Job registered with the `flx_migrate_jobs` filter; it never runs by itself.
 * The old-name transfer and the Flux Payment transfers; a job whose source or target plugin is missing hides itself.
 */
add_filter(
	'flx_migrate_jobs',
	static function ( $jobs ) {
		$jobs   = is_array( $jobs ) ? $jobs : array();
		$jobs[] = new FLXM_Job_Legacy();
		$jobs[] = new FLXM_Job_Chat_Receipts();
		$jobs[] = new FLXM_Job_WC_Orders();
		$jobs[] = new FLXM_Job_Staff_Payments();
		$jobs[] = new FLXM_Job_Partner_Payments();
		return $jobs;
	},
	5
);

/*
 * GraphQL (Flux GraphQL): schema only inside a GraphQL request; the persisted operations the Transfers screen
 * sends. Without Flux GraphQL the schema is left out and the page says it cannot open.
 */
add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_all_caps' ) ) {
			return;
		}
		require_once __DIR__ . '/includes/graphql/schema.php';
	}
);
add_filter(
	'flx_gql_persisted_manifests',
	static function ( $m ) {
		$m                = is_array( $m ) ? $m : array();
		$m['flx-migrate'] = __DIR__ . '/graphql/persisted-queries.json';
		return $m;
	}
);

if ( is_admin() ) {
	require_once __DIR__ . '/includes/admin.php';
	FLXM_Admin::init();
}

/* ------------------------------------------------------------------ */
/* WP-CLI: wp flx-migrate scan | run                                    */
/* ------------------------------------------------------------------ */

if ( defined( 'WP_CLI' ) && WP_CLI ) {
	$flx_migrate_cli = static function ( bool $dry ) {
		if ( ! $dry ) {
			WP_CLI::warning( 'No backup is taken from the command line. Take one first (Flux Backup) or use Tools > Flux Migrate, which does it for you.' );
		}
		$mig = flx_migrate_migrator( $dry );
		foreach ( $mig->missing_plugins() as $old => $new ) {
			WP_CLI::warning( "$old → $new" );
		}
		foreach ( Flx_Migrate_Migrator::steps() as $step => $label ) {
			$total  = 0;
			$cursor = 0;
			do {
				$mig = flx_migrate_migrator( $dry );
				$r   = $mig->run( $step, $cursor );
				$total += $r['changed'];
				foreach ( $r['notes'] as $n ) {
					WP_CLI::warning( $n );
				}
				$cursor = $r['cursor'];
			} while ( ! $r['done'] );
			WP_CLI::log( sprintf( '%-28s %d', $label, $total ) );
		}
		WP_CLI::success( $dry ? 'scan' : 'run' );
	};
	WP_CLI::add_command( 'flx-migrate scan', static function () use ( $flx_migrate_cli ) { $flx_migrate_cli( true ); } );
	WP_CLI::add_command( 'flx-migrate run', static function () use ( $flx_migrate_cli ) { $flx_migrate_cli( false ); } );
}
