<?php
/**
 * Plugin Name:       Flux Donate
 * Description:       Donations on WooCommerce: donation types and sapling packages sold as hidden products, cart and checkout (any WooCommerce payment method, e.g. Flux POS; bank transfer with receipt upload), monthly donations, online and printed certificates, donors, campaigns and a donation dashboard. Includes Flux WooCommerce Bağış.
 * Version:           2.69.0-beta.1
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

define( 'FLXB_VERSION', '2.69.0-beta.1' );
define( 'FLXB_FILE', __FILE__ );
define( 'FLXB_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXB_URL', plugin_dir_url( __FILE__ ) );

require_once FLXB_DIR . 'includes/helpers.php';
require_once FLXB_DIR . 'includes/class-flxb-install.php';
require_once FLXB_DIR . 'includes/class-flxb-donors.php';
require_once FLXB_DIR . 'includes/class-flxb-people.php';
FLXB_People::init();
require_once FLXB_DIR . 'includes/class-flxb-types.php';
require_once FLXB_DIR . 'includes/class-flxb-price-flex.php'; // 2.61.0: starting prices and extra gifts.
FLXB_Price_Flex::init();
require_once FLXB_DIR . 'includes/class-flxb-subscriptions.php';
require_once FLXB_DIR . 'includes/class-flxb-donations.php';
require_once FLXB_DIR . 'includes/class-flxb-lang.php'; // 2.34.0: language of a gift, messages in it.
FLXB_Lang::init();
require_once FLXB_DIR . 'includes/class-flxb-refs.php';
FLXB_Refs::init();
require_once FLXB_DIR . 'includes/class-flxb-flxform-bridge.php';
require_once FLXB_DIR . 'includes/class-flxb-stats.php';
require_once FLXB_DIR . 'includes/class-flxb-shortcode.php';
require_once FLXB_DIR . 'includes/class-flxb-items.php';
require_once FLXB_DIR . 'includes/class-flxb-partners.php';
require_once FLXB_DIR . 'includes/class-flxb-track.php';
require_once FLXB_DIR . 'includes/class-flxb-reports.php';
require_once FLXB_DIR . 'includes/class-flxb-detail-tabs.php';
require_once FLXB_DIR . 'includes/class-flxb-import.php';
require_once FLXB_DIR . 'includes/class-flxb-preset.php';
FLXB_Track::init();
FLXB_Preset::init();
require_once FLXB_DIR . 'includes/class-flxb-form-sync.php';
require_once FLXB_DIR . 'includes/class-flxb-preselect.php';
require_once FLXB_DIR . 'includes/services/class-flxb-type-public-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-cart-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-lookup-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-my-donations-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-donations-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-detail-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-people-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-types-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-add-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-partners-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-track-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-import-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-reports-service.php';
require_once FLXB_DIR . 'includes/services/class-flxb-admin-settings-service.php';
FLXB_Type_Public_Service::init();
FLXB_Cart_Service::init();
require_once FLXB_DIR . 'includes/class-flxb-rest.php';
require_once FLXB_DIR . 'includes/class-flxb-app.php';
require_once FLXB_DIR . 'includes/class-flxb-lookup.php';
require_once FLXB_DIR . 'includes/class-flxb-app-review.php';
require_once FLXB_DIR . 'includes/class-flxb-app-admin.php';
require_once FLXB_DIR . 'includes/app-manifest.php';
require_once FLXB_DIR . 'includes/api.php';
require_once FLXB_DIR . 'includes/mcp.php'; // 2.27.0: read-only donation summary for Flux AI & MCP.
require_once FLXB_DIR . 'includes/class-flxb-event-vars.php'; // 2.28.0: donation values for Flux CRM event messages.
FLXB_Event_Vars::init();
/* E-mails: templates registered with Flux Mail (flxi_email_types), plain wp_mail without it. */
require_once FLXB_DIR . 'includes/class-flxb-mail.php';
FLXB_Mail::init();
/* 2.0: WooCommerce layer (cart, checkout, gateways, ledger, certificates). Boots on plugins_loaded:15. */
require_once FLXB_DIR . 'includes/wc/class-flxb-wc.php';
FLXB_WC::init();
/* Monthly donations: renewal cron charges the card Flux POS stored at the first payment. */
require_once FLXB_DIR . 'includes/class-flxb-renewals.php';
FLXB_Renewals::init();
/* System check (Donations › Settings › System check); the shared screen is in flx-system-checks.php. */
require_once FLXB_DIR . 'includes/flx-system-checks.php';
require_once FLXB_DIR . 'includes/class-flxb-system-checks.php';
add_action( 'plugins_loaded', array( 'FLXB_System_Checks', 'init' ), 20 );
/* Safe fixes for Flux SEO's system_fix tool (filter flx_system_fixes). */
require_once FLXB_DIR . 'includes/class-flxb-system-fixes.php';
FLXB_System_Fixes::init();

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

FLXB_FLXForm_Bridge::init();
FLXB_Shortcode::init();
FLXB_Form_Sync::init();
FLXB_Preselect::init();
FLXB_Rest::init();
FLXB_App::init();
FLXB_Lookup::init();
FLXB_App_Review::init();
FLXB_App_Admin::init();

if ( is_admin() ) {
	require_once FLXB_DIR . 'includes/admin/class-flxb-admin.php';
	FLXB_Admin::init();
}
