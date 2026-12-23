<?php
/**
 * Plugin Name:       Flux Commerce
 * Description:       WooCommerce mağazası için satış paneli, müşteriler, aylık/yıllık abonelikler, satış raporları, dekont yüklemeli Havale/EFT, sade ödeme sayfası, ücretsiz kargo çubuğu, Google Merchant ürün feed'i ve WhatsApp/e-posta bildirimleri.
 * Version:           0.10.1
 * Requires at least: 6.4
 * Requires PHP:      8.1
 * Requires Plugins:  woocommerce, flx-graphql, flx-payment
 * WC requires at least: 8.0
 * WC tested up to:   11.2
 * Author:            FluxWP
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       flx-commerce
 * Domain Path:       /languages
 * Update URI:        https://updater.fluxwp.com/flx-commerce
 *
 * @package FLX_Commerce
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/languages/locale-loader.php'; // Native locale fallback; no Flux Lang dependency.
require_once __DIR__ . '/includes/flx-brand/loader.php'; // FluxWP signature (tools/brand).

if ( defined( 'FLXCM_VERSION' ) ) {
	return;
}

define( 'FLXCM_VERSION', '0.10.1' );
define( 'FLXCM_DB_VERSION', 2 );
define( 'FLXCM_FILE', __FILE__ );
define( 'FLXCM_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXCM_URL', plugin_dir_url( __FILE__ ) );

require_once __DIR__ . '/includes/flx-autoload.php'; // Classes and lazy files load when they are first used (tools/lazy).
require_once FLXCM_DIR . 'includes/helpers.php';
require_once FLXCM_DIR . 'includes/class-flxcm-install.php';
require_once FLXCM_DIR . 'includes/class-flxcm-stats.php';
require_once FLXCM_DIR . 'includes/class-flxcm-receipts.php';
require_once FLXCM_DIR . 'includes/boot.php'; // What every request needs.

/*
 * Çeviri: kaynak metinler Türkçe; site/kullanıcı dili İngilizce olduğunda languages/ içindeki çeviri kullanılır.
 * en_GB, en_AU gibi diğer İngilizce yerel ayarları en_US çevirisine düşer.
 */
add_action(
	'init',
	function () {
		load_plugin_textdomain( 'flx-commerce', false, dirname( plugin_basename( FLXCM_FILE ) ) . '/languages' );
	},
	1
);
add_filter(
	'load_textdomain_mofile',
	function ( $mofile, $domain ) {
		if ( 'flx-commerce' === $domain && ! is_readable( $mofile ) && ! is_readable( str_replace( '.mo', '.l10n.php', $mofile ) ) && preg_match( '/-en_[A-Z]{2}\.mo$/', $mofile ) ) {
			return FLXCM_DIR . 'languages/flx-commerce-en_US.mo';
		}
		return $mofile;
	},
	10,
	2
);

/* WooCommerce HPOS ve sepet/ödeme blokları uyumu. */
add_action(
	'before_woocommerce_init',
	function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', FLXCM_FILE, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', FLXCM_FILE, true );
		}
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
			$label = __( 'Activate Flux Payment', 'flx-commerce' );
		} else {
			$url   = self_admin_url( 'plugin-install.php?tab=search&s=flx-payment' );
			$label = __( 'Install Flux Payment', 'flx-commerce' );
		}
		printf(
			'<div class="notice notice-warning"><p>%1$s <a href="%2$s">%3$s</a></p></div>',
			esc_html__( 'Flux Commerce needs Flux Payment for its payment ledger, accounts and receipts.', 'flx-commerce' ),
			esc_url( $url ),
			esc_html( $label )
		);
	}
);

register_activation_hook( FLXCM_FILE, array( 'FLXCM_Install', 'install' ) );
add_action( 'plugins_loaded', array( 'FLXCM_Install', 'maybe_upgrade' ), 5 );

