<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-admin
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/access.php ---------- */

/* Panel ana sayfası (Başlangıç) seçilmediyse oraya gelen Personel/İdareci açılış ekranına gider. */
add_action(
	'admin_init',
	function () {
		global $pagenow;
		if ( 'index.php' !== $pagenow || wp_doing_ajax() || ! empty( $_GET['page'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		$user = wp_get_current_user();
		$role = flxr_user_role( $user );
		if ( ! $role || $user->has_cap( 'edit_posts' ) ) {
			return;
		}
		$home = (array) flxr_setting( 'home' );
		if ( 'dashboard' === ( $home[ $role ] ?? 'auto' ) ) {
			return;
		}
		$url = flxr_home_url( $user );
		if ( $url && false === strpos( $url, 'index.php' ) ) {
			wp_safe_redirect( $url );
			exit;
		}
	},
	0
);

add_filter( 'login_redirect', 'flxr_login_redirect', 99, 3 );

/* ---------- includes/account.php ---------- */

const FLXR_PANEL_CAP     = 'flx_panel_access';
const FLXR_APP_CAP       = 'flx_app_access';
const FLXR_PANEL_KEY     = 'flx_panel_access'; // Per-user override: 'on' | 'off'; absent = the role decides.
const FLXR_APP_KEY       = 'flx_app_access';
const FLXR_PW_CHANGE_KEY = 'flx_pw_change';    // Unix time a temporary password was set; must be changed.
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

/* ---------- includes/caps.php ---------- */

add_action(
	'admin_init',
	function () {
		if ( defined( 'FLXG_VERSION' ) && ! get_option( 'flxr_gorev_synced' ) && current_user_can( 'manage_options' ) ) {
			flxr_sync_gorev();
		}
	}
);

/** Role names are shown in the user's language. */
add_filter(
	'gettext_with_context',
	function ( $translation, $text, $context, $domain ) {
		if ( 'User role' === $context && 'default' === $domain ) {
			foreach ( flxr_roles() as $r ) {
				if ( $r['name'] === $text ) {
					return $r['label'];
				}
			}
			foreach ( flxr_legacy_role_names() as $key => $old ) {
				if ( $old === $text && isset( flxr_roles()[ $key ] ) ) {
					return flxr_roles()[ $key ]['label'];
				}
			}
		}
		return $translation;
	},
	10,
	4
);

/* ---------- includes/people.php ---------- */

/* 1.9.0 Users screen: a user added or changed anywhere (WordPress profile, WooCommerce, CRM …) shows at once. */
foreach ( array( 'user_register', 'profile_update', 'deleted_user', 'set_user_role', 'add_user_role', 'remove_user_role' ) as $flxr_hook ) {
	add_action( $flxr_hook, array( 'FLXR_Roles_Service', 'users_changed' ) );
}

unset( $flxr_hook );

/* ---------- includes/referral.php ---------- */

const FLXR_REF_PARAM  = 'ref';
const FLXR_REF_COOKIE = 'flx_ref';
/* ?ref= ile gelince çerez yaz; bu sayfa önbelleğe alınmasın (LiteSpeed). */
add_action(
	'template_redirect',
	function () {
		if ( ! isset( $_GET[ FLXR_REF_PARAM ] ) || is_admin() ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		$code = sanitize_text_field( wp_unslash( $_GET[ FLXR_REF_PARAM ] ) ); // phpcs:ignore WordPress.Security.NonceVerification
		if ( ! flxr_user_by_ref_code( $code ) ) {
			return;
		}
		$code = strtolower( preg_replace( '/[^A-Za-z0-9]/', '', $code ) );
		$days = max( 1, min( 365, (int) flxr_setting( 'ref_days' ) ) );
		if ( ! headers_sent() ) {
			setcookie( FLXR_REF_COOKIE, $code, time() + $days * DAY_IN_SECONDS, COOKIEPATH ? COOKIEPATH : '/', COOKIE_DOMAIN, is_ssl(), true );
		}
		$_COOKIE[ FLXR_REF_COOKIE ] = $code;
		do_action( 'litespeed_control_set_nocache', 'flx-roles referral' );
		nocache_headers();
	},
	1
);

/* ---------- includes/status.php ---------- */

const FLXR_INACTIVE_KEY    = 'flx_inactive';    // Unix time it was made inactive; absent = active.
const FLXR_LAST_SEEN_KEY   = 'flx_last_seen';
/** Is the account active? Unknown / 0 users count as active (nothing to block). */
function flxr_user_active( $user_id ): bool {
	$user_id = (int) $user_id;
	return $user_id <= 0 || ! (int) get_user_meta( $user_id, FLXR_INACTIVE_KEY, true );
}

/* Every request (cookie, application password, Flux App token, JWT …) ends up as nobody. */
add_filter(
	'determine_current_user',
	static function ( $user_id ) {
		return $user_id && ! flxr_user_active( (int) $user_id ) ? 0 : $user_id;
	},
	PHP_INT_MAX
);

/* Code that sets the user itself (MCP keys, scheduled tasks, signed links) finds no capability. */
add_filter(
	'user_has_cap',
	static function ( $allcaps, $caps, $args, $user ) {
		return $user instanceof WP_User && $user->ID && ! flxr_user_active( $user->ID ) ? array() : $allcaps;
	},
	PHP_INT_MAX,
	4
);

add_filter(
	'map_meta_cap',
	static function ( $caps, $cap, $user_id ) {
		if ( $user_id && ! flxr_user_active( (int) $user_id ) ) {
			$caps[] = 'do_not_allow'; // Multisite super admins skip user_has_cap.
		}
		return $caps;
	},
	PHP_INT_MAX,
	3
);

/* Last seen: written at the end of a request by a signed-in user, at most every 5 minutes. */
add_action(
	'shutdown',
	static function () {
		if ( ! did_action( 'set_current_user' ) ) {
			return;
		}
		$id = get_current_user_id();
		if ( ! $id || wp_doing_cron() || ( defined( 'WP_CLI' ) && WP_CLI ) ) {
			return;
		}
		if ( time() - (int) get_user_meta( $id, FLXR_LAST_SEEN_KEY, true ) > 5 * MINUTE_IN_SECONDS ) {
			update_user_meta( $id, FLXR_LAST_SEEN_KEY, time() );
		}
	}
);

/* ---------- includes/two-factor.php ---------- */

const FLXR_2FA_OPTION = 'flxr_2fa';     // Site policy (flxr_2fa_settings()).
const FLXR_2FA_META   = 'flx_2fa';      // The person's methods and backup codes.
const FLXR_2FA_WAIT   = 15 * MINUTE_IN_SECONDS; // A sign-in that never entered its code ends after this.

/**
 * Two-step verification policy of the site.
 *
 * @return array{enabled: bool, customers: bool, remind: bool, grace_days: int, trusted_days: int, methods: list<string>, required: array<string,int>}
 */
function flxr_2fa_settings(): array {
	$s   = get_option( FLXR_2FA_OPTION, array() );
	$s   = is_array( $s ) ? $s : array();
	$req = array();
	foreach ( is_array( $s['required'] ?? null ) ? $s['required'] : array() as $role => $since ) {
		$req[ (string) $role ] = (int) $since; // Role key => Unix time it became required.
	}
	return array(
		'enabled'      => (bool) ( $s['enabled'] ?? true ),
		'customers'    => (bool) ( $s['customers'] ?? true ),
		'remind'       => (bool) ( $s['remind'] ?? true ),
		'grace_days'   => (int) ( $s['grace_days'] ?? 7 ),
		'trusted_days' => (int) ( $s['trusted_days'] ?? 30 ),
		'methods'      => array_values( array_filter( (array) ( $s['methods'] ?? array( 'totp' ) ), 'is_string' ) ),
		'required'     => $req,
	);
}

/** Is two-step verification on? wp-config.php: define( 'FLXR_2FA_DISABLE', true ) switches it off (recovery). */
function flxr_2fa_on(): bool {
	return ! ( defined( 'FLXR_2FA_DISABLE' ) && FLXR_2FA_DISABLE ) && flxr_2fa_settings()['enabled'];
}

/**
 * Methods the person has turned on: key => details.
 *
 * @return array<string,array<string,mixed>>
 */
function flxr_2fa_methods_of( $user_id ): array {
	$d = get_user_meta( (int) $user_id, FLXR_2FA_META, true );
	return is_array( $d ) && is_array( $d['methods'] ?? null ) ? $d['methods'] : array();
}

/** Unix time by which the person must have it on; 0 = nothing requires it. */
function flxr_2fa_due( WP_User $user ): int {
	$s = flxr_2fa_settings();
	if ( ! $s['required'] ) {
		return 0;
	}
	$roles = array_map( 'strval', (array) $user->roles );
	if ( is_multisite() && is_super_admin( $user->ID ) ) {
		$roles[] = 'administrator';
	}
	$since = array_intersect_key( $s['required'], array_flip( $roles ) );
	if ( ! $since ) {
		return 0;
	}
	return max( min( $since ), (int) strtotime( $user->user_registered . ' UTC' ), (int) get_user_meta( $user->ID, 'flx_2fa_since', true ), 1 ) + $s['grace_days'] * DAY_IN_SECONDS;
}

/**
 * What a session still has to do: '' nothing, 'verify' enter the code, 'setup' turn a method on, 'ended' the sign-in
 * waited too long for its code.
 *
 * @param array<string,mixed> $session Session row (WP_Session_Tokens).
 */
function flxr_2fa_session_state( WP_User $user, array $session ): string {
	if ( ! flxr_2fa_on() || ! empty( $session['flxapp'] ) ) { // Flux App's web view: the app signed in through this check already.
		return '';
	}
	if ( flxr_2fa_methods_of( $user->ID ) ) {
		$mark = $session['flx2fa'] ?? '';
		if ( 'ok' === $mark ) {
			return '';
		}
		if ( 'wait' !== $mark ) {
			return 'verify'; // Made while the check was off, or on another site of the network.
		}
		return time() - (int) ( $session['login'] ?? 0 ) > FLXR_2FA_WAIT ? 'ended' : 'verify';
	}
	$due = flxr_2fa_due( $user );
	return $due && time() >= $due ? 'setup' : '';
}

/**
 * The cookie session of this request, per person. WordPress reports every cookie it accepts (auth_cookie_valid), so no
 * cookie scheme can get around the check; when two cookies of one person disagree, the one that has to wait counts.
 *
 * @param int                                                $user_id Person; 0 = the one that has to wait, else the first one.
 * @param array{id: int, token: string, state: string}|null $set     Remember this one.
 * @param bool                                               $replace Also over a waiting one (the code was right).
 * @return array{id: int, token: string, state: string}|null
 */
function flxr_2fa_session( int $user_id = 0, ?array $set = null, bool $replace = false ): ?array {
	static $seen = array();
	if ( null !== $set && ( $replace || '' === ( $seen[ $set['id'] ]['state'] ?? '' ) ) ) {
		$seen[ $set['id'] ] = $set;
	}
	if ( $user_id ) {
		return $seen[ $user_id ] ?? null;
	}
	foreach ( $seen as $row ) {
		if ( '' !== $row['state'] ) {
			return $row;
		}
	}
	return $seen ? reset( $seen ) : null;
}

/** Did the sign-in of this request leave a session that waits for the code? */
function flxr_2fa_fresh( ?bool $set = null ): bool {
	static $waits = false;
	if ( null !== $set ) {
		$waits = $set;
	}
	return $waits;
}

add_action(
	'auth_cookie_valid',
	static function ( $cookie, $user ) {
		if ( ! $user instanceof WP_User || ! is_array( $cookie ) ) {
			return;
		}
		$token   = (string) ( $cookie['token'] ?? '' );
		$session = WP_Session_Tokens::get_instance( $user->ID )->get( $token );
		flxr_2fa_session(
			0,
			array(
				'id'    => (int) $user->ID,
				'token' => $token,
				'state' => flxr_2fa_session_state( $user, is_array( $session ) ? $session : array() ),
			)
		);
	},
	10,
	2
);

/* A session that has not passed is nobody: panel, site, REST, GraphQL and admin-ajax alike. App tokens passed at sign-in. */
add_filter(
	'determine_current_user',
	static function ( $user_id ) {
		$s = $user_id ? flxr_2fa_session( (int) $user_id ) : null;
		if ( ! $s || '' === $s['state'] || ( function_exists( 'flxapp_current_token' ) && flxapp_current_token() ) ) {
			return $user_id;
		}
		return 0;
	},
	25
);

/* A new session of a person with two-step verification waits for the code, whatever signed them in (form, WooCommerce, Google …). */
add_filter(
	'attach_session_information',
	static function ( $info, $user_id ) {
		$info = is_array( $info ) ? $info : array();
		if ( ! empty( $info['flxapp'] ) || ! flxr_2fa_on() || ! flxr_2fa_methods_of( $user_id ) ) {
			return $info;
		}
		$now            = flxr_2fa_session( (int) $user_id );
		$renewed        = $now && '' === $now['state']; // Password or username change renews the cookie.
		$info['flx2fa'] = $renewed || flxr_2fa_device_trusted( (int) $user_id ) ? 'ok' : 'wait';
		flxr_2fa_fresh( 'wait' === $info['flx2fa'] );
		return $info;
	},
	99,
	2
);

/* WooCommerce's REST API reads and writes every user meta that is not protected: ours is. */
add_filter(
	'is_protected_meta',
	static function ( $is, $key ) {
		return $is || 0 === strpos( strtolower( trim( (string) $key ) ), FLXR_2FA_META );
	},
	10,
	2
);

/** The step this browser has to finish, as an address; '' = none. */
function flxr_2fa_pending_url( string $to = '' ): string {
	wp_get_current_user(); // Reads the cookies.
	$s = flxr_2fa_session();
	return $s && in_array( $s['state'], array( 'verify', 'setup' ), true ) ? flxr_2fa_url( $s['state'], $to ) : '';
}

add_action(
	'init',
	static function () {
		global $pagenow;
		if ( ! is_admin() || wp_doing_ajax() || wp_doing_cron() || in_array( $pagenow, array( 'admin-ajax.php', 'admin-post.php', 'async-upload.php' ), true ) ) {
			return;
		}
		$url = flxr_2fa_pending_url( flxr_current_url() );
		if ( '' !== $url ) {
			nocache_headers();
			wp_safe_redirect( $url );
			exit;
		}
	},
	0
);
/* auth_redirect() trusts the cookie itself: the last door of wp-admin. */
add_action(
	'auth_redirect',
	static function () {
		$url = flxr_2fa_pending_url( flxr_current_url() );
		$s   = flxr_2fa_session();
		if ( '' !== $url || ( $s && 'ended' === $s['state'] ) ) {
			nocache_headers();
			wp_safe_redirect( '' !== $url ? $url : wp_login_url( flxr_current_url(), true ) );
			exit;
		}
	}
);
add_action(
	'template_redirect',
	static function () {
		if ( 'GET' !== ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) || wp_doing_ajax() || isset( $_GET['wc-ajax'] ) || is_feed() || is_robots() || is_favicon() ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		$url = flxr_2fa_pending_url( remove_query_arg( 'flx_auth', flxr_current_url() ) );
		if ( '' !== $url ) {
			nocache_headers();
			do_action( 'litespeed_control_set_nocache', 'flx-roles two-step' );
			wp_safe_redirect( $url );
			exit;
		}
	},
	-1
);

/* My account › Account security (WooCommerce). */
add_filter(
	'woocommerce_get_query_vars',
	static function ( $vars ) {
		$vars                      = is_array( $vars ) ? $vars : array();
		$vars['account-security'] = 'account-security';
		return $vars;
	}
);
add_action(
	'wp_loaded',
	static function () {
		if ( class_exists( 'WooCommerce', false ) && '1' !== get_option( 'flxr_2fa_rewrite' ) ) {
			update_option( 'flxr_2fa_rewrite', '1', true );
			flush_rewrite_rules( false );
		}
	},
	20
);
add_action(
	'init',
	static function () {
		add_shortcode(
			'flx_account_security',
			static function () {
				return flxr_2fa_panel_html();
			}
		);
	}
);

/* Weekly reminder in the panel. */
add_action(
	'admin_footer',
	static function () {
		if ( flxr_2fa_on() && ! flxr_2fa_methods_of( get_current_user_id() ) && time() >= (int) get_user_meta( get_current_user_id(), 'flx_2fa_remind', true ) ) {
			flxr_2fa_reminder();
		}
	}
);

/* Recovery on the server: wp flx-2fa reset <user>, wp flx-2fa status. */
if ( defined( 'WP_CLI' ) && WP_CLI ) {
	WP_CLI::add_command(
		'flx-2fa',
		static function ( $args ) {
			flxr_2fa_cli( array_map( 'strval', (array) $args ) );
		},
		array( 'shortdesc' => 'Two-step verification: status, reset <user>' )
	);
}

/* ---------- legacy.php ---------- */

const FLXA_LEGACY_ROLES = 'flx-roles/flx-roles.php';
/** Is the old plugin's main file on the disk? */
function flxa_legacy_roles_present(): bool {
	return file_exists( WP_PLUGIN_DIR . '/' . FLXA_LEGACY_ROLES );
}

add_action( 'admin_init', 'flxa_legacy_roles_retire', 1 );
/** Switches the old plugin off and removes its folder where that is safe. */
function flxa_legacy_roles_retire(): void {
	if ( ! flxa_legacy_roles_present() || ! current_user_can( 'activate_plugins' ) ) {
		return;
	}
	if ( ! function_exists( 'deactivate_plugins' ) ) {
		require_once ABSPATH . 'wp-admin/includes/plugin.php';
	}
	$was_active = is_plugin_active( FLXA_LEGACY_ROLES ) || is_plugin_active_for_network( FLXA_LEGACY_ROLES );
	if ( $was_active ) {
		deactivate_plugins( FLXA_LEGACY_ROLES, true, is_plugin_active_for_network( FLXA_LEGACY_ROLES ) );
	}
	$removed = current_user_can( 'delete_plugins' ) && flxa_legacy_roles_remove_folder();
	if ( $was_active || $removed ) {
		set_transient(
			'flxa_legacy_roles_notice',
			$removed
				? __( 'Flux Roles is now part of Flux Admin (Users › Roles). The old plugin was removed; roles, permissions, phones and referral links were kept.', 'flx-roles' )
				: __( 'Flux Roles is now part of Flux Admin (Users › Roles). The old plugin was deactivated; roles, permissions, phones and referral links were kept. You can delete it from the Plugins screen.', 'flx-roles' ),
			120
		);
	}
}

add_action(
	'admin_init',
	static function () {
		if ( get_option( 'flxa_legacy_roles_parked' ) ) {
			flxa_legacy_roles_table_unpark();
		}
	},
	0
);
