<?php
/**
 * Plugin Name:       Flux Donate
 * Description:       Donations on WooCommerce: donation types and sapling packages sold as hidden products, cart and checkout (any WooCommerce payment method, e.g. Flux POS; bank transfer with receipt upload), monthly donations, online and printed certificates, donors, campaigns and a donation dashboard. Includes Flux WooCommerce Bağış.
 * Version:           3.4.0
 * Requires at least: 6.4
 * Requires PHP:      8.1
 * Requires Plugins:  woocommerce, flx-crm, flx-graphql, flx-payment
 * WC requires at least: 8.0
 * WC tested up to:   11.2
 * Author:            Flux Donate contributors
 * License:           GPL v2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       flx-donate
 * Domain Path:       /languages
 *
 * Flux Donate is free software: you can redistribute it and/or modify it under the terms of the
 * GNU General Public License as published by the Free Software Foundation, either version 2 of
 * the License, or (at your option) any later version. It is distributed WITHOUT ANY WARRANTY;
 * see the GNU General Public License for more details.
 *
 * @package FLX_Bagis
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/languages/locale-loader.php'; // Native locale fallback; no Flux Lang dependency.
require_once __DIR__ . '/includes/flx-brand/loader.php'; // FluxWP signature (tools/brand).

define( 'FLXB_VERSION', '3.4.0' );
define( 'FLXB_FILE', __FILE__ );
define( 'FLXB_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXB_URL', plugin_dir_url( __FILE__ ) );

require_once __DIR__ . '/includes/flx-autoload.php'; // Classes and lazy files load when they are first used (tools/lazy).
require_once FLXB_DIR . 'includes/helpers.php';
add_filter( 'flx_people_columns', array( 'FLXB_People', 'columns' ) );
add_filter( 'flx_people_keys', array( 'FLXB_People', 'keys' ) );
add_action( 'after_setup_theme', array( 'FLXB_People', 'upgrade' ), 2 ); // after flx-brand core (0) and Flux CRM's move (1)
add_filter( 'flx_person_in_use', array( 'FLXB_People', 'in_use' ), 10, 2 );
add_action( 'flx_person_merged', array( 'FLXB_People', 'merged' ), 10, 2 );
add_action( 'flxb_type_fields', array( 'FLXB_Price_Flex', 'card' ), 15 );
add_filter( 'flxb_type_meta_clean', array( 'FLXB_Price_Flex', 'clean_meta' ), 10, 2 );
add_action( 'woocommerce_checkout_create_order', array( 'FLXB_Lang', 'stamp_order' ), 5 );
add_action( 'woocommerce_store_api_checkout_update_order_from_request', array( 'FLXB_Lang', 'stamp_order' ), 5 );
add_filter( 'flxb_wc_ledger_row', array( 'FLXB_Lang', 'ledger_row' ), 5, 2 );
add_filter( 'flx_role_caps_supported', array( 'FLXB_Refs', 'supported' ) );
add_action( 'flxb_donation_recorded', array( 'FLXB_Refs', 'on_recorded' ), 30 );
add_action( 'flxb_donation_updated', array( 'FLXB_Refs', 'on_updated' ), 30, 2 );
add_filter( 'flx_role_caps_supported', array( 'FLXB_Track', 'supported' ) );
add_action( 'flxb_sync_payments', array( 'FLXB_Track', 'auto_close_cron' ) );
add_action( 'flxb_donation_recorded', array( 'FLXB_Track', 'ping' ) );
add_action( 'flxb_donation_updated', array( 'FLXB_Track', 'ping' ) );
add_filter(
	'flx_realtime_topics',
	static function ( $topics ) {
		return array_merge( (array) $topics, FLXB_Track::RT_TOPICS );
	}
);
add_filter( 'flx_preset_importers', array( 'FLXB_Preset', 'importers' ) );
add_filter( 'flx_preset_export_options', array( 'FLXB_Preset', 'export_options' ) );
add_filter( 'flx_preset_export_content', array( 'FLXB_Preset', 'export_content' ), 10, 2 );
foreach ( array( 'flxb_type_saved', 'flxb_type_deleted', 'flxb_donation_recorded', 'flxb_donation_updated', 'flxb_donation_trashed', 'flxb_donation_restored', 'flxb_donation_deleted' ) as $hook ) {
	add_action( $hook, array( 'FLXB_Type_Public_Service', 'purge' ) );
}
add_action( 'woocommerce_add_to_cart', array( 'FLXB_Cart_Service', 'remember' ), 1, 6 );
add_filter( 'flx_gql_cart_item_kind', array( 'FLXB_Cart_Service', 'kind' ), 10, 3 );
require_once FLXB_DIR . 'includes/boot.php'; // What every request needs.
add_filter( 'flx_event_vars', array( 'FLXB_Event_Vars', 'vars' ), 20, 3 );
/* E-mails: templates registered with Flux Mail (flxi_email_types), plain wp_mail without it. */
add_filter( 'flxi_email_types', array( 'FLXB_Mail', 'register' ) );
/* 2.0: WooCommerce layer (cart, checkout, gateways, ledger, certificates). Boots on plugins_loaded:15. */
require_once FLXB_DIR . 'includes/wc/class-flxb-wc.php';
FLXB_WC::init();
/* Monthly donations: renewal cron charges the card Flux POS stored at the first payment. */
add_action( 'flxb_renewals', array( 'FLXB_Renewals', 'run' ) );
add_action( 'init', array( 'FLXB_Renewals', 'schedule' ) );
add_action( 'rest_api_init', array( 'FLXB_Renewals', 'routes' ) );
add_action( 'admin_notices', array( 'FLXB_Renewals', 'admin_notice' ) );
add_action( 'admin_post_flxb_renewals_notice', array( 'FLXB_Renewals', 'dismiss' ) );
add_action( 'admin_post_flxb_sub_cancel', array( 'FLXB_Renewals', 'admin_cancel' ) );
add_filter( 'rest_pre_serve_request', array( 'FLXB_Renewals', 'serve_html' ), 100, 3 ); // after core's CORS headers
/* System check (Donations › Settings › System check); the shared screen is in flx-system-checks.php. */
require_once FLXB_DIR . 'includes/flx-system-checks.php';
add_action( 'plugins_loaded', array( 'FLXB_System_Checks', 'init' ), 20 );
/* Safe fixes for Flux SEO's system_fix tool (filter flx_system_fixes). */
add_filter( 'flx_system_fixes', array( 'FLXB_System_Fixes', 'register' ) );

