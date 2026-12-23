<?php
/**
 * Plugin Name:       Flux Ads
 * Description:       Reklam dönüşüm takibi: Meta Pixel + Conversions API, TikTok Pixel + Events API ve Google Analytics 4 (Measurement Protocol). Meta reklam harcamasını çeker, ROAS ve bağış başı maliyeti gösterir. Bağış ve siparişleri hangi reklamın, kampanyanın ve reklam metninin getirdiğini ölçer; Havale/EFT bağışı onaylanınca dönüşümü sunucudan gönderir. Çerez onayına uyar, kişisel veri yalnız izinle ve hash'li gider. Flux CRM kuruluysa kişi kartına reklam kaynağını yazar.
 * Version:           0.11.1
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Requires Plugins:  woocommerce, flx-graphql
 * Author:            FluxWP
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       flx-ads
 * Domain Path:       /languages
 * Update URI:        https://updater.fluxwp.com/flx-ads
 *
 * @package FLX_Ads
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/languages/locale-loader.php'; // Native locale fallback; no Flux Lang dependency.
require_once __DIR__ . '/includes/flx-brand/loader.php'; // FluxWP signature (tools/brand).

if ( defined( 'FLXADS_VERSION' ) ) {
	return;
}

define( 'FLXADS_VERSION', '0.11.1' );
define( 'FLXADS_DB_VERSION', 3 );
define( 'FLXADS_FILE', __FILE__ );
define( 'FLXADS_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXADS_URL', plugin_dir_url( __FILE__ ) );

require_once __DIR__ . '/includes/flx-autoload.php'; // Classes and lazy files load when they are first used (tools/lazy).
require_once FLXADS_DIR . 'includes/app.php';

register_activation_hook( __FILE__, array( 'FLXADS_Install', 'install' ) );
register_deactivation_hook(
	__FILE__,
	static function () {
		wp_clear_scheduled_hook( 'flxads_retry' );
	}
);

/*
 * GraphQL (Flux GraphQL): schema only inside a GraphQL request; the persisted operations the Ad conversions
 * screen sends. Without Flux GraphQL (0.2.0+, capability model) the schema is left out and the admin screen
 * says it cannot open.
 */
add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_all_caps' ) ) {
			return;
		}
		require_once FLXADS_DIR . 'includes/graphql/schema.php';
	}
);
add_filter(
	'flx_gql_persisted_manifests',
	static function ( $m ) {
		$m            = is_array( $m ) ? $m : array();
		$m['flx-ads'] = FLXADS_DIR . 'graphql/persisted-queries.json';
		return $m;
	}
);
add_filter(
	'flx_gql_capabilities',
	static function ( $caps ) {
		$caps = is_array( $caps ) ? $caps : array();
		return $caps + array(
			'flxads_view'   => array(
				'label'   => __( 'Sees ad conversions', 'flx-ads' ),
				'group'   => __( 'Ads', 'flx-ads' ),
				'package' => 'flx-ads',
			),
			'flxads_manage' => array(
				'label'   => __( 'Manages ads and tracking settings', 'flx-ads' ),
				'group'   => __( 'Ads', 'flx-ads' ),
				'package' => 'flx-ads',
			),
		);
	}
);

/*
 * Çeviri: kaynak metinler İngilizce; Türkçe ve İngilizce paketler languages/ içinde.
 * en_GB, en_AU gibi diğer İngilizce yerel ayarları en_US çevirisine düşer.
 */
add_action(
	'init',
	static function () {
		load_plugin_textdomain( 'flx-ads', false, dirname( plugin_basename( FLXADS_FILE ) ) . '/languages' );
	},
	1
);

