<?php
/**
 * Kullanıcılar › Tüm kullanıcılar (1.9.0, flx-users) ve Kullanıcılar › Roller (flx-roles). İki sayfa da FluxWP
 * uygulamasıyla aynı React ekranını açar (assets/flux/, tools/fluxapp/embed-sync.sh flx-admin; veri GraphQL'den).
 * Klasik PHP sayfası yoktur; ekran açılamazsa Flux GraphQL "yüklenemedi" uyarısını gösterir.
 *
 * Tüm kullanıcılar: WordPress'in users.php listesi ve user-new.php formu yöneticide bu ekrana yönlenir (tek tablo, tek
 * "Kullanıcı ekle" penceresi). users.php'nin işlemleri (silme onayı vb.) ve yönetici olmayanlar WordPress'te kalır;
 * ekran açılamıyorsa (GraphQL yok, paket eksik) WordPress'in kendi sayfaları açılır.
 *
 * @flx-lazy load-users.php, load-user-new.php, admin_menu, admin_enqueue_scripts
 * @flx-lazy-order 35
 */

defined( 'ABSPATH' ) || exit;

function flxr_admin_url__lazy( $args = array() ) {
	return add_query_arg( $args, admin_url( 'users.php?page=flx-roles' ) );
}

/** Users screen address (page=flx-users). */
function flxr_users_url( $args = array() ) {
	return add_query_arg( $args, admin_url( 'users.php?page=flx-users' ) );
}

/** May this request use the Users screen instead of WordPress's list (administrator, screen can open)? */
function flxr_users_screen_on(): bool {
	return current_user_can( 'manage_options' ) && function_exists( 'flx_admin_screen_usable' ) && flx_admin_screen_usable( 'flx-users' );
}

/* users.php without an action → the Users screen (search and role filter carried over). */
add_action(
	'load-users.php',
	static function () {
		// phpcs:disable WordPress.Security.NonceVerification
		if ( isset( $_REQUEST['page'] ) || 'GET' !== ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) || ! flxr_users_screen_on() ) {
			return;
		}
		foreach ( array( 'action', 'action2' ) as $k ) {
			$a = sanitize_key( wp_unslash( $_REQUEST[ $k ] ?? '' ) );
			if ( '' !== $a && '-1' !== $a ) {
				return; // WordPress's own steps (delete confirmation, bulk) stay.
			}
		}
		$args = array();
		if ( isset( $_GET['s'] ) && '' !== trim( (string) wp_unslash( $_GET['s'] ) ) ) {
			$args['s'] = rawurlencode( sanitize_text_field( wp_unslash( $_GET['s'] ) ) );
		}
		if ( isset( $_GET['role'] ) ) {
			$args['role'] = sanitize_key( wp_unslash( $_GET['role'] ) );
		}
		if ( isset( $_GET['update'] ) ) {
			$args['update'] = sanitize_key( wp_unslash( $_GET['update'] ) ); // del, add … → notice on the screen.
		}
		// phpcs:enable
		wp_safe_redirect( flxr_users_url( $args ) );
		exit;
	}
);

/* user-new.php → the shared "Add user" window on the Users screen (multisite keeps WordPress's page: invite flow). */
add_action(
	'load-user-new.php',
	static function () {
		if ( is_multisite() || 'GET' !== ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) || ! flxr_users_screen_on() ) {
			return;
		}
		wp_safe_redirect( flxr_users_url( array( 'new' => 1 ) ) );
		exit;
	}
);