register_activation_hook( __FILE__, array( 'FLXB_Install', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'FLXB_Install', 'deactivate' ) );

/*
 * GraphQL (Flux GraphQL 0.3.0 cart bridge). Without the kit the schema is left out; REST keeps working.
 */
add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_query' ) || ! function_exists( 'flx_gql_connection' ) ) {
			return;
		}
		require_once FLXB_DIR . 'includes/graphql/schema.php';
		require_once FLXB_DIR . 'includes/graphql/admin.php';
		require_once FLXB_DIR . 'includes/graphql/admin-detail.php';
		require_once FLXB_DIR . 'includes/graphql/admin-people.php';
		require_once FLXB_DIR . 'includes/graphql/admin-types.php';
		require_once FLXB_DIR . 'includes/graphql/admin-add.php';
		require_once FLXB_DIR . 'includes/graphql/admin-partners.php';
		require_once FLXB_DIR . 'includes/graphql/admin-track.php';
		require_once FLXB_DIR . 'includes/graphql/admin-import.php';
		require_once FLXB_DIR . 'includes/graphql/admin-reports.php';
		require_once FLXB_DIR . 'includes/graphql/admin-settings.php';
	}
);
add_filter(
	'flx_gql_persisted_manifests',
	static function ( $m ) {
		$m               = is_array( $m ) ? $m : array();
		$m['flx-donate'] = FLXB_DIR . 'graphql/persisted-queries.json';
		return $m;
	}
);

/* Flux Payment (payment ledger, accounts, receipts) is required; without it only a notice shows, nothing breaks. */
add_action(
	'admin_notices',
	function () {
		if ( defined( 'FLXPAY_VERSION' ) || ! current_user_can( 'activate_plugins' ) ) {
			return;
		}
		$file = 'flx-payment/flx-payment.php';
		if ( file_exists( WP_PLUGIN_DIR . '/' . $file ) ) {
			$url   = wp_nonce_url( self_admin_url( 'plugins.php?action=activate&plugin=' . rawurlencode( $file ) ), 'activate-plugin_' . $file );
			$label = __( 'Activate Flux Payment', 'flx-donate' );
		} else {
			$url   = self_admin_url( 'plugin-install.php?tab=search&s=flx-payment' );
			$label = __( 'Install Flux Payment', 'flx-donate' );
		}
		printf(
			'<div class="notice notice-warning"><p>%1$s <a href="%2$s">%3$s</a></p></div>',
			esc_html__( 'Flux Donate needs Flux Payment for its payment ledger, accounts and receipts.', 'flx-donate' ),
			esc_url( $url ),
			esc_html( $label )
		);
	}
);