add_action(
	'plugins_loaded',
	static function () {
		FLXADS_Install::maybe_upgrade();
		add_action( 'wp_enqueue_scripts', array( 'FLXADS_Front', 'enqueue' ), 20 );
		add_action( 'wp_footer', array( 'FLXADS_Front', 'config' ), 5 );
		FLXADS_Orders::init();
		add_action( 'flxads_retry', array( 'FLXADS_Send', 'run_queue' ) );
		add_action( 'shutdown', array( 'FLXADS_Send', 'flush' ), 50 );
		add_filter( 'flxcrm_event_types', array( 'FLXADS_CRM', 'event_types' ) );
		add_action( 'flxads_order_attributed', array( 'FLXADS_CRM', 'attributed' ), 10, 3 );
		add_action( 'flxcrm_person_card_side', array( 'FLXADS_CRM', 'card' ), 15, 2 );
		add_action( 'flx_person_merged', array( 'FLXADS_CRM', 'merged' ), 10, 2 );
		add_filter(
			'flxcrm_sources',
			static function ( $names ) {
				$names['ads'] = 'Flux Ads';
				return $names;
			}
		);
		add_action( 'flxads_retry', array( 'FLXADS_Spend', 'maybe_sync' ) );
		add_action( 'flxads_retry', array( 'FLXADS_Audiences', 'maybe_sync' ) );
		add_action( 'flxcrm_consent_changed', array( 'FLXADS_Audiences', 'consent_changed' ), 10, 2 );
		add_action( 'flxcrm_contact_deleting', array( 'FLXADS_Audiences', 'person_gone' ) );
		add_action( 'flxads_retry', array( 'FLXADS_Optimizer', 'maybe_run' ) );
		add_action( 'flxads_retry', array( 'FLXADS_Experiments', 'maybe_finish' ) );
		if ( is_admin() ) {
			add_action( 'admin_menu', array( 'FLXADS_Admin', 'menu' ), 30 );
			add_action( 'admin_head', array( 'FLXADS_Admin', 'menu_icon' ) );
		}
		do_action( 'flxads_loaded' );
	},
	15
);

add_action(
	'before_woocommerce_init',
	static function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', FLXADS_FILE, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', FLXADS_FILE, true );
		}
	}
);

add_filter(
	'plugin_action_links_' . plugin_basename( FLXADS_FILE ),
	static function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( flxads_admin_url( 'settings' ) ) . '">' . esc_html__( 'Settings', 'flx-ads' ) . '</a>' );
		return $links;
	}
);

/** Güncellemeler ekranında paket logosu. */
add_filter(
	'flxu_package_icons',
	static function ( $icons, $slug ) {
		if ( 'flx-ads' === $slug && ! $icons ) {
			$url   = FLXADS_URL . 'assets/icon.svg?ver=' . FLXADS_VERSION;
			$icons = array( 'svg' => $url, '1x' => $url, '2x' => $url );
		}
		return $icons;
	},
	10,
	2
);

/* Flux Admin: sayfa başlığı (logo + açıklama), menü logosu ve "Büyüme" grubunda CRM'in arkasında yer. */
add_filter(
	'flxa_page_heads',
	static function ( $map ) {
		$map['flx-ads'] = 'flx-ads';
		return $map;
	}
);
add_filter(
	'flxa_package_heads',
	static function ( $heads ) {
		$heads['flx-ads'] = array( 'Flux Ads', __( 'Which ad brought which donation', 'flx-ads' ) );
		return $heads;
	}
);
add_filter(
	'flxa_menu_logos',
	static function ( $m ) {
		$m['flx-ads'] = 'flx-ads.svg';
		return $m;
	}
);
/* Logo Flux Admin'in kendi klasöründe değilse paketin kendi dosyası verilir. */
add_filter(
	'flxa_package_logo_url',
	static function ( $url, $file, $style = '' ) {
		if ( 'flx-ads.svg' === $file ) {
			$url = FLXADS_URL . ( 'pastel' === $style ? 'assets/icon-pastel.svg' : 'assets/icon.svg' ) . '?ver=' . FLXADS_VERSION;
		}
		return $url;
	},
	10,
	3
);
add_filter(
	'flxa_default_groups',
	static function ( $groups ) {
		if ( isset( $groups['growth'][1] ) && is_array( $groups['growth'][1] ) && ! in_array( 'flx-ads', $groups['growth'][1], true ) ) {
			$at = array_search( 'flx-crm', $groups['growth'][1], true );
			array_splice( $groups['growth'][1], false === $at ? 0 : $at + 1, 0, array( 'flx-ads' ) );
		}
		return $groups;
	}
);
