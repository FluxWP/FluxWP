<?php
/**
 * Kullanıcı profili / kullanıcı düzenleme ekranı (profile.php, user-edit.php): özet kartı + sekmeler + kartlar.
 *
 * WordPress çekirdek formu aynen kalır (alanlar, nonce, kaydetme); assets/js/profile.js bölümleri (h2) kartlara
 * sarar ve sekmelere dağıtır. JS yoksa klasik form olduğu gibi çalışır.
 *
 * Genişletme (diğer eklentiler / preset'ler):
 *  - filter `flxa_profile_tabs`    ( array $tabs, WP_User $user )  sekme ekle: id, label, icon, match (CSS seçiciler), title (başlık metni regex parçaları, isteğe bağlı), order
 *  - filter `flxa_profile_summary` ( array $chips, WP_User $user ) özet kartına rozet ekle: label, value, icon (isteğe bağlı)
 *  - Bölüm (h2 başlığı) bir sekmeye `data-flxa-tab="<id>"` ile ya da sekmenin `match` seçicisiyle bağlanır.
 *
 * @flx-lazy admin_enqueue_scripts, admin_body_class, wp_ajax_flxa_profile_layout, wp_ajax_flxa_change_login
 * @flx-lazy-order 20
 */

defined( 'ABSPATH' ) || exit;

add_action( 'admin_enqueue_scripts', 'flxa_profile_enqueue', 20 );
add_filter( 'admin_body_class', 'flxa_profile_body_class' );
add_action( 'wp_ajax_flxa_profile_layout', 'flxa_profile_layout_ajax' );
add_action( 'wp_ajax_flxa_change_login', 'flxa_change_login_ajax' );

/** Who may rename accounts: administrators who can edit that user (multisite: super admins only). */
function flxa_can_change_login( $user_id ) {
	return current_user_can( 'edit_users' ) && current_user_can( 'edit_user', $user_id ) && ( ! is_multisite() || is_super_admin() );
}

/**
 * 1.19.0: change a username (WordPress core never does). Admin only; sanitised, unique, written straight to
 * users.user_login. user_nicename and display_name stay as they are. Own account: the session is renewed.
 */
function flxa_change_login_ajax() {
	check_ajax_referer( 'flxa_change_login', 'nonce' );
	$id = absint( $_POST['user_id'] ?? 0 );
	if ( ! $id || ! flxa_can_change_login( $id ) ) {
		wp_send_json_error( array( 'message' => __( 'You are not allowed to change this username.', 'flx-admin' ) ), 403 );
	}
	$user = get_userdata( $id );
	$new  = sanitize_user( (string) wp_unslash( $_POST['login'] ?? '' ), true );
	if ( ! $user || '' === $new || ! validate_username( $new ) || mb_strlen( $new ) > 60 ) {
		wp_send_json_error( array( 'message' => __( 'This username is not valid.', 'flx-admin' ) ), 400 );
	}
	if ( $new === $user->user_login ) {
		wp_send_json_success( array( 'login' => $new ) );
	}
	$illegal = (array) apply_filters( 'illegal_user_logins', array() );
	if ( in_array( strtolower( $new ), array_map( 'strtolower', $illegal ), true ) ) {
		wp_send_json_error( array( 'message' => __( 'This username is not allowed.', 'flx-admin' ) ), 400 );
	}
	if ( username_exists( $new ) ) {
		wp_send_json_error( array( 'message' => __( 'This username is already taken.', 'flx-admin' ) ), 409 );
	}
	global $wpdb;
	$ok = $wpdb->update( $wpdb->users, array( 'user_login' => $new ), array( 'ID' => $id ) );
	if ( false === $ok ) {
		wp_send_json_error( array( 'message' => __( 'The username could not be saved.', 'flx-admin' ) ), 500 );
	}
	clean_user_cache( $user );
	if ( get_current_user_id() === $id ) {
		wp_set_auth_cookie( $id, true ); // The cookie carries the login name; renew it so the session stays open.
	}
	do_action( 'flxa_login_changed', $id, $user->user_login, $new );
	wp_send_json_success( array( 'login' => $new ) );
}

/**
 * 1.19.0: movable cards. The layout is kept per viewer (user meta `flxa_profile_layout`):
 * tab id => array( column 1 ids, column 2 ids, column 3 ids ). It applies to every profile the viewer opens.
 */
function flxa_profile_layout_get() {
	$all = get_user_meta( get_current_user_id(), 'flxa_profile_layout', true );
	return is_array( $all ) ? $all : array();
}