/* 3.4.0: donations on Flux Payment's receipt ("makbuz"). */
add_filter( 'flxpay_slip_subject', array( 'FLXB_Slip', 'subject' ), 10, 3 );
add_filter( 'flxpay_slip_can', array( 'FLXB_Slip', 'can' ), 10, 2 );
add_filter( 'flxb_detail_boxes', array( 'FLXB_Slip', 'boxes' ), 5, 2 );
add_action( 'flxb_donation_deleted', array( 'FLXB_Slip', 'forget' ) );

add_action( 'plugins_loaded', array( 'FLXB_Install', 'maybe_upgrade' ), 5 );
add_action( 'plugins_loaded', array( 'FLXB_Install', 'purge_on_update' ), 6 );
add_action( 'init', 'flxb_load_textdomain', 0 );

function flxb_load_textdomain() {
	load_plugin_textdomain( 'flx-donate', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );
}
add_filter(
	'load_textdomain_mofile',
	static function ( $mofile, $domain ) {
		if ( 'flx-donate' === $domain && ! is_readable( $mofile ) && ! is_readable( str_replace( '.mo', '.l10n.php', $mofile ) ) && preg_match( '/-en_[A-Z]{2}\.mo$/', $mofile ) ) {
			return FLXB_DIR . 'languages/flx-donate-en_US.mo';
		}
		return $mofile;
	},
	10,
	2
);

/*
 * Payment providers. Flux Donate owns Flux Forms's payment layer when both are active: Flux Forms asks
 * `flxf_payments_delegate` (on plugins_loaded, priority 1) and then skips its built-in layer.
 * The layer is loaded only when Flux Forms is present and has not loaded its own (older Flux Forms).
 */
function flxb_payments_boot() {
	if ( defined( 'FLXB_PAYMENTS_OWNER' ) || ! defined( 'EMSFB_PLUGIN_DIRECTORY' ) || function_exists( 'flxf_payment_providers' ) || ! apply_filters( 'flxb_own_payments', true ) ) {
		return;
	}
	define( 'FLXB_PAYMENTS_OWNER', true );
	require_once FLXB_DIR . 'providers/payments.php';
}
add_action( 'plugins_loaded', 'flxb_payments_boot', 0 );
add_filter(
	'flxf_payments_delegate',
	function () {
		return defined( 'FLXB_PAYMENTS_OWNER' );
	}
);

/** Is Flux Donate taking payments (provider layer loaded)? */
function flxb_owns_payments() {
	return defined( 'FLXB_PAYMENTS_OWNER' );
}

add_filter( 'flxf_submit_response', array( 'FLXB_FLXForm_Bridge', 'on_submit' ), 20, 2 );
add_action( 'flxb_sync_payments', array( 'FLXB_FLXForm_Bridge', 'sync' ) );
add_action( 'shutdown', array( 'FLXB_FLXForm_Bridge', 'fill_certificates' ), 20 );
add_filter( 'flxf_payment_server_amount', array( 'FLXB_FLXForm_Bridge', 'server_amount' ), 10, 4 );
add_shortcode( 'flx_bagis_kampanya', array( 'FLXB_Shortcode', 'render' ) );
add_action( 'wp_enqueue_scripts', array( 'FLXB_Shortcode', 'register' ) );
add_action( 'flxb_type_saved', array( 'FLXB_Form_Sync', 'sync_type' ), 10, 1 );
add_filter( 'flxf_sapling_unit_price', array( 'FLXB_Form_Sync', 'sapling_unit_price' ), 10, 2 );
add_filter( 'flxf_automation_unit_price', array( 'FLXB_Form_Sync', 'automation_unit_price' ), 10, 2 );
add_filter( 'do_shortcode_tag', array( 'FLXB_Preselect', 'on_form' ), 10, 3 );
add_action( 'rest_api_init', array( 'FLXB_Rest', 'routes' ) );
add_filter( 'flxapp_modules', array( 'FLXB_App', 'modules' ) );
add_action( 'flxapp_otp_customer_created', array( 'FLXB_App', 'customer_created' ), 10, 2 );
add_action( 'flxapp_otp_login', array( 'FLXB_App', 'otp_login' ), 10, 2 );
add_action( 'rest_api_init', array( 'FLXB_App', 'routes' ) );
add_shortcode( 'flx_bagislarim', array( 'FLXB_Lookup', 'shortcode' ) );
add_shortcode( 'flx_my_donations', array( 'FLXB_Lookup', 'shortcode' ) );
add_action( 'rest_api_init', array( 'FLXB_Lookup', 'routes' ) );
add_filter( 'flxb_email_types', array( 'FLXB_Lookup', 'email_type' ) );
add_filter( 'flxb_settings_tabs', array( 'FLXB_Lookup', 'tab' ) );
add_action( 'flxb_settings_tab_lookup', array( 'FLXB_Lookup', 'render_tab' ) );
add_action( 'admin_post_flxb_lookup_save', array( 'FLXB_Lookup', 'save' ) );
add_filter( 'flx_system_checks', array( 'FLXB_Lookup', 'checks' ) );
add_filter( 'rest_post_dispatch', array( 'FLXB_Lookup', 'no_cache' ), 10, 3 );
add_filter( 'flxapp_modules', array( 'FLXB_App_Review', 'module' ) );
add_action( 'rest_api_init', array( 'FLXB_App_Review', 'routes' ) );
add_action( 'rest_api_init', array( 'FLXB_App_Admin', 'routes' ) );
add_filter( 'rest_post_dispatch', array( 'FLXB_App_Admin', 'nocache' ), 10, 3 );

