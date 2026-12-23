<?php
/**
 * Plugin Name:       Flux Backup
 * Description:       Her eklenti/tema güncellemesinden önce otomatik yedek alır, zamanlanmış tam yedekler, kota ve saklama süresi yönetimi, grafikli depolama paneli ve seçerek geri yükleme. Hostinger paylaşımlı barındırma ile uyumludur.
 * Version:           3.0.0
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

define( 'FLXY_VERSION', '3.0.0' );
define( 'FLXY_FILE', __FILE__ );
define( 'FLXY_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXY_URL', plugin_dir_url( __FILE__ ) );
define( 'FLXY_SITE_MAX_ROW', 8 * 1024 * 1024 );

require_once __DIR__ . '/includes/flx-autoload.php'; // Classes and lazy files load when they are first used (tools/lazy).
require_once FLXY_DIR . 'includes/class-flxy-runner.php';
require_once FLXY_DIR . 'includes/api.php';
require_once FLXY_DIR . 'includes/app.php';

if ( defined( 'WP_CLI' ) && WP_CLI ) {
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

add_action( 'wp_ajax_flxy_step', array( 'FLXY_Runner', 'ajax_step' ) );
add_action( 'wp_ajax_nopriv_flxy_step', array( 'FLXY_Runner', 'ajax_step' ) );
add_action( 'wp_ajax_flxy_status', array( 'FLXY_Runner', 'ajax_step' ) );
add_action( 'wp_ajax_nopriv_flxy_status', array( 'FLXY_Runner', 'ajax_step' ) );
add_action( 'wp_ajax_flxy_seen', array( 'FLXY_Runner', 'ajax_seen' ) );
add_action( 'wp_ajax_flxy_tick', array( 'FLXY_Runner', 'ajax_tick' ) );
add_action( 'wp_ajax_nopriv_flxy_tick', array( 'FLXY_Runner', 'ajax_tick' ) );
add_action( 'flxy_job_tick', array( 'FLXY_Runner', 'cron_tick' ) );
add_action( 'admin_bar_menu', array( 'FLXY_Indicator', 'node' ), 999 );
add_action( 'admin_enqueue_scripts', array( 'FLXY_Indicator', 'assets' ) );
add_action( 'wp_enqueue_scripts', array( 'FLXY_Indicator', 'assets' ) );
add_action( 'wp_ajax_flxy_upload_start', array( 'FLXY_Upload', 'ajax_start' ) );
add_action( 'wp_ajax_flxy_upload_chunk', array( 'FLXY_Upload', 'ajax_chunk' ) );
add_action( 'wp_ajax_flxy_upload_finish', array( 'FLXY_Upload', 'ajax_finish' ) );
add_action( 'wp_ajax_flxy_upload_abort', array( 'FLXY_Upload', 'ajax_abort' ) );
add_filter( 'upgrader_package_options', array( 'FLXY_Pre_Update', 'package_options' ), 999 ); // Geç: WP-CLI --force clear_destination'ı kendi filtresiyle açar.
add_filter( 'upgrader_pre_install', array( 'FLXY_Pre_Update', 'pre_install' ), 5, 2 );
add_filter( 'upgrader_source_selection', array( 'FLXY_Pre_Update', 'source_selection' ), 5, 4 );
add_action( 'upgrader_process_complete', array( 'FLXY_Pre_Update', 'complete' ), 20, 2 );
add_action( 'flxy_daily', array( 'FLXY_Cron', 'daily' ) );
add_action( 'flxy_scheduled_backup', array( 'FLXY_Cron', 'scheduled_backup' ) );
add_action( 'init', array( 'FLXY_Cron', 'ensure_events' ) );
add_action( 'update_option_' . 'flxy_settings', array( 'FLXY_Cron', 'reschedule' ) );
add_action( 'add_option_' . 'flxy_settings', array( 'FLXY_Cron', 'reschedule' ) );
add_filter( 'flx_system_checks', array( 'FLXY_Checks', 'checks' ) );

if ( is_admin() ) {
	FLXY_Admin::instance();
	if ( is_multisite() ) {
		add_action( 'network_admin_menu', array( 'FLXY_Site_Transfer_Admin', 'menu' ) );
		add_action( 'admin_post_' . 'flxy_site_import', array( 'FLXY_Site_Transfer_Admin', 'submit' ) );
		add_action( 'admin_post_' . 'flxy_site_recovery', array( 'FLXY_Site_Transfer_Admin', 'download' ) );
		add_action( 'admin_post_' . 'flxy_site_export', array( 'FLXY_Site_Transfer_Admin', 'export' ) );
	}
}