/** Save (or, with no columns, reset) the card layout of one tab. */
function flxa_profile_layout_ajax() {
	check_ajax_referer( 'flxa_profile_layout', 'nonce' );
	if ( ! is_user_logged_in() ) {
		wp_send_json_error( null, 403 );
	}
	$tab = sanitize_key( wp_unslash( $_POST['tab'] ?? '' ) );
	if ( '' === $tab ) {
		wp_send_json_error( null, 400 );
	}
	$raw  = json_decode( (string) wp_unslash( $_POST['cols'] ?? '[]' ), true );
	$cols = array();
	foreach ( array_slice( is_array( $raw ) ? $raw : array(), 0, 3 ) as $col ) {
		$ids = array();
		foreach ( array_slice( is_array( $col ) ? $col : array(), 0, 40 ) as $id ) {
			$id = substr( (string) preg_replace( '/[^a-zA-Z0-9_-]/', '', (string) $id ), 0, 80 );
			if ( '' !== $id ) {
				$ids[] = $id;
			}
		}
		$cols[] = array_values( array_unique( $ids ) );
	}
	$all = flxa_profile_layout_get();
	if ( array_filter( $cols ) ) {
		$all[ $tab ] = $cols;
	} else {
		unset( $all[ $tab ] );
	}
	update_user_meta( get_current_user_id(), 'flxa_profile_layout', array_slice( $all, -12, null, true ) );
	wp_send_json_success();
}

/** Form JS ile düzenlenene kadar gizli kalır (eski düzen bir an görünüp değişmesin); 2 sn sonra CSS yine açar. */
function flxa_profile_body_class( $classes ) {
	if ( flxa_shell_on() && flxa_profile_user() ) {
		$classes .= ' flxa-pf-pending';
	}
	return $classes;
}