if ( is_admin() ) {
	add_action( 'admin_menu', array( 'FLXB_Admin', 'menu' ) );
	add_action( 'wp_ajax_flxb_boxes', array( 'FLXB_Boxes', 'ajax_save' ) );
	add_action( 'admin_menu', array( 'FLXB_Admin', 'register_screens' ), 20 );
	add_action( 'admin_menu', array( 'FLXB_Admin', 'users_menu' ), 30 );
	add_action( 'admin_head', array( 'FLXB_Admin', 'menu_icon_css' ) );
	add_action( 'admin_enqueue_scripts', array( 'FLXB_Admin', 'assets' ) );
	add_action( 'admin_post_flxb_csv', array( 'FLXB_Page_Donations', 'csv' ) );
	add_action( 'admin_post_flxb_receipt', array( 'FLXB_Page_Donations', 'receipt' ) );
	add_action( 'admin_post_flxb_donor_save', array( 'FLXB_Page_Donors', 'save' ) );
	add_action( 'admin_post_flxb_pay_approve', array( 'FLXB_Approval', 'approve' ) );
	add_action( 'admin_post_flxb_pay_reject', array( 'FLXB_Approval', 'reject' ) );
	add_action( 'admin_post_flxb_track_file_upload', array( 'FLXB_Page_Track', 'file_upload' ) );
	/* Links from before 2.11 (page=flxb-kurban). */
	add_action(
		'admin_init',
		function () {
			if ( 'flxb-kurban' === FLXB_Admin::q( 'page' ) ) {
				wp_safe_redirect( FLXB_Admin_Url::page( FLXB_Page_Track::SLUG, array_filter( array( 'item' => absint( FLXB_Admin::q( 'item' ) ) ) ) ) );
				exit;
			}
		}
	);
	add_action( 'admin_post_flxb_partner_settle_csv', array( 'FLXB_Page_Partners', 'settle_csv' ) );
	add_action( 'admin_post_flxb_report_csv', array( 'FLXB_Page_Reports', 'csv' ) );
	add_action( 'admin_post_flxb_import_upload', array( 'FLXB_Page_Import', 'upload' ) );
	add_action( 'admin_post_flxb_tab_save', array( 'FLXB_Detail_Tabs', 'handle_save' ) );
	add_action( 'admin_post_flxb_bulk', array( 'FLXB_Page_Donations', 'bulk' ) );
	add_action( 'admin_post_flxb_status', array( 'FLXB_Page_Donations', 'status_post' ) );
	add_action( 'admin_post_flxb_cert_remake', array( 'FLXB_Page_Donations', 'cert_post' ) );
	add_action( 'admin_post_flxb_cert_send', array( 'FLXB_Page_Donations', 'cert_post' ) );
	add_action( 'admin_post_flxb_items_save', array( 'FLXB_Page_Donations', 'items_save' ) );
	add_action( 'admin_post_flxb_ref_save', array( 'FLXB_Page_Donations', 'ref_save' ) );
	add_action( 'admin_page_access_denied', array( 'FLXB_Admin', 'own_home' ) );
}