/* WooCommerce yoksa yalnız uyarı; katmanlar plugins_loaded:15'te açılır. */
add_action(
	'plugins_loaded',
	function () {
		if ( ! flxcm_wc_ready() ) {
			add_action( 'admin_notices', 'flxcm_wc_missing_notice' );
			return;
		}
		add_action( 'woocommerce_order_status_changed', array( 'FLXCM_Customers', 'on_status' ), 20, 4 );
		add_action( 'woocommerce_order_refunded', array( 'FLXCM_Customers', 'on_refund' ), 20 );
		add_action( 'flxcm_daily', array( 'FLXCM_Customers', 'flush_dirty' ) );
		add_action( 'wp_ajax_flxcm_rebuild', array( 'FLXCM_Customers', 'ajax_rebuild' ) );
		add_action( 'wp_ajax_flxcm_note', array( 'FLXCM_Customers', 'ajax_note' ) );
		add_action( 'admin_post_flxcm_customers_csv', array( 'FLXCM_Customers', 'csv' ) );
		add_action( 'rest_api_init', array( 'FLXCM_REST', 'routes' ) );
		add_filter( 'rest_post_dispatch', array( 'FLXCM_REST', 'nocache' ), 10, 3 );
		add_action( 'woocommerce_init', array( 'FLXCM_Bank', 'load_gateway' ) );
		add_filter( 'woocommerce_payment_gateways', array( 'FLXCM_Bank', 'register' ) );
		add_action( 'woocommerce_thankyou_flxcm_bank', array( 'FLXCM_Bank', 'thankyou' ) );
		add_action( 'woocommerce_view_order', array( 'FLXCM_Bank', 'view_order' ), 5 );
		add_action( 'woocommerce_email_before_order_table', array( 'FLXCM_Bank', 'email' ), 5, 3 );
		add_action( 'woocommerce_blocks_payment_method_type_registration', array( 'FLXCM_Bank', 'blocks' ) );
		add_filter( 'render_block_woocommerce/order-confirmation-status', array( 'FLXCM_Bank', 'block_confirmation' ) );
		add_action( 'add_meta_boxes', array( 'FLXCM_Bank', 'meta_box' ) );
		add_action( 'admin_post_flxcm_confirm', array( 'FLXCM_Bank', 'confirm' ) );
		add_filter( 'woocommerce_order_actions', array( 'FLXCM_Bank', 'order_action' ), 10, 2 );
		add_action( 'woocommerce_order_action_flxcm_confirm', array( 'FLXCM_Bank', 'confirm_action' ) );
		add_filter( 'manage_woocommerce_page_wc-orders_columns', array( 'FLXCM_Bank', 'column' ) );
		add_filter( 'manage_edit-shop_order_columns', array( 'FLXCM_Bank', 'column' ) );
		add_action( 'manage_woocommerce_page_wc-orders_custom_column', array( 'FLXCM_Bank', 'column_value' ), 10, 2 );
		add_action( 'manage_shop_order_posts_custom_column', array( 'FLXCM_Bank', 'column_value' ), 10, 2 );
		add_action( 'flxcm_daily', array( 'FLXCM_Bank', 'cancel_stale' ) );
		add_action( 'rest_api_init', array( 'FLXCM_Receipts', 'routes' ) );
		add_action( 'wp_loaded', array( 'FLXCM_Receipts', 'form_post' ), 26 );
		add_action( 'init', array( 'FLXCM_Receipts', 'serve' ), 5 );
		add_action( 'woocommerce_before_delete_order', array( 'FLXCM_Receipts', 'forget' ) );
		add_filter( 'woocommerce_checkout_fields', array( 'FLXCM_Checkout', 'fields' ), 50 );
		add_filter( 'woocommerce_enable_order_notes_field', array( 'FLXCM_Checkout', 'notes' ), 50 );
		add_filter( 'pre_option_woocommerce_checkout_company_field', array( 'FLXCM_Checkout', 'block_company' ) );
		add_filter( 'pre_option_woocommerce_checkout_address_2_field', array( 'FLXCM_Checkout', 'block_address_2' ) );
		add_action( 'wp_enqueue_scripts', array( 'FLXCM_Checkout', 'assets' ), 20 );
		add_action( 'woocommerce_before_cart_table', array( 'FLXCM_Checkout', 'bar_echo' ) );
		add_action( 'woocommerce_before_checkout_form', array( 'FLXCM_Checkout', 'bar_echo' ), 5 );
		add_action( 'woocommerce_before_mini_cart_contents', array( 'FLXCM_Checkout', 'bar_echo' ) );
		add_filter( 'woocommerce_add_to_cart_fragments', array( 'FLXCM_Checkout', 'fragments' ) );
		add_filter( 'render_block_woocommerce/cart', array( 'FLXCM_Checkout', 'bar_block' ) );
		add_filter( 'render_block_woocommerce/checkout', array( 'FLXCM_Checkout', 'bar_block' ) );
		foreach ( array( 'woocommerce_shipping_zone_method_added', 'woocommerce_shipping_zone_method_deleted', 'woocommerce_shipping_zone_method_status_toggled', 'woocommerce_update_options_shipping', 'woocommerce_delete_shipping_zone' ) as $h ) {
			add_action( $h, array( 'FLXCM_Checkout', 'flush_threshold' ) );
		}
		add_action( 'init', array( 'FLXCM_Feed', 'serve' ), 20 );
		add_action( 'woocommerce_update_product', array( 'FLXCM_Feed', 'flush' ) );
		add_action( 'woocommerce_new_product', array( 'FLXCM_Feed', 'flush' ) );
		add_action( 'woocommerce_product_set_stock', array( 'FLXCM_Feed', 'flush' ) );
		add_action( 'woocommerce_variation_set_stock', array( 'FLXCM_Feed', 'flush' ) );
		add_action( 'flxcm_bank_placed', array( 'FLXCM_Notify', 'bank_placed' ) );
		add_action( 'flxcm_receipt_uploaded', array( 'FLXCM_Notify', 'receipt_uploaded' ), 10, 2 );
		add_action( 'flxcm_bank_confirmed', array( 'FLXCM_Notify', 'bank_confirmed' ) );
		add_action( 'woocommerce_payment_complete', array( 'FLXCM_Notify', 'paid' ) );
		add_action( 'woocommerce_order_status_processing', array( 'FLXCM_Notify', 'paid' ) );
		add_action( 'woocommerce_checkout_order_processed', array( 'FLXCM_Subscriptions', 'from_order' ), 20 );
		add_action( 'woocommerce_store_api_checkout_order_processed', array( 'FLXCM_Subscriptions', 'from_order' ), 20 );
		add_action( 'woocommerce_order_status_changed', array( 'FLXCM_Subscriptions', 'order_status' ), 20, 4 );
		add_action( 'woocommerce_payment_complete', array( 'FLXCM_Subscriptions', 'order_paid_id' ), 20 );
		add_action( 'flxcm_subs_tick', array( 'FLXCM_Subscriptions', 'tick' ) );
		add_action( 'flxcm_daily', array( 'FLXCM_Subscriptions', 'tick' ), 20 );
		add_action( 'shutdown', array( 'FLXCM_Subscriptions', 'pump' ) );
		add_filter( 'flxi_email_types', array( 'FLXCM_Subscriptions', 'email_types' ) );
		if ( ! wp_next_scheduled( 'flxcm_subs_tick' ) ) {
			wp_schedule_event( time() + 5 * MINUTE_IN_SECONDS, 'hourly', 'flxcm_subs_tick' );
		}
		add_action( 'woocommerce_product_options_general_product_data', array( 'FLXCM_Sub_Product', 'fields' ) );
		add_action( 'woocommerce_admin_process_product_object', array( 'FLXCM_Sub_Product', 'save' ) );
		add_filter( 'woocommerce_get_price_html', array( 'FLXCM_Sub_Product', 'price_html' ), 20, 2 );
		add_action( 'woocommerce_before_add_to_cart_button', array( 'FLXCM_Sub_Product', 'chooser' ) );
		add_filter( 'woocommerce_add_to_cart_validation', array( 'FLXCM_Sub_Product', 'validate' ), 10, 2 );
		add_filter( 'woocommerce_add_cart_item_data', array( 'FLXCM_Sub_Product', 'cart_item_data' ), 10, 2 );
		add_filter( 'woocommerce_get_cart_item_from_session', array( 'FLXCM_Sub_Product', 'from_session' ), 10, 2 );
		add_action( 'woocommerce_before_calculate_totals', array( 'FLXCM_Sub_Product', 'prices' ), 20 );
		add_filter( 'woocommerce_get_item_data', array( 'FLXCM_Sub_Product', 'item_data' ), 10, 2 );
		add_filter( 'woocommerce_cart_item_price', array( 'FLXCM_Sub_Product', 'cart_price' ), 10, 2 );
		add_filter( 'woocommerce_is_sold_individually', array( 'FLXCM_Sub_Product', 'individually' ), 10, 2 );
		add_action( 'woocommerce_checkout_create_order_line_item', array( 'FLXCM_Sub_Product', 'line_item' ), 10, 3 );
		add_filter( 'woocommerce_order_item_display_meta_key', array( 'FLXCM_Sub_Product', 'meta_key' ), 10, 2 );
		add_filter( 'woocommerce_order_item_display_meta_value', array( 'FLXCM_Sub_Product', 'meta_value' ), 10, 2 );
		add_filter( 'woocommerce_hidden_order_itemmeta', array( 'FLXCM_Sub_Product', 'hidden_meta' ) );
		add_filter( 'woocommerce_checkout_registration_required', array( 'FLXCM_Sub_Product', 'require_account' ) );
		add_filter( 'woocommerce_checkout_registration_enabled', array( 'FLXCM_Sub_Product', 'enable_account' ) );
		add_filter( 'woocommerce_product_add_to_cart_text', array( 'FLXCM_Sub_Product', 'button_text' ), 10, 2 );
		add_filter( 'woocommerce_product_single_add_to_cart_text', array( 'FLXCM_Sub_Product', 'button_text' ), 10, 2 );
		add_filter( 'woocommerce_get_query_vars', array( 'FLXCM_Sub_Account', 'query_vars' ) );
		add_filter( 'woocommerce_account_menu_items', array( 'FLXCM_Sub_Account', 'menu' ), 20 );
		add_action( 'woocommerce_account_' . 'subscriptions' . '_endpoint', array( 'FLXCM_Sub_Account', 'render' ) );
		add_filter( 'woocommerce_endpoint_' . 'subscriptions' . '_title', array( 'FLXCM_Sub_Account', 'title' ) );
		add_action( 'wp_loaded', array( 'FLXCM_Sub_Account', 'action' ), 30 );
		add_action( 'init', array( 'FLXCM_Sub_Account', 'maybe_flush' ), 99 );
		add_action( 'woocommerce_product_options_general_product_data', array( 'FLXCM_Hidden_Product', 'field' ), 5 );
		add_action( 'woocommerce_admin_process_product_object', array( 'FLXCM_Hidden_Product', 'save' ) );
		add_action( 'template_redirect', array( 'FLXCM_Hidden_Product', 'guard' ), 5 );
		add_action( 'woocommerce_before_single_product', array( 'FLXCM_Hidden_Product', 'admin_note' ) );
		add_filter( 'woocommerce_cart_item_permalink', array( 'FLXCM_Hidden_Product', 'no_link' ), 20, 2 );
		add_filter( 'woocommerce_order_item_permalink', array( 'FLXCM_Hidden_Product', 'no_order_link' ), 20, 2 );
		add_filter( 'wp_sitemaps_posts_query_args', array( 'FLXCM_Hidden_Product', 'sitemap' ), 10, 2 );
		add_filter( 'woocommerce_product_is_visible', array( 'FLXCM_Hidden_Product', 'visible' ), 20, 2 );
		add_action( 'flxcm_subscription_started', array( 'FLXCM_Sub_Cards', 'capture' ), 5, 2 );
		add_action( 'flxcm_subscription_renewed', array( 'FLXCM_Sub_Cards', 'capture' ), 5, 2 );
		add_action( 'flxcm_subscription_ended', array( 'FLXCM_Sub_Cards', 'on_end' ), 5 );
		FLXCM_Cart_Service::init();
		if ( is_admin() ) {
			add_action( 'admin_menu', array( 'FLXCM_Admin', 'register_screens' ), 20 );
			add_action( 'admin_menu', array( 'FLXCM_Admin', 'menu' ), 60 );
			add_action( 'admin_enqueue_scripts', array( 'FLXCM_Admin', 'assets' ) );
			add_action( 'wp_dashboard_setup', array( 'FLXCM_Admin', 'widget' ) );
			add_action( 'flxcrm_person_card_actions', array( 'FLXCM_Page_Customer', 'crm_actions' ), 10, 2 );
			add_action( 'flxcrm_person_card_main', array( 'FLXCM_Page_Customer', 'crm_main' ), 10, 2 );
			add_action( 'flxcrm_person_card_side', array( 'FLXCM_Page_Customer', 'crm_side' ), 5, 2 );
		}
		do_action( 'flxcm_loaded' );
	},
	15
);

