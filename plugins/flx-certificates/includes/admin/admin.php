<?php
defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/flux-ui.php';
require_once __DIR__ . '/export.php';

add_action( 'admin_menu', 'flxs_admin_menu' );

function flxs_admin_menu() {
	$cap_use = flxs_can_manage() ? 'flxs_manage' : 'flxs_use';
	add_menu_page( __( 'Certificates', 'flx-certificates' ), __( 'Certificates', 'flx-certificates' ), $cap_use, 'flxs', 'flxs_screen_page', 'none', 26 );
	add_submenu_page( 'flxs', __( 'All Certificates', 'flx-certificates' ), __( 'All Certificates', 'flx-certificates' ), $cap_use, 'flxs', 'flxs_screen_page' );
	if ( flxs_can_dashboard() ) {
		add_submenu_page( 'flxs', __( 'Dashboard', 'flx-certificates' ), __( 'Dashboard', 'flx-certificates' ), flxs_can_manage() ? 'flxs_manage' : 'flxs_dashboard', 'flxs-dashboard', 'flxs_screen_page', 0 );
	}
	// 2.0.2: with Flux CRM the events live in CRM › Events; no Events item here (the old address redirects there).
	if ( function_exists( 'flxcrm_events_url' ) ) {
		add_submenu_page( 'options.php', __( 'Events', 'flx-certificates' ), __( 'Events', 'flx-certificates' ), 'flxs_manage', 'flxs-etkinlikler', '__return_null' );
	} else {
		add_submenu_page( 'flxs', __( 'Events', 'flx-certificates' ), __( 'Events', 'flx-certificates' ), 'flxs_manage', 'flxs-etkinlikler', 'flxs_screen_page', 1 );
	}
	add_submenu_page( 'flxs', __( 'New certificate', 'flx-certificates' ), __( 'New certificate', 'flx-certificates' ), $cap_use, 'flxs-yeni', 'flxs_screen_page' );
	add_submenu_page( 'flxs', __( 'People', 'flx-certificates' ), __( 'People', 'flx-certificates' ), $cap_use, 'flxs-kisiler', 'flxs_screen_page' );
	add_submenu_page( 'flxs', __( 'Send queue', 'flx-certificates' ), __( 'Send queue', 'flx-certificates' ), $cap_use, 'flxs-kuyruk', 'flxs_screen_page' );
	if ( flxs_can_bulk() ) {
		add_submenu_page( 'flxs', __( 'Bulk send', 'flx-certificates' ), __( 'Bulk send', 'flx-certificates' ), $cap_use, 'flxs-toplu', 'flxs_screen_page' );
	}
	add_submenu_page( 'flxs', __( 'Templates', 'flx-certificates' ), __( 'Templates', 'flx-certificates' ), 'flxs_manage', 'flxs-sablonlar', 'flxs_screen_page' );
	// Sağlayıcılar ekranı kaldırıldı (v1.3.0): WhatsApp/SMS/e-posta ayarları Flux Mail'de; eski adres (gizli sayfa) oraya yönlenir.
	$old = add_submenu_page( 'options.php', __( 'Providers', 'flx-certificates' ), __( 'Providers', 'flx-certificates' ), 'flxs_manage', 'flxs-saglayicilar', '__return_null' );
	add_action(
		'load-' . $old,
		function () {
			wp_safe_redirect( flxs_iletisim_active() ? admin_url( 'admin.php?page=flxi-baglantilar' ) : admin_url( 'admin.php?page=flxs-sistem' ) );
			exit;
		}
	);
	add_submenu_page( 'flxs', __( 'Logs', 'flx-certificates' ), __( 'Logs', 'flx-certificates' ), 'flxs_manage', 'flxs-kayitlar', 'flxs_screen_page' );
	add_submenu_page( 'flxs', __( 'Certificate settings', 'flx-certificates' ), __( 'Settings', 'flx-certificates' ), 'flxs_manage', 'flxs-ayarlar', 'flxs_screen_page' );
	add_submenu_page( 'flxs', __( 'System check', 'flx-certificates' ), __( 'System check', 'flx-certificates' ), 'flxs_manage', 'flxs-sistem', 'flxs_screen_page' );
}

/* Menü ikonu: renkli FluxWP logosu (WordPress menü ikonlarını tek renge boyadığı için CSS ile) */
add_action(
	'admin_head',
	function () {
		echo '<style>#toplevel_page_flxs .wp-menu-image{background:url(' . esc_url( FLXS_URL . 'assets/icon.svg' ) . ') center/20px 20px no-repeat}#toplevel_page_flxs .wp-menu-image:before{content:none}</style>';
	}
);

/* Personel: Başlangıç yerine sertifika ekranı; üst çubukta hızlı "Yeni sertifika" */
add_action(
	'admin_init',
	function () {
		global $pagenow;
		if ( 'index.php' === $pagenow && current_user_can( 'flxs_use' ) && ! current_user_can( 'edit_posts' ) && ! wp_doing_ajax() ) {
			wp_safe_redirect( admin_url( 'admin.php?page=flxs-yeni' ) );
			exit;
		}
	}
);

add_action(
	'admin_bar_menu',
	function ( $bar ) {
		if ( ! is_user_logged_in() || ! flxs_can_use() ) {
			return;
		}
		$bar->add_node(
			array(
				'id'    => 'flxs-new',
				'title' => '<span class="ab-icon dashicons dashicons-awards" style="top:2px"></span><span class="ab-label">' . esc_html__( 'Certificate', 'flx-certificates' ) . '</span>',
				'href'  => admin_url( 'admin.php?page=flxs-yeni' ),
			)
		);
	},
	80
);

/* The pages are one React screen with the classic markup: it brings its own script, this is the style sheet. */
add_action( 'admin_enqueue_scripts', 'flxs_admin_assets' );

function flxs_admin_assets() {
	$page = isset( $_GET['page'] ) ? sanitize_key( $_GET['page'] ) : ''; // phpcs:ignore
	if ( 0 === strpos( $page, 'flxs' ) ) {
		wp_enqueue_style( 'flxs-admin', FLXS_URL . 'assets/css/admin.css', array(), FLXS_VERSION );
	}
}

function flxs_redirect( $page, $args = array() ) {
	wp_safe_redirect( add_query_arg( array_merge( array( 'page' => $page ), $args ), admin_url( 'admin.php' ) ) );
	exit;
}

function flxs_get_param( $key, $default = '' ) {
	return isset( $_GET[ $key ] ) ? sanitize_text_field( wp_unslash( $_GET[ $key ] ) ) : $default; // phpcs:ignore
}
