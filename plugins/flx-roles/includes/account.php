<?php
/**
 * Access settings of an account (1.10.0), next to Active / Inactive (status.php):
 *
 *  - WordPress panel (wp-admin): a role permission (flx_panel_access, Roles and access › General) with a per-user
 *    override. Without it the user still signs in to their own account (WooCommerce My account / the site) and the
 *    app, but wp-admin sends them to their account. Administrators always have it. Pages the Flux App opens in its
 *    web view (an app session) are not panel use and stay open.
 *  - App (Flux App): a role permission (flx_app_access) with a per-user override. Without it the app cannot sign in
 *    (password, code) and existing app sessions end.
 *  - Temporary password: an administrator sets a password (even a simple one like 123456) and the user must choose
 *    their own at the next sign-in, on the site or in the app. The sign-in details or a reset link can be sent by
 *    WhatsApp or e-mail.
 *
 * Users without a FluxWP role (customers …) are not affected unless a per-user override is set.
 *
 * API: flxr_panel_allowed( $user ), flxr_app_allowed( $user ), flxr_access_override( $id, 'panel'|'app' ),
 *      flxr_set_access( $id, 'panel'|'app', 'on'|'off'|'' ), flxr_set_temp_password( $id, $password ),
 *      flxr_send_login( $id, 'whatsapp'|'email', $password = '' ), flxr_must_change_password( $id ).
 *
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

const FLXR_PANEL_CAP     = 'flx_panel_access';
const FLXR_APP_CAP       = 'flx_app_access';
const FLXR_PANEL_KEY     = 'flx_panel_access'; // Per-user override: 'on' | 'off'; absent = the role decides.
const FLXR_APP_KEY       = 'flx_app_access';
const FLXR_PW_CHANGE_KEY = 'flx_pw_change';    // Unix time a temporary password was set; must be changed.

/* ------------------------------------------------------------------ reading */

/** Per-user override of panel or app access: 'on', 'off' or '' (the role decides). */
function flxr_access_override( $user_id, string $which ): string {
	$v = (string) get_user_meta( (int) $user_id, 'app' === $which ? FLXR_APP_KEY : FLXR_PANEL_KEY, true );
	return in_array( $v, array( 'on', 'off' ), true ) ? $v : '';
}

/** Can the user open wp-admin? */
function flxr_panel_allowed( $user = null ): bool {
	$user = $user instanceof WP_User ? $user : ( $user ? get_userdata( (int) $user ) : wp_get_current_user() );
	if ( ! $user instanceof WP_User || ! $user->exists() ) {
		return true;
	}
	if ( in_array( 'administrator', (array) $user->roles, true ) || $user->has_cap( 'manage_options' ) || ( is_multisite() && is_super_admin( $user->ID ) ) ) {
		return true;
	}
	if ( '' === flxr_user_role( $user ) && '' === flxr_access_override( $user->ID, 'panel' ) ) {
		return true; // Not a FluxWP user: WordPress / WooCommerce decide as before.
	}
	return $user->has_cap( FLXR_PANEL_CAP );
}

/** Can the user use the Flux App? */
function flxr_app_allowed( $user = null ): bool {
	$user = $user instanceof WP_User ? $user : ( $user ? get_userdata( (int) $user ) : wp_get_current_user() );
	if ( ! $user instanceof WP_User || ! $user->exists() ) {
		return true;
	}
	if ( '' === flxr_user_role( $user ) && '' === flxr_access_override( $user->ID, 'app' ) ) {
		return true; // Customers and other users sign in to the app as before.
	}
	return $user->has_cap( FLXR_APP_CAP );
}

/**
 * Access as the Users screen shows it, without the inactive state hiding it: what the role gives, the per-user
 * override and the result.
 *
 * @return array{default: bool, override: string, effective: bool, fixed: bool}
 */
