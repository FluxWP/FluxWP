<?php
/**
 * Yönetim: "Ödemeler" menüsü (Flux Payment). Tek React ekranı (@fluxwp/modules `flxpos-pos`, assets/flux/,
 * tools/fluxapp/embed-sync.sh flx-payment; veri GraphQL'den), sekmeleri: Hesaplar (banka, nakit, POS, altın;
 * includes/ledger), Ödeme yöntemleri, POS hesapları, İşlemler, Ayarlar. Klasik PHP sayfası yoktur; ekran
 * açılamazsa Flux GraphQL "yüklenemedi" uyarısını gösterir.
 *
 * Hesaplar sekmesi Ödemeler yetkisiyle (flx_ledger_view, Muhasebe), POS sekmeleri WooCommerce yönetimiyle açılır.
 * Eski adres (admin.php?page=flx-pos[&tab=…]) yeni sayfaya yönlenir.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPOS_Admin {

	const CAP  = 'manage_woocommerce';
	const SLUG = 'flx-payment';

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ), 60 );
		add_action( 'admin_head', array( __CLASS__, 'menu_logo' ) );
		add_filter( 'submenu_file', array( __CLASS__, 'submenu_file' ) );
		add_action( 'admin_init', array( __CLASS__, 'old_address' ), 2 );
	}

	/** POS sekmelerini görebilir mi. */
	public static function can_pos() {
		return current_user_can( self::CAP ) || current_user_can( 'manage_options' );
	}

	/** Menüye girer mi: POS ya da Ödemeler yetkisi. */
	private static function cap() {
		foreach ( array( 'manage_options', self::CAP, FLXPAY_Ledger::CAP_MANAGE, FLXPAY_Ledger::CAP_VIEW ) as $c ) {
			if ( current_user_can( $c ) ) {
				return $c;
			}
		}
		return 'manage_options';
	}

	/** Eski "POS" sayfası adresi → Ödemeler; eski "accounts" sekmesi artık "pos" (POS hesapları). */
	public static function old_address() {
		if ( 'flx-pos' !== ( $_GET['page'] ?? '' ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		$tab = sanitize_key( wp_unslash( $_GET['tab'] ?? 'methods' ) ); // phpcs:ignore WordPress.Security.NonceVerification
		$map = array( 'accounts' => 'pos' );
		wp_safe_redirect( flxpos_admin_url( array( 'tab' => $map[ $tab ] ?? $tab ) ) );
		exit;
	}

	public static function menu() {
		$cap = self::cap();
		add_menu_page( __( 'Ödemeler', 'flx-payment' ), __( 'Ödemeler', 'flx-payment' ), $cap, self::SLUG, array( __CLASS__, 'render' ), 'none', 27.5 ); // Right under Donations.
		/* Every tab is also a submenu item, so it opens straight from the side menu. */
		foreach ( self::tab_list() as $k => $label ) {
			add_submenu_page( self::SLUG, $label, $label, $cap, 'accounts' === $k ? self::SLUG : self::SLUG . '&tab=' . $k, array( __CLASS__, 'render' ) );
		}
		if ( function_exists( 'flx_admin_screen' ) ) {
			flx_admin_screen(
				self::SLUG,
				array(
					'start_param'  => 'tab',
					'module'       => 'flxpos-pos',
					'assets_dir'   => FLXPOS_DIR . 'assets/flux/',
					'assets_url'   => FLXPOS_URL . 'assets/flux/',
					'version'      => FLXPOS_VERSION,
					'options'      => array( __CLASS__, 'flux_options' ),
					'container_id' => 'flxpos-app',
					'preload'      => array( __CLASS__, 'preload' ),
					'wrap_class'   => 'flxpos-wrap',
				)
			);
		}
	}

	/**
	 * Ekranın sekmeleri (sol menüdeki alt öğeler); POS sekmeleri yalnız WooCommerce yetkisiyle.
	 *
	 * @return array<string,string>
	 */
	public static function tab_list() {
		$tabs = array(
			'accounts' => __( 'Hesaplar', 'flx-payment' ),
			'moves'    => __( 'Hareketler', 'flx-payment' ),
			'match'    => __( 'Eşleştirme', 'flx-payment' ),
			'receipts' => __( 'Dekontlar', 'flx-payment' ),
		);
		if ( self::can_pos() ) {
			$tabs += array(
				'methods'  => __( 'Ödeme yöntemleri', 'flx-payment' ),
				'pos'      => __( 'POS hesapları', 'flx-payment' ),
				'txns'     => __( 'İşlemler', 'flx-payment' ),
				'settings' => __( 'Ayarlar', 'flx-payment' ),
			);
		}
		return $tabs;
	}

	/** Alt menüde açık sekme seçili görünsün. */
	public static function submenu_file( $file ) {
		if ( isset( $_GET['page'] ) && self::SLUG === $_GET['page'] ) { // phpcs:ignore WordPress.Security.NonceVerification
			$tab = isset( $_GET['tab'] ) ? sanitize_key( wp_unslash( $_GET['tab'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
			return '' === $tab || 'accounts' === $tab || ! isset( self::tab_list()[ $tab ] ) ? self::SLUG : self::SLUG . '&tab=' . $tab;
		}
		return $file;
	}

	/** İlk sorgular: açılan sekmenin verisi. */
	public static function preload( $query = array() ) {
		$tab = is_array( $query ) ? sanitize_key( (string) ( $query['tab'] ?? '' ) ) : '';
		if ( in_array( $tab, array( 'methods', 'pos' ), true ) && self::can_pos() ) {
			return array( array( 'FlxPaymentAccounts' ), array( 'FlxPosMethods' ), array( 'FlxPosAccounts' ) );
		}
		return array( array( 'FlxPaymentAccounts' ) );
	}

	/** Ekranın açılış seçenekleri. */
	public static function flux_options() {
		$accent = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
		$search = isset( $_GET['s'] ) ? sanitize_text_field( wp_unslash( $_GET['s'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		return array(
			'colors'  => array(
				'primary'         => $accent,
				'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
			),
			'appIcon' => flxpay_logo_url(),
			'search'  => $search,
			'canPos'  => self::can_pos(),
		);
	}

	/** Renkli menü logosu (WP data-URI SVG'yi tek renge boyar). */
	public static function menu_logo() {
		echo '<style>#toplevel_page_flx-payment .wp-menu-image{background:url(' . esc_url( flxpay_logo_url( function_exists( 'flxa_logo_style' ) ? flxa_logo_style() : 'gradient' ) ) . ') center/20px 20px no-repeat}</style>';
	}

	public static function render() {
		if ( ! current_user_can( self::cap() ) ) {
			wp_die( esc_html__( 'Bunu yapmaya yetkiniz yok.', 'flx-payment' ), 403 );
		}
		flx_admin_screen_page();
	}
}
