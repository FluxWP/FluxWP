<?php
/**
 * Plugin Name:       Flux Payment
 * Description:       Sitenin bütün ödemeleri tek yerde: banka hesapları (IBAN), nakit kasalar, altın ve sanal POS hesapları; Excel ile toplu aktarım. Flux POS'un yerini alır: WooCommerce için ortak sanal POS: Türkiye'deki bankalar (Akbank, Garanti BBVA, İş Bankası, Yapı Kredi, Ziraat, Halkbank, Vakıfbank, QNB, Denizbank, TEB, Kuveyt Türk…) ve ödeme kuruluşları (Stripe, iyzico, PayTR, Sipay, Param, Craftgate, Moka, Paratika, EsnekPOS…) tek eklentide. Kendi kart formu (klasik ve blok ödeme), 3D Secure, test modu, taksit, siteden iade, işlem kayıtları ve sitedeki tüm ödeme yöntemlerinin yetenek tablosu.
 * Version:           1.0.3
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Requires Plugins:  flx-graphql
 * Author:            FluxWP
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       flx-payment
 * Domain Path:       /languages
 * Update URI:        https://updater.fluxwp.com/flx-payment
 * WC requires at least: 8.0
 * Flux Category:     sales
 * Flux Order:        5
 * Flux Recommended:  yes
 *
 * Flux POS (flx-pos) bu paketin parçası oldu: sınıf, ayar ve tablo adları (FLXPOS_*, flxpos_*) aynı kaldı,
 * kurulu sitede veri taşınmaz; eski eklenti yalnız kapatılır (includes/legacy.php).
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/includes/flx-brand/loader.php'; // FluxWP signature (tools/brand).
require_once __DIR__ . '/includes/flx-ai-sdk/loader.php'; // Flux AI SDK (tools/ai-sdk).

if ( defined( 'FLXPOS_VERSION' ) ) {
	if ( ! defined( 'FLXPAY_VERSION' ) ) {
		/*
		 * The old Flux POS is still on and loaded first: this copy steps aside for this request, but its
		 * activation turns the old plugin off, so the next request loads Flux Payment alone.
		 * PHP declares a file's top-level functions before its first line runs, so no top-level function
		 * here may share a name with the old flx-pos.php (it declares flxpos_logo_url).
		 */
		register_activation_hook(
			__FILE__,
			static function () {
				if ( ! function_exists( 'deactivate_plugins' ) ) {
					require_once ABSPATH . 'wp-admin/includes/plugin.php';
				}
				deactivate_plugins( 'flx-pos/flx-pos.php', true, is_plugin_active_for_network( 'flx-pos/flx-pos.php' ) );
			}
		);
	}
	return;
}

define( 'FLXPOS_VERSION', '1.0.3' );
define( 'FLXPAY_VERSION', FLXPOS_VERSION );
define( 'FLXPOS_DB', 1 );
define( 'FLXPOS_FILE', __FILE__ );
define( 'FLXPOS_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXPOS_URL', plugin_dir_url( __FILE__ ) );

require_once FLXPOS_DIR . 'includes/helpers.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-vault.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-txn.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-providers.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-accounts.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-payment.php';
require_once FLXPOS_DIR . 'includes/drivers/class-flxpos-driver.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-installments.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-flow.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-gateways.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-methods.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-order-box.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-stripe.php';
require_once FLXPOS_DIR . 'includes/services/class-flxpos-dto.php';
require_once FLXPOS_DIR . 'includes/services/class-flxpos-screen-service.php';
require_once FLXPOS_DIR . 'includes/app.php';
require_once FLXPOS_DIR . 'includes/rest.php';
require_once FLXPOS_DIR . 'includes/api.php';
require_once FLXPOS_DIR . 'includes/class-flxpos-saved-cards.php';
require_once FLXPOS_DIR . 'includes/system-checks.php';
require_once FLXPOS_DIR . 'includes/legacy.php';
require_once FLXPOS_DIR . 'includes/ledger/ledger.php'; // 1.0.0: accounts (bank, cash, POS, gold), payments next.
if ( is_admin() ) {
	require_once FLXPOS_DIR . 'includes/admin.php';
}

/*
 * GraphQL (Flux GraphQL): şema yalnız GraphQL isteğinde; POS ekranının gönderdiği kayıtlı sorgular.
 * Flux GraphQL yoksa şema eklenmez; ödeme almaya devam eder, yönetim ekranı açılamadığını söyler.
 */
add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_all_caps' ) ) {
			return;
		}
		require_once FLXPOS_DIR . 'includes/graphql/schema.php';
		require_once FLXPOS_DIR . 'includes/graphql/ledger.php';
	}
);
add_filter(
	'flx_gql_persisted_manifests',
	static function ( $m ) {
		$m                = is_array( $m ) ? $m : array();
		$m['flx-payment'] = FLXPOS_DIR . 'graphql/persisted-queries.json';
		return $m;
	}
);