function flxr_access_state( WP_User $u, string $which ): array {
	$cap   = 'app' === $which ? FLXR_APP_CAP : FLXR_PANEL_CAP;
	$fixed = 'panel' === $which && ( in_array( 'administrator', (array) $u->roles, true ) || ( is_multisite() && is_super_admin( $u->ID ) ) );
	$def   = true;
	if ( ! $fixed && '' !== flxr_user_role( $u ) ) {
		$def = false;
		foreach ( (array) $u->roles as $rk ) {
			$r = get_role( $rk );
			if ( $r && $r->has_cap( $cap ) ) {
				$def = true;
				break;
			}
		}
	}
	$o = $fixed ? '' : flxr_access_override( $u->ID, $which );
	return array(
		'default'   => $def,
		'override'  => $o,
		'effective' => '' === $o ? $def : 'on' === $o,
		'fixed'     => $fixed,
	);
}

/** Must the user choose a new password before going on? */
function flxr_must_change_password( $user_id ): bool {
	return (int) get_user_meta( (int) $user_id, FLXR_PW_CHANGE_KEY, true ) > 0;
}

/* Per-user overrides win over the role. */
add_filter(
	'user_has_cap',
	static function ( $allcaps, $caps, $args, $user ) {
		if ( ! $user instanceof WP_User || ! $user->ID ) {
			return $allcaps;
		}
		foreach ( array( 'panel' => FLXR_PANEL_CAP, 'app' => FLXR_APP_CAP ) as $which => $cap ) {
			$o = flxr_access_override( $user->ID, $which );
			if ( 'on' === $o ) {
				$allcaps[ $cap ] = true;
			} elseif ( 'off' === $o ) {
				$allcaps[ $cap ] = false;
			}
		}
		return $allcaps;
	},
	20,
	4
);

/* ------------------------------------------------------------------ changing */

/**
 * Why the signed-in user may not change this account's access or password; '' when they may.
 */
function flxr_access_blocker( WP_User $u ): string {
	if ( ! current_user_can( 'edit_user', $u->ID ) || ! current_user_can( 'promote_user', $u->ID ) ) {
		return __( 'You are not allowed to change this user.', 'flx-roles' );
	}
	return '';
}

/**
 * Sets panel or app access of a user: 'on', 'off' or '' (as the role says). Turning the app off ends app sessions.
 *
 * @return true|WP_Error
 */
function flxr_set_access( $user_id, string $which, string $value ) {
	$u = get_userdata( (int) $user_id );
	if ( ! $u instanceof WP_User ) {
		return new WP_Error( 'flxr_not_found', __( 'User not found.', 'flx-roles' ), array( 'status' => 404 ) );
	}
	$which = 'app' === $which ? 'app' : 'panel';
	$value = in_array( $value, array( 'on', 'off' ), true ) ? $value : '';
	$why   = flxr_access_blocker( $u );
	if ( '' === $why && 'panel' === $which && 'off' === $value && ( in_array( 'administrator', (array) $u->roles, true ) || user_can( $u, 'manage_options' ) ) ) {
		$why = __( 'An administrator always has panel access.', 'flx-roles' );
	}
	if ( '' !== $why ) {
		return new WP_Error( 'flxr_access', $why, array( 'status' => 403 ) );
	}
	if ( flxr_access_override( $u->ID, $which ) === $value ) {
		return true;
	}
	$key = 'app' === $which ? FLXR_APP_KEY : FLXR_PANEL_KEY;
	if ( '' === $value ) {
		delete_user_meta( $u->ID, $key );
	} else {
		update_user_meta( $u->ID, $key, $value );
	}
	clean_user_cache( $u->ID );
	$u = get_userdata( $u->ID );
	if ( 'app' === $which && $u instanceof WP_User && ! flxr_app_allowed( $u ) && function_exists( 'flxapp_revoke_user' ) ) {
		flxapp_revoke_user( $u->ID ); // Tokens and the app's web view sessions.
	}
	if ( class_exists( 'FLXR_Roles_Service' ) ) {
		FLXR_Roles_Service::users_changed();
	}
	do_action( 'flx_user_access_changed', (int) $user_id, $which, $value, get_current_user_id() );
	return true;
}

/**
 * Sets a temporary password: every session ends and the user must choose a new one at the next sign-in.
 *
 * @return true|WP_Error
 */