add_action(
	'admin_menu',
	function () {
		add_users_page( __( 'Roles', 'flx-roles' ), __( 'Roles', 'flx-roles' ), 'manage_options', 'flx-roles', 'flxr_render_page' );
		if ( ! function_exists( 'flx_admin_screen' ) ) {
			return;
		}
		flx_admin_screen(
			'flx-users',
			array(
				'module'       => 'flxr-users',
				'assets_dir'   => FLXA_DIR . 'assets/flux/',
				'assets_url'   => FLXA_URL . 'assets/flux/',
				'version'      => FLXR_VERSION,
				'options'      => 'flxr_screen_options',
				'needs'        => function_exists( 'flx_phone_enqueue' ) ? array( 'flxPhone' ) : array(),
				'late'         => true, // The number field is in the user window: the list opens without waiting for it.
				'styles'       => function_exists( 'flx_phone_url' ) ? array( flx_phone_url( 'phone.css' ) ) : array(),
				'container_id' => 'flxr-users-app',
				'wrap_class'   => 'flxr-wrap',
				'preload'      => static function ( array $query ) {
					return array( array( 'FlxUsersScreen', flxr_users_preload_vars( $query ) ) );
				},
			)
		);
		// The Users screen takes the place of WordPress's "All Users" item (same position, same name).
		add_users_page( __( 'Users', 'flx-roles' ), __( 'All users', 'flx-roles' ), 'manage_options', 'flx-users', 'flxr_render_users_page', 0 );
		// First item of the menu, so the top-level "Users" link opens it too; WordPress's list item goes.
		remove_submenu_page( 'users.php', flxr_users_screen_on() ? 'users.php' : 'flx-users' );
		flx_admin_screen(
			'flx-roles',
			array(
				'module'     => 'flxr-roles',
				'assets_dir' => FLXA_DIR . 'assets/flux/',
				'assets_url' => FLXA_URL . 'assets/flux/',
				'version'    => FLXR_VERSION,
				'options'      => 'flxr_screen_options',
				'container_id' => 'flxr-app',
				'wrap_class'   => 'flxr-wrap',
				'preload'      => array( array( 'FlxRolesScreen', array( 'members' => 0 ) ) ),
			)
		);
		add_users_page( __( 'Two-step verification', 'flx-roles' ), __( 'Two-step verification', 'flx-roles' ), 'manage_options', 'flx-security', 'flxr_render_page' );
		flx_admin_screen(
			'flx-security',
			array(
				'module'       => 'flxr-security',
				'assets_dir'   => FLXA_DIR . 'assets/flux/',
				'assets_url'   => FLXA_URL . 'assets/flux/',
				'version'      => FLXR_VERSION,
				'options'      => 'flxr_screen_options',
				'container_id' => 'flxr-security-app',
				'wrap_class'   => 'flxr-wrap',
				'preload'      => array( array( 'FlxSecurityScreen', array() ) ),
			)
		);
	}
);

/** Mount options of both screens. */
function flxr_screen_options() {
	$accent = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
	return array(
		'colors' => array(
			'primary'         => $accent,
			'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
		),
	);
}

/**
 * The direct request has filters. Menu destinations start with an empty query.
 *
 * @param array<string,string> $query Sanitized screen arguments.
 */
function flxr_users_preload_vars( array $query = array() ): array {
	$s      = trim( $query['s'] ?? '' );
	$role   = sanitize_key( $query['role'] ?? '' );
	$status = $query['status'] ?? '';
	return array(
		'search'  => '' !== $s ? $s : null,
		'role'    => '' !== $role ? $role : null,
		'status'  => in_array( $status, array( 'active', 'inactive' ), true ) ? $status : null,
		'org'     => null,
		'orderby' => 'name',
		'order'   => 'ASC',
		'first'   => 20,
		'after'   => null,
	);
}

/* The user form uses the shared phone field (country code + validation). */
add_action(
	'admin_enqueue_scripts',
	static function () {
		$page = sanitize_key( wp_unslash( $_GET['page'] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification
		if ( in_array( $page, array( 'flx-users', 'flx-roles' ), true ) && function_exists( 'flx_phone_enqueue' ) ) {
			flx_phone_enqueue();
		}
	}
);

function flxr_render_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'You are not allowed to do this.', 'flx-roles' ), 403 );
	}
	flx_admin_screen_page();
}

function flxr_render_users_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'You are not allowed to do this.', 'flx-roles' ), 403 );
	}
	flx_admin_screen_page();
}
