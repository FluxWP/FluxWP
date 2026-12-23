<?php
/**
 * Yönetim menüsü. Ekranlar React'tir (flux-ui.php).
 *
 * @flx-lazy admin_menu, admin_page_access_denied, admin_head
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/flux-ui.php';

add_action(
	'admin_menu',
	function () {
		$cap = current_user_can( 'manage_options' ) ? 'manage_options' : 'flxi_manage';
		// Posta kutusu her gün açılan bir ekran: WordPress'teki Yorumlar gibi sol menüde ayrı ana öğe.
		$unread = flxi_mailbox_enabled() ? flxi_mailbox_unread_count() + flxi_drafts_count( 'review' ) : 0;
		add_menu_page( __( 'Mailbox', 'flx-mail' ), __( 'Mailbox', 'flx-mail' ) . ( $unread ? ' <span class="awaiting-mod">' . (int) $unread . '</span>' : '' ), $cap, 'flxi-posta', 'flxi_screen_page', 'dashicons-email-alt', 26 );
		add_menu_page( __( 'Communication', 'flx-mail' ), __( 'Communication', 'flx-mail' ), $cap, 'flxi', 'flxi_screen_page', 'none', 58 );
		add_submenu_page( 'flxi', __( 'Email templates', 'flx-mail' ), __( 'Emails', 'flx-mail' ), $cap, 'flxi', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Send', 'flx-mail' ), __( 'Send', 'flx-mail' ), $cap, 'flxi-gonder', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Delivery queue', 'flx-mail' ), __( 'Queue', 'flx-mail' ), $cap, 'flxi-kuyruk', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Log', 'flx-mail' ), __( 'Log', 'flx-mail' ), $cap, 'flxi-kayitlar', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Blocklist', 'flx-mail' ), __( 'Blocklist', 'flx-mail' ), $cap, 'flxi-kara-liste', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'WhatsApp and SMS connections', 'flx-mail' ), __( 'Connections', 'flx-mail' ), $cap, 'flxi-baglantilar', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Communication settings', 'flx-mail' ), __( 'Settings', 'flx-mail' ), $cap, 'flxi-ayarlar', 'flxi_screen_page' );
		if ( ! flxi_system_moved() ) {
			add_submenu_page( 'flxi', __( 'System check', 'flx-mail' ), __( 'System check', 'flx-mail' ), $cap, 'flxi-sistem', 'flxi_screen_page' );
		}
	}
);

// Eski adres (yer imi, bildirim linki) Performans'taki ekrana gider. Sayfa kayıtlı olmadığından WordPress
// erişim reddinden hemen önce (admin_page_access_denied) yönlendirilir.
add_action(
	'admin_page_access_denied',
	function () {
		if ( flxi_system_moved() && 'flxi-sistem' === ( $_GET['page'] ?? '' ) ) { // phpcs:ignore
			wp_safe_redirect( flxp_system_checks_url() );
			exit;
		}
	}
);

/** Renkli menü ikonu (WordPress menü ikonlarını tek renge boyadığı için CSS ile). */
add_action(
	'admin_head',
	function () {
		echo '<style>#toplevel_page_flxi .wp-menu-image{background:url(' . esc_url( FLXI_URL . 'assets/icon.svg' ) . ') center/20px 20px no-repeat}</style>';
	}
);