function flxr_set_temp_password( $user_id, string $password ) {
	$u = get_userdata( (int) $user_id );
	if ( ! $u instanceof WP_User ) {
		return new WP_Error( 'flxr_not_found', __( 'User not found.', 'flx-roles' ), array( 'status' => 404 ) );
	}
	$why = get_current_user_id() === (int) $u->ID ? __( 'Change your own password on your profile.', 'flx-roles' ) : flxr_access_blocker( $u );
	if ( '' !== $why ) {
		return new WP_Error( 'flxr_password', $why, array( 'status' => 403 ) );
	}
	$password = trim( $password );
	if ( strlen( $password ) < 4 || false !== strpos( $password, '\\' ) ) {
		return new WP_Error( 'flxr_password', __( 'The temporary password must be at least 4 characters (no backslash).', 'flx-roles' ), array( 'status' => 400 ) );
	}
	wp_set_password( $password, $u->ID ); // Ends every session too (the auth cookie carries the password hash).
	if ( class_exists( 'WP_Session_Tokens' ) ) {
		WP_Session_Tokens::get_instance( $u->ID )->destroy_all();
	}
	update_user_meta( $u->ID, FLXR_PW_CHANGE_KEY, time() );
	clean_user_cache( $u->ID );
	do_action( 'flx_user_password_set', (int) $u->ID, get_current_user_id() );
	return true;
}

/** Sign-in address shown in messages. */
function flxr_login_address(): string {
	return wp_login_url();
}

/**
 * Sends the sign-in details: with $password, username + that temporary password; without it, a link to choose a
 * password (WordPress reset link). By WhatsApp (Flux Chat, private: not kept in the chat) or e-mail.
 *
 * @return true|WP_Error
 */