function flxcm_wc_missing_notice() {
	if ( current_user_can( 'activate_plugins' ) ) {
		echo '<div class="notice notice-warning"><p>' . esc_html__( 'Flux Commerce needs WooCommerce. Install and activate WooCommerce.', 'flx-commerce' ) . '</p></div>';
	}
}

add_filter(
	'plugin_action_links_' . plugin_basename( FLXCM_FILE ),
	function ( $links ) {
		if ( flxcm_wc_ready() ) {
			array_unshift( $links, '<a href="' . esc_url( flxcm_admin_url( 'settings' ) ) . '">' . esc_html__( 'Settings', 'flx-commerce' ) . '</a>' );
		}
		return $links;
	}
);

/** Güncellemeler ekranında paket logosu. */
add_filter(
	'flxu_package_icons',
	function ( $icons, $slug ) {
		if ( 'flx-commerce' === $slug && ! $icons ) {
			$url   = FLXCM_URL . 'assets/icon.svg?ver=' . FLXCM_VERSION;
			$icons = array( 'svg' => $url, '1x' => $url, '2x' => $url );
		}
		return $icons;
	},
	10,
	2
);

/* Flux Admin: sayfa başlığı (logo + açıklama), menü logosu ve "Bağış" grubunda yer. */
add_filter(
	'flxa_page_heads',
	function ( $map ) {
		$map['flx-commerce'] = 'flx-commerce';
		return $map;
	}
);
add_filter(
	'flxa_package_heads',
	function ( $heads ) {
		$heads['flx-commerce'] = array( 'Flux Commerce', __( 'Sales dashboard, customers, reports and checkout improvements', 'flx-commerce' ) );
		return $heads;
	}
);
add_filter(
	'flxa_menu_logos',
	function ( $m ) {
		$m['flx-commerce'] = 'flx-commerce.svg';
		return $m;
	}
);
/*
 * GraphQL is registered only when Flux GraphQL is present. REST and the classic screens
 * keep working without it. Priority 20 is after Flux CRM (10) so FlxContact exists when it is active.
 */
