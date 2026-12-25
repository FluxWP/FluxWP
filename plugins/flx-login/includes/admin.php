<?php
/**
 * Yönetim: "Giriş" ayar sayfası. Ekran React'tir (assets/flux/, tools/fluxapp/embed-sync.sh flx-login), veri GraphQL'den.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Admin {

	const CAP = 'manage_options';

	public static function menu(): void {
		add_menu_page( __( 'Giriş', 'flx-login' ), __( 'Giriş', 'flx-login' ), self::CAP, 'flx-login', array( __CLASS__, 'render' ), 'none', 82 );
		if ( function_exists( 'flx_admin_screen' ) ) {
			flx_admin_screen(
				'flx-login',
				array(
					'module'       => 'flxlg-settings',
					'assets_dir'   => FLXLG_DIR . 'assets/flux/',
					'assets_url'   => FLXLG_URL . 'assets/flux/',
					'version'      => FLXLG_VERSION,
					'options'      => array( __CLASS__, 'options' ),
					'container_id' => 'flxlg-app',
					'preload'      => array( array( 'FlxLoginScreen' ) ),
				)
			);
		}
	}

	/** @return array<string,mixed> */
	public static function options(): array {
		$accent = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
		return array(
			'colors' => array(
				'primary'         => $accent,
				'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
			),
		);
	}

	public static function menu_logo(): void {
		echo '<style>#toplevel_page_flx-login .wp-menu-image{background:url(' . esc_url( FLXLG_URL . 'assets/icon.svg?ver=' . FLXLG_VERSION ) . ') center/20px 20px no-repeat}</style>';
	}

	public static function render(): void {
		if ( ! current_user_can( self::CAP ) ) {
			wp_die( esc_html__( 'Bu sayfayı açma yetkiniz yok.', 'flx-login' ), 403 );
		}
		if ( function_exists( 'flx_admin_screen_page' ) ) {
			flx_admin_screen_page();
		}
	}
}