register_activation_hook(
	FLXPOS_FILE,
	function () {
		FLXPOS_Txn::install();
		flxpay_on_activate();
	}
);

/*
 * Çeviri: kaynak metinler Türkçe; site/kullanıcı dili İngilizce olduğunda languages/ içindeki çeviri kullanılır.
 * en_GB, en_AU gibi diğer İngilizce yerel ayarları en_US çevirisine düşer.
 */
add_action(
	'init',
	function () {
		load_plugin_textdomain( 'flx-payment', false, dirname( plugin_basename( FLXPOS_FILE ) ) . '/languages' );
	},
	1
);
add_filter(
	'load_textdomain_mofile',
	function ( $mofile, $domain ) {
		if ( 'flx-payment' === $domain && ! is_readable( $mofile ) && ! is_readable( str_replace( '.mo', '.l10n.php', $mofile ) ) && preg_match( '/-en_[A-Z]{2}\.mo$/', $mofile ) ) {
			return FLXPOS_DIR . 'languages/flx-payment-en_US.mo';
		}
		return $mofile;
	},
	10,
	2
);

/* WooCommerce HPOS ve blok ödeme uyumu. */
add_action(
	'before_woocommerce_init',
	function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', FLXPOS_FILE, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', FLXPOS_FILE, true );
		}
	}
);

add_action(
	'plugins_loaded',
	function () {
		FLXPOS_Txn::maybe_upgrade();
		FLXPOS_Rest::init();
		FLXPOS_Flow::init();
		if ( class_exists( 'WooCommerce' ) ) {
			FLXPOS_Gateways::init();
			FLXPOS_Methods::init();
			FLXPOS_Order_Box::init();
		}
		if ( is_admin() ) {
			FLXPOS_Admin::init();
		}
		do_action( 'flxpos_loaded' );
	},
	15
);

add_filter(
	'plugin_action_links_' . plugin_basename( FLXPOS_FILE ),
	function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( flxpos_admin_url() ) . '">' . esc_html__( 'POS hesapları', 'flx-payment' ) . '</a>' );
		return $links;
	}
);

/** Paket logosu, Flux Admin yüklü değilken de kendi klasöründen sunulur. */
function flxpay_logo_url( $style = 'gradient' ) {
	return FLXPOS_URL . ( 'pastel' === $style ? 'assets/icon-pastel.svg' : 'assets/icon.svg' ) . '?ver=' . FLXPOS_VERSION;
}

/** Güncellemeler ekranında paket logosu. */
add_filter(
	'flxu_package_icons',
	function ( $icons, $slug ) {
		if ( 'flx-payment' === $slug && ! $icons ) {
			$url   = flxpay_logo_url();
			$icons = array( 'svg' => $url, '1x' => $url, '2x' => $url );
		}
		return $icons;
	},
	10,
	2
);

/* Flux Admin: sayfa başlığı (logo + açıklama) ve menü logosu. */
add_filter(
	'flxa_page_heads',
	function ( $map ) {
		$map['flx-payment'] = 'flx-payment';
		$map['flx-pos']     = 'flx-payment';
		return $map;
	}
);
add_filter(
	'flxa_package_heads',
	function ( $heads ) {
		$heads['flx-payment'] = array( 'Flux Payment', __( 'Bütün ödemeler tek yerde: hesaplar, kasalar ve sanal POS', 'flx-payment' ) );
		return $heads;
	}
);
/* Flux Admin side menu: Payments sits in the Donations group, right after Donations. */
add_filter(
	'flxa_default_groups',
	function ( $groups ) {
		if ( isset( $groups['donate'][1] ) && is_array( $groups['donate'][1] ) && ! in_array( 'flx-payment', $groups['donate'][1], true ) ) {
			$items = $groups['donate'][1];
			$at    = array_search( 'flxb-dashboard', $items, true );
			array_splice( $items, false === $at ? 0 : (int) $at + 1, 0, array( 'flx-payment' ) );
			$groups['donate'][1] = $items;
		}
		return $groups;
	}
);
add_filter(
	'flxa_menu_logos',
	function ( $m ) {
		$m['flx-payment'] = 'flx-payment.svg';
		$m['flx-pos']     = 'flx-payment.svg';
		return $m;
	}
);

add_filter(
	'flxa_package_logo_url',
	static function ( $url, $file, $style ) {
		return in_array( $file, array( 'flx-payment.svg', 'flx-pos.svg' ), true ) ? flxpay_logo_url( $style ) : $url;
	},
	10,
	3
);