add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_any_cap' ) ) {
			return;
		}
		require_once FLXCM_DIR . 'includes/graphql/schema.php';
	},
	20
);
/*
 * A shop manager who can see the store may see the common fields of the customer person. CRM-only fields keep their
 * own capability check. Here and not in the schema file: Flux CRM asks this in requests that use no shop type.
 */
add_filter(
	'flxcrm_gql_can_see_contact',
	static function ( $ok, $contact, $user_id ) {
		if ( $ok ) {
			return true;
		}
		$record = is_object( $contact ) && isset( $contact->contact ) ? $contact->contact : $contact;
		if ( ! is_object( $record ) || ! isset( $record->email ) ) {
			return (bool) $ok;
		}
		$uid = FLXCM_Val::int( $user_id );
		if ( ! user_can( $uid, 'view_woocommerce_reports' ) && ! user_can( $uid, 'manage_woocommerce' ) ) {
			return false;
		}
		$email = FLXCM_Val::str( $record->email );
		if ( '' === $email ) {
			return false;
		}
		return null !== FLXCM_Customers::by_email( $email );
	},
	10,
	3
);
add_filter(
	'flx_gql_persisted_manifests',
	static function ( $manifests ) {
		$manifests                 = is_array( $manifests ) ? $manifests : array();
		$manifests['flx-commerce'] = FLXCM_DIR . 'graphql/persisted-queries.json';
		return $manifests;
	}
);
add_filter(
	'flx_gql_capabilities',
	static function ( $caps ) {
		$caps = is_array( $caps ) ? $caps : array();
		return $caps + array(
			'view_woocommerce_reports' => array(
				'label'   => __( 'Sees store reports', 'flx-commerce' ),
				'group'   => __( 'Store', 'flx-commerce' ),
				'package' => 'flx-commerce',
			),
			'manage_woocommerce'       => array(
				'label'   => __( 'Manages the store', 'flx-commerce' ),
				'group'   => __( 'Store', 'flx-commerce' ),
				'package' => 'flx-commerce',
			),
			'edit_shop_orders'         => array(
				'label'   => __( 'Edits shop orders', 'flx-commerce' ),
				'group'   => __( 'Store', 'flx-commerce' ),
				'package' => 'flx-commerce',
			),
		);
	}
);

add_filter(
	'flxa_default_groups',
	function ( $groups ) {
		if ( isset( $groups['donate'][1] ) && is_array( $groups['donate'][1] ) && ! in_array( 'flx-commerce', $groups['donate'][1], true ) ) {
			array_unshift( $groups['donate'][1], 'flx-commerce' );
		}
		return $groups;
	}
);