function flxr_send_login( $user_id, string $via, string $password = '' ) {
	$u = get_userdata( (int) $user_id );
	if ( ! $u instanceof WP_User ) {
		return new WP_Error( 'flxr_not_found', __( 'User not found.', 'flx-roles' ), array( 'status' => 404 ) );
	}
	$why = flxr_access_blocker( $u );
	if ( '' !== $why ) {
		return new WP_Error( 'flxr_password', $why, array( 'status' => 403 ) );
	}
	if ( ! flxr_user_active( $u->ID ) ) {
		return new WP_Error( 'flxr_inactive', __( 'The account is inactive; make it active first.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	$site     = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
	$switched = switch_to_user_locale( $u->ID ); // The message goes out in the user's language.
	if ( '' === $password ) {
		$key = get_password_reset_key( $u );
		if ( is_wp_error( $key ) ) {
			if ( $switched ) {
				restore_previous_locale();
			}
			return $key;
		}
		$link = network_site_url( 'wp-login.php?action=rp&key=' . $key . '&login=' . rawurlencode( $u->user_login ), 'login' );
		$lines = array(
			/* translators: %s: user's name */
			sprintf( __( 'Hello %s,', 'flx-roles' ), $u->display_name ),
			/* translators: %s: site name */
			sprintf( __( 'Your account on %s is ready.', 'flx-roles' ), $site ),
			/* translators: %s: username */
			sprintf( __( 'Username: %s', 'flx-roles' ), $u->user_login ),
			/* translators: %s: link */
			sprintf( __( 'Choose your password here: %s', 'flx-roles' ), $link ),
		);
	} else {
		$lines = array(
			/* translators: %s: user's name */
			sprintf( __( 'Hello %s,', 'flx-roles' ), $u->display_name ),
			/* translators: %s: site name */
			sprintf( __( 'Your sign-in details for %s:', 'flx-roles' ), $site ),
			/* translators: %s: username */
			sprintf( __( 'Username: %s', 'flx-roles' ), $u->user_login ),
			/* translators: %s: temporary password */
			sprintf( __( 'Temporary password: %s', 'flx-roles' ), $password ),
			/* translators: %s: sign-in address */
			sprintf( __( 'Sign in: %s', 'flx-roles' ), flxr_login_address() ),
			__( 'You will choose your own password after signing in.', 'flx-roles' ),
		);
	}
	$text = implode( "\n", $lines );
	if ( $switched ) {
		restore_previous_locale();
	}
	if ( 'whatsapp' === $via ) {
		$phone = flxr_user_phone( $u->ID );
		if ( '' === $phone ) {
			return new WP_Error( 'flxr_no_phone', __( 'The user has no WhatsApp number.', 'flx-roles' ), array( 'status' => 400 ) );
		}
		if ( function_exists( 'flxc_send_private_text' ) ) {
			$r = flxc_send_private_text( '+' . ltrim( $phone, '+' ), $text, array( 'source' => 'flx-roles-login' ) );
		} elseif ( function_exists( 'flxi_send_message' ) ) {
			$r = flxi_send_message( 'whatsapp', '+' . ltrim( $phone, '+' ), $text, array( 'source' => 'flx-roles-login', 'log' => false ) );
		} else {
			return new WP_Error( 'flxr_no_whatsapp', __( 'No WhatsApp connection on this site (Flux Chat).', 'flx-roles' ), array( 'status' => 400 ) );
		}
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		if ( is_array( $r ) && empty( $r['ok'] ) ) { // Flux Mail answers with an array.
			$why = isset( $r['error'] ) && is_scalar( $r['error'] ) ? (string) $r['error'] : '';
			return new WP_Error( 'flxr_send', '' !== $why ? $why : __( 'The message could not be sent.', 'flx-roles' ), array( 'status' => 502 ) );
		}
	} else {
		if ( '' === (string) $u->user_email ) {
			return new WP_Error( 'flxr_no_email', __( 'The user has no e-mail address.', 'flx-roles' ), array( 'status' => 400 ) );
		}
		/* translators: %s: site name */
		$subject = sprintf( __( '[%s] Your sign-in details', 'flx-roles' ), $site );
		if ( ! wp_mail( $u->user_email, $subject, $text ) ) {
			return new WP_Error( 'flxr_send', __( 'The e-mail could not be sent.', 'flx-roles' ), array( 'status' => 502 ) );
		}
	}
	do_action( 'flx_user_login_sent', (int) $u->ID, $via, '' !== $password, get_current_user_id() );
	return true;
}

/* The user's own new password (any way: our form, WordPress reset, profile) ends the "must change" state. */
add_action(
	'after_password_reset',
	static function ( $user ) {
		if ( $user instanceof WP_User ) {
			delete_user_meta( $user->ID, FLXR_PW_CHANGE_KEY );
		}
	}
);
add_action(
	'profile_update',
	static function ( $user_id, $old ) {
		$u = get_userdata( (int) $user_id );
		if ( ! $u instanceof WP_User || ! $old instanceof WP_User || $u->user_pass === $old->user_pass ) {
			return;
		}
		if ( get_current_user_id() === (int) $user_id ) {
			delete_user_meta( (int) $user_id, FLXR_PW_CHANGE_KEY );
		} elseif ( ! empty( $_POST['flxr_pw_temp'] ) && isset( $_POST['_wpnonce'] ) && wp_verify_nonce( sanitize_key( wp_unslash( $_POST['_wpnonce'] ) ), 'update-user_' . (int) $user_id ) ) {
			// An administrator set the password on the profile page with "temporary" ticked.
			update_user_meta( (int) $user_id, FLXR_PW_CHANGE_KEY, time() );
			do_action( 'flx_user_password_set', (int) $user_id, get_current_user_id() );
		}
	},
	10,
	2
);

/* ------------------------------------------------------------------ panel gate */

/** Is this request from a web view the Flux App opened (an app session, not panel use)? */
function flxr_is_app_session(): bool {
	$uid = get_current_user_id();
	$tok = function_exists( 'wp_get_session_token' ) ? wp_get_session_token() : '';
	if ( ! $uid || '' === $tok || ! class_exists( 'WP_Session_Tokens' ) ) {
		return false;
	}
	$s = WP_Session_Tokens::get_instance( $uid )->get( $tok );
	return is_array( $s ) && ! empty( $s['flxapp'] );
}

/** Where a user without panel access goes: their WooCommerce account, else the site. */
function flxr_account_url(): string {
	$url = function_exists( 'wc_get_page_permalink' ) ? (string) wc_get_page_permalink( 'myaccount' ) : '';
	return (string) apply_filters( 'flxr_account_url', '' !== $url ? $url : home_url( '/' ) );
}

add_action(
	'admin_init',
	static function () {
		global $pagenow;
		if ( wp_doing_ajax() || wp_doing_cron() || in_array( $pagenow, array( 'admin-ajax.php', 'admin-post.php' ), true ) || ! is_user_logged_in() ) {
			return;
		}
		$user = wp_get_current_user();
		if ( flxr_must_change_password( $user->ID ) ) {
			wp_safe_redirect( flxr_password_url( flxr_current_url() ) );
			exit;
		}
		if ( flxr_is_app_session() ) {
			if ( ! flxr_app_allowed( $user ) ) {
				wp_destroy_current_session();
				wp_clear_auth_cookie();
				wp_safe_redirect( home_url( '/' ) );
				exit;
			}
			return;
		}
		if ( ! flxr_panel_allowed( $user ) ) {
			wp_safe_redirect( flxr_account_url() );
			exit;
		}
	},
	-1
);

add_filter(
	'show_admin_bar',
	static function ( $show ) {
		return is_user_logged_in() && ! flxr_panel_allowed() ? false : $show;
	},
	99
);

add_filter(
	'login_redirect',
	static function ( $to, $requested, $user ) {
		if ( ! $user instanceof WP_User ) {
			return $to;
		}
		$app = false !== strpos( (string) $requested, 'flxapp_' );
		if ( ! $app && ! flxr_panel_allowed( $user ) && false !== strpos( (string) $to, '/wp-admin' ) ) {
			$to = flxr_account_url();
		}
		return flxr_must_change_password( $user->ID ) ? flxr_password_url( $to ) : $to;
	},
	200,
	3
);

/* ------------------------------------------------------------------ app gate */

/* App tokens of a user without app access open nothing (they are also revoked when access is turned off). */
add_filter(
	'determine_current_user',
	static function ( $user_id ) {
		if ( $user_id && function_exists( 'flxapp_current_token' ) && flxapp_current_token() && ! flxr_app_allowed( (int) $user_id ) ) {
			return 0;
		}
		return $user_id;
	},
	30
);

add_filter(
	'flxapp_otp_allowed',
	static function ( $ok, $user ) {
		return $user instanceof WP_User && ! flxr_app_allowed( $user ) ? false : $ok;
	},
	20,
	2
);

/* The app's sign-in page (wp-login.php?action=flxapp_authorize): no app access → a clear message; temporary password → change it first. */
add_action(
	'login_form_flxapp_authorize',
	static function () {
		if ( ! is_user_logged_in() ) {
			return;
		}
		if ( ! flxr_app_allowed() ) {
			$msg = __( 'Your account has no app access. Contact the site administrator.', 'flx-roles' );
			if ( function_exists( 'flxapp_authorize_error_page' ) ) {
				flxapp_authorize_error_page( $msg );
			}
			wp_die( esc_html( $msg ), '', array( 'response' => 403 ) );
		}
		if ( flxr_must_change_password( get_current_user_id() ) ) {
			wp_safe_redirect( flxr_password_url( flxr_current_url() ) );
			exit;
		}
	},
	0
);

/* ------------------------------------------------------------------ choose a new password */

function flxr_current_url(): string {
	$uri = isset( $_SERVER['REQUEST_URI'] ) ? (string) wp_unslash( $_SERVER['REQUEST_URI'] ) : '/'; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	$p   = (array) wp_parse_url( home_url() );
	$org = ( is_ssl() ? 'https' : 'http' ) . '://' . ( $p['host'] ?? '' ) . ( isset( $p['port'] ) ? ':' . $p['port'] : '' );
	return $org . '/' . ltrim( $uri, '/' );
}

/** The "choose your password" screen, then $to. */
function flxr_password_url( string $to = '' ): string {
	$args = array( 'action' => 'flxr_password' );
	if ( '' !== $to ) {
		$args['redirect_to'] = rawurlencode( $to );
	}
	return add_query_arg( $args, site_url( 'wp-login.php', 'login' ) );
}

add_filter(
	'flxp_login_passthrough_actions',
	static function ( $allow ) {
		return array_values( array_unique( array_merge( (array) $allow, array( 'flxr_password' ) ) ) );
	}
);

/* Front end: a user with a temporary password chooses a new one before anything else. */
add_action(
	'template_redirect',
	static function () {
		if ( is_user_logged_in() && flxr_must_change_password( get_current_user_id() ) && ! wp_doing_ajax() ) {
			wp_safe_redirect( flxr_password_url( flxr_current_url() ) );
			exit;
		}
	},
	0
);

add_action( 'login_form_flxr_password', 'flxr_password_screen' );

function flxr_password_screen(): void {
	$to = isset( $_REQUEST['redirect_to'] ) ? wp_validate_redirect( (string) wp_unslash( $_REQUEST['redirect_to'] ), '' ) : ''; // phpcs:ignore WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	if ( ! is_user_logged_in() ) {
		wp_safe_redirect( wp_login_url( $to ) );
		exit;
	}
	$user = wp_get_current_user();
	if ( '' === $to ) {
		$to = flxr_panel_allowed( $user ) ? admin_url() : flxr_account_url();
	}
	if ( ! flxr_must_change_password( $user->ID ) ) {
		wp_safe_redirect( $to );
		exit;
	}
	$error = '';
	if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotValidated
		$p1 = isset( $_POST['pass1'] ) ? (string) wp_unslash( $_POST['pass1'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		$p2 = isset( $_POST['pass2'] ) ? (string) wp_unslash( $_POST['pass2'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		if ( ! isset( $_POST['flxr_pw_nonce'] ) || ! wp_verify_nonce( sanitize_key( wp_unslash( $_POST['flxr_pw_nonce'] ) ), 'flxr_password_' . $user->ID ) ) {
			$error = __( 'The page has expired. Try again.', 'flx-roles' );
		} elseif ( strlen( $p1 ) < 8 ) {
			$error = __( 'The password must be at least 8 characters.', 'flx-roles' );
		} elseif ( $p1 !== $p2 ) {
			$error = __( 'The passwords do not match.', 'flx-roles' );
		} elseif ( false !== strpos( $p1, '\\' ) ) {
			$error = __( 'The password can\'t contain a backslash.', 'flx-roles' );
		} elseif ( wp_check_password( $p1, $user->user_pass, $user->ID ) ) {
			$error = __( 'Choose a password different from the temporary one.', 'flx-roles' );
		} else {
			wp_set_password( $p1, $user->ID );
			delete_user_meta( $user->ID, FLXR_PW_CHANGE_KEY );
			wp_set_current_user( $user->ID );
			wp_set_auth_cookie( $user->ID, false, is_ssl() );
			do_action( 'flx_user_password_changed', (int) $user->ID );
			wp_safe_redirect( $to );
			exit;
		}
	}
	login_header( __( 'Choose your password', 'flx-roles' ), '<p class="message">' . esc_html__( 'You signed in with a temporary password. Choose your own password to continue.', 'flx-roles' ) . '</p>', $error ? new WP_Error( 'flxr_password', $error ) : null );
	echo '<form name="flxr_password" id="flxr-password" method="post" action="' . esc_url( flxr_password_url( $to ) ) . '">';
	wp_nonce_field( 'flxr_password_' . $user->ID, 'flxr_pw_nonce' );
	echo '<p><label for="pass1">' . esc_html__( 'New password', 'flx-roles' ) . '</label><input type="password" name="pass1" id="pass1" class="input" autocomplete="new-password" minlength="8" required autofocus></p>';
	echo '<p><label for="pass2">' . esc_html__( 'New password again', 'flx-roles' ) . '</label><input type="password" name="pass2" id="pass2" class="input" autocomplete="new-password" minlength="8" required></p>';
	echo '<p class="description">' . esc_html__( 'At least 8 characters.', 'flx-roles' ) . '</p>';
	echo '<p class="submit"><input type="submit" class="button button-primary button-large" value="' . esc_attr__( 'Save and continue', 'flx-roles' ) . '"></p>';
	echo '</form>';
	echo '<p id="nav"><a href="' . esc_url( wp_logout_url() ) . '">' . esc_html__( 'Log out', 'flx-roles' ) . '</a></p>';
	login_footer( 'pass1' );
	exit;
}