/** Bu istek profil / kullanıcı düzenleme ekranı mı, hangi kullanıcı. */
function flxa_profile_user() {
	global $pagenow;
	if ( ! in_array( $pagenow, array( 'profile.php', 'user-edit.php' ), true ) ) {
		return null;
	}
	$id = 'profile.php' === $pagenow ? get_current_user_id() : absint( $_GET['user_id'] ?? 0 ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	if ( ! $id || ! current_user_can( 'edit_user', $id ) ) {
		return null;
	}
	$user = get_userdata( $id );
	return $user ? $user : null;
}

function flxa_profile_tabs_default() {
	return array(
		array(
			'id'    => 'general',
			'label' => __( 'General', 'flx-admin' ),
			'icon'  => 'users',
			'order' => 10,
			'match' => array( '#user_login', '#first_name', '#last_name', '#nickname', '#display_name', '#email', '#url', '#description', '#flxr-phone', 'input[readonly].large-text.code', '.user-profile-picture' ),
		),
		array(
			'id'    => 'preferences',
			'label' => __( 'Preferences', 'flx-admin' ),
			'icon'  => 'swatch',
			'order' => 20,
			'match' => array( '#admin_color', '#locale', '#rich_editing', '#syntax_highlighting', '#admin_bar_front', '.user-comment-shortcuts-wrap', '.user-language-wrap', '.show-admin-bar' ),
		),
		array(
			'id'    => 'addresses',
			'label' => __( 'Addresses', 'flx-admin' ),
			'icon'  => 'bag',
			'order' => 25,
			'match' => array( '#billing_first_name', '#shipping_first_name', '#billing_address_1', '#shipping_address_1' ), // WooCommerce müşteri adresleri.
		),
		array(
			'id'    => 'security',
			'label' => __( 'Security', 'flx-admin' ),
			'icon'  => 'shield',
			'order' => 30,
			'match' => array( '.user-pass1-wrap', '#generate-reset-link', '.user-sessions-wrap', '#application-passwords-section' ),
			// Kimliği olmayan hesap bölümleri (WooCommerce e-posta onayı, Site Kit / Flux Mail Google girişi): başlık metniyle.
			'title' => array( 'google', 'verif', 'confirm', 'onay', 'doğrula', 'sign-?in', 'giriş' ),
		),
		array(
			'id'    => 'staff',
			'label' => __( 'Staff', 'flx-admin' ),
			'icon'  => 'users',
			'order' => 40,
			'match' => array(), // Boş: yalnız eklentiler bölüm bağlarsa görünür (data-flxa-tab="staff").
		),
		array(
			'id'    => 'other',
			'label' => __( 'Other', 'flx-admin' ),
			'icon'  => 'more',
			'order' => 90,
			'match' => array(), // Hiçbir sekmeye uymayan bölümler.
		),
	);
}

function flxa_profile_enqueue() {
	if ( ! flxa_shell_on() ) {
		return;
	}
	$user = flxa_profile_user();
	if ( ! $user ) {
		return;
	}
	wp_enqueue_style( 'flxa-profile', FLXA_URL . 'assets/css/profile.css', array( 'flxa-admin' ), FLXA_VERSION );
	wp_enqueue_script( 'flxa-profile', FLXA_URL . 'assets/js/profile.js', array( 'flxa-admin' ), FLXA_VERSION, true );

	$tabs = (array) apply_filters( 'flxa_profile_tabs', flxa_profile_tabs_default(), $user );
	usort(
		$tabs,
		static function ( $a, $b ) {
			return (int) ( $a['order'] ?? 50 ) <=> (int) ( $b['order'] ?? 50 );
		}
	);
	$out = array();
	foreach ( $tabs as $t ) {
		if ( empty( $t['id'] ) || empty( $t['label'] ) ) {
			continue;
		}
		$out[] = array(
			'id'    => sanitize_key( $t['id'] ),
			'label' => wp_strip_all_tags( $t['label'] ),
			'icon'  => flxa_icon( (string) ( $t['icon'] ?? 'dot' ), 16 ),
			'match' => array_values( array_filter( array_map( 'strval', (array) ( $t['match'] ?? array() ) ) ) ),
			'title' => array_values( array_filter( array_map( 'strval', (array) ( $t['title'] ?? array() ) ) ) ),
		);
	}

	$roles = array();
	foreach ( (array) $user->roles as $r ) {
		$roles[] = translate_user_role( wp_roles()->role_names[ $r ] ?? $r );
	}
	$chips = array();
	$chips[] = array(
		'label' => __( 'Email', 'flx-admin' ),
		'value' => $user->user_email,
		'icon'  => 'mail',
	);
	$phone = (string) get_user_meta( $user->ID, 'flx_phone', true ); // Flux Roles WhatsApp numarası.
	if ( '' === $phone ) {
		$phone = (string) get_user_meta( $user->ID, 'billing_phone', true );
	} elseif ( preg_match( '/^\d{8,15}$/', $phone ) ) {
		$phone = '+' . $phone;
	}
	if ( '' !== $phone ) {
		$chips[] = array(
			'label' => __( 'Phone', 'flx-admin' ),
			'value' => $phone,
			'icon'  => 'chat',
		);
	}
	if ( $user->user_registered ) {
		$chips[] = array(
			'label' => __( 'Member since', 'flx-admin' ),
			'value' => mysql2date( get_option( 'date_format' ), $user->user_registered ),
			'icon'  => 'calendar',
		);
	}
	$chips = (array) apply_filters( 'flxa_profile_summary', $chips, $user );
	$list  = array();
	foreach ( $chips as $c ) {
		if ( empty( $c['value'] ) ) {
			continue;
		}
		$list[] = array(
			'label' => wp_strip_all_tags( (string) ( $c['label'] ?? '' ) ),
			'value' => wp_strip_all_tags( (string) $c['value'] ),
			'icon'  => flxa_icon( (string) ( $c['icon'] ?? 'dot' ), 14 ),
		);
	}

	wp_localize_script(
		'flxa-profile',
		'FLXA_PROFILE',
		array(
			'avatar' => flxa_avatar_state( $user ),
			'tabs'   => $out,
			'chips'  => $list,
			'layout' => (object) flxa_profile_layout_get(),
			'ajax'   => admin_url( 'admin-ajax.php' ),
			'lnonce' => wp_create_nonce( 'flxa_profile_layout' ),
			'rename' => flxa_can_change_login( $user->ID ) ? array(
				'nonce' => wp_create_nonce( 'flxa_change_login' ),
				'id'    => $user->ID,
				'self'  => get_current_user_id() === $user->ID,
			) : null,
			'user'   => array(
				'name'   => $user->display_name,
				'login'  => $user->user_login,
				'roles'  => $roles,
				'self'   => get_current_user_id() === $user->ID,
			),
			'i18n'   => array(
				'tabs'     => __( 'Profile sections', 'flx-admin' ),
				'you'      => __( 'You', 'flx-admin' ),
				'changePhoto' => __( 'Change photo', 'flx-admin' ),
				'removePhoto' => __( 'Remove photo', 'flx-admin' ),
				'removeTitle' => __( 'Remove profile photo?', 'flx-admin' ),
				'removeText'  => __( 'The automatic avatar with initials will be shown instead.', 'flx-admin' ),
				'remove'      => __( 'Remove', 'flx-admin' ),
				'styleAvatar' => __( 'Avatar colour and text', 'flx-admin' ),
				'avatarText'  => __( 'Text (up to 3 characters)', 'flx-admin' ),
				'avatarColor' => __( 'Colour', 'flx-admin' ),
				'customColor' => __( 'Custom colour', 'flx-admin' ),
				'save'        => __( 'Save', 'flx-admin' ),
				'reset'       => __( 'Automatic', 'flx-admin' ),
				'failed'      => __( 'The photo could not be uploaded.', 'flx-admin' ),
				'drag'        => __( 'Drag to move', 'flx-admin' ),
				'up'          => __( 'Move up', 'flx-admin' ),
				'down'        => __( 'Move down', 'flx-admin' ),
				'card'        => __( 'Card: %s', 'flx-admin' ),
				'resetLayout' => __( 'Default layout', 'flx-admin' ),
				'layoutFail'  => __( 'The layout could not be saved.', 'flx-admin' ),
				'rename'      => __( 'Change', 'flx-admin' ),
				'renameCancel' => __( 'Cancel', 'flx-admin' ),
				'renameTitle' => __( 'Change username?', 'flx-admin' ),
				'renameText'  => __( 'The username is what this person signs in with. Their display name and profile address do not change.', 'flx-admin' ),
				'renameSelf'  => __( 'This is your own account: you stay signed in, but next time sign in with the new username.', 'flx-admin' ),
				'renameFail'  => __( 'The username could not be saved.', 'flx-admin' ),
			),
		)
	);
}
