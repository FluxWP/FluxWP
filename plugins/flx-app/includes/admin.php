<?php
/**
 * Sol menüde "Uygulama" (yöneticiler): ortak React ekranı (includes/flux-ui.php); klasik PHP sayfası yoktur. Ekranların
 * okuduğu kataloglar admin-catalogs.php'de.
 *
 * 0.11.0: "Uygulama erişimi" ayrı sayfa değil, kullanıcının profilinde bir sekme (includes/profile-tab.php). Eski adres
 * (users.php?page=flx-app) profile.php#app'e yönlenir.
 *
 * @flx-lazy admin_menu
 * @flx-lazy-order 28
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	function () {
		$pages = array(
			add_menu_page( __( 'Application', 'flx-app' ), __( 'Application', 'flx-app' ), 'manage_options', 'flxapp-settings', 'flxapp_render_settings_page', 'dashicons-smartphone', 72 ) => 'flxapp-settings',
		);
		foreach ( $pages as $hook => $page ) {
			add_action(
				'admin_print_styles-' . $hook,
				function () use ( $page ) {
					if ( flxapp_flux_available() ) {
						flxapp_flux_assets( $page );
					}
				}
			);
		}
	}
);

/* Old App access page (links in e-mails, bookmarks, the app's OAuth screen) → the profile tab. */
add_action(
	'admin_menu', // Before WordPress's "page does not exist" check (wp-admin/menu.php), which would stop the request.
	static function () {
		global $pagenow;
		if ( 'users.php' === $pagenow && 'flx-app' === sanitize_key( wp_unslash( $_GET['page'] ?? '' ) ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			wp_safe_redirect( flxapp_access_url() );
			exit;
		}
	},
	0
);

/** Application (administrators). */
function flxapp_render_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'You are not allowed to do this.', 'flx-app' ), 403 );
	}
	flxapp_flux_root();
}
