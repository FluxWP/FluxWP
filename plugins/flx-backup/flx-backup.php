<?php
/**
 * Plugin Name:       Flux Backup
 * Description:       Her eklenti/tema güncellemesinden önce otomatik yedek alır, zamanlanmış tam yedekler, kota ve saklama süresi yönetimi, grafikli depolama paneli ve seçerek geri yükleme. Hostinger paylaşımlı barındırma ile uyumludur.
 * Version:           1.8.11
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Requires Plugins:  flx-graphql
 * Author:            FluxWP
 * License:           GPL-2.0-or-later
 * Text Domain:       flx-backup
 * Domain Path:       /languages
 * Update URI:        https://updater.fluxwp.com/flx-backup
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/languages/locale-loader.php'; // Native locale fallback; no Flux Lang dependency.
require_once __DIR__ . '/includes/flx-brand/loader.php'; // FluxWP signature (tools/brand).
require_once __DIR__ . '/includes/flx-background.php'; // Portable worker support (tools/background).

if ( defined( 'FLXY_VERSION' ) ) {
	return;
}

define( 'FLXY_VERSION', '1.8.11' );
define( 'FLXY_FILE', __FILE__ );
define( 'FLXY_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXY_URL', plugin_dir_url( __FILE__ ) );
define( 'FLXY_SITE_MAX_ROW', 8 * 1024 * 1024 );

require_once FLXY_DIR . 'includes/class-flxy-settings.php';
require_once FLXY_DIR . 'includes/class-flxy-storage.php';
require_once FLXY_DIR . 'includes/class-flxy-db.php';
require_once FLXY_DIR . 'includes/class-flxy-zipwriter.php';
require_once FLXY_DIR . 'includes/class-flxy-backup.php';
require_once FLXY_DIR . 'includes/class-flxy-breakdown.php';
require_once FLXY_DIR . 'includes/class-flxy-upload.php';
require_once FLXY_DIR . 'includes/class-flxy-restore.php';
require_once FLXY_DIR . 'includes/class-flxy-runner.php';
require_once FLXY_DIR . 'includes/class-flxy-indicator.php';
require_once FLXY_DIR . 'includes/class-flxy-pre-update.php';
require_once FLXY_DIR . 'includes/class-flxy-cron.php';
require_once FLXY_DIR . 'includes/class-flxy-checks.php';
require_once FLXY_DIR . 'includes/services/class-flxy-service.php';
require_once FLXY_DIR . 'includes/api.php';
require_once FLXY_DIR . 'includes/app.php';

if ( defined( 'WP_CLI' ) && WP_CLI ) {
	require_once FLXY_DIR . 'includes/class-flxy-site-export.php';
	WP_CLI::add_command(
		'flx backup export-site',
		static function ( array $args ): void {
			$result = FLXY_Site_Export::create( $args[0] );
			if ( is_wp_error( $result ) ) {
				WP_CLI::error( $result->get_error_message() );
			}
			WP_CLI::success( 'Site package written to ' . $args[0] );
		},
		array(
			'shortdesc' => 'Export one Multisite site selected with --url.',
			'synopsis'  => '<destination>',
		)
	);
	WP_CLI::add_command(
		'flx backup inspect-site',
		static function ( array $args ): void {
			$result = FLXY_Site_Export::inspect( $args[0] );
			if ( is_wp_error( $result ) ) {
				WP_CLI::error( $result->get_error_message() );
			}
			WP_CLI::line( wp_json_encode( $result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES ) );
		},
		array(
			'shortdesc' => 'Compare a site package with a Multisite target selected with --url.',
			'synopsis'  => '<package>',
		)
	);
}

/*
 * GraphQL (Flux GraphQL): schema only inside a GraphQL request; the persisted operations the Backups
 * screen sends. Without Flux GraphQL the schema is left out and the pages say they cannot open.
 */
add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_all_caps' ) ) {
			return;
		}
		require_once FLXY_DIR . 'includes/graphql/schema.php';
	}
);
add_filter(
	'flx_gql_persisted_manifests',
	static function ( $m ) {
		$m              = is_array( $m ) ? $m : array();
		$m['flx-backup'] = FLXY_DIR . 'graphql/persisted-queries.json';
		return $m;
	}
);

add_action(
	'init',
	static function () {
		load_plugin_textdomain( 'flx-backup', false, dirname( plugin_basename( FLXY_FILE ) ) . '/languages' );
	},
	1
);
add_filter(
	'load_textdomain_mofile',
	static function ( $mofile, $domain ) {
		if ( 'flx-backup' === $domain && ! is_readable( $mofile ) && ! is_readable( str_replace( '.mo', '.l10n.php', $mofile ) ) && preg_match( '/-en_[A-Z]{2}\.mo$/', $mofile ) ) {
			return FLXY_DIR . 'languages/flx-backup-en_US.mo';
		}
		return $mofile;
	},
	10,
	2
);

register_activation_hook( FLXY_FILE, array( 'FLXY_Cron', 'activate' ) );
register_deactivation_hook( FLXY_FILE, array( 'FLXY_Cron', 'deactivate' ) );

FLXY_Runner::init();
FLXY_Indicator::init();
FLXY_Upload::init();
FLXY_Pre_Update::init();
FLXY_Cron::init();
FLXY_Checks::init();

if ( is_admin() ) {
	require_once FLXY_DIR . 'includes/class-flxy-admin.php';
	FLXY_Admin::instance();
	if ( is_multisite() ) {
		require_once FLXY_DIR . 'includes/class-flxy-site-export.php';
		require_once FLXY_DIR . 'includes/class-flxy-site-import.php';
		require_once FLXY_DIR . 'includes/class-flxy-site-transfer-admin.php';
		FLXY_Site_Transfer_Admin::init();
	}
}
