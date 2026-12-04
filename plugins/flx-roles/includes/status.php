<?php
/**
 * Account status (1.10.0): a user can be made inactive instead of being deleted. Nothing of theirs is removed and
 * they can be made active again, but while inactive they have no access at all:
 *
 *  - no sign-in (login form, WooCommerce, social / Site Kit, password reset), every open session ends;
 *  - every request resolves to "nobody" (cookie, application password, Flux App token, other token plugins);
 *  - code that sets the user directly (MCP key, scheduled AI task …) finds no capability at all;
 *  - Flux App tokens are revoked; the WhatsApp assistant no longer recognises their number (treated as a customer);
 *  - lists that pick people by role or capability (assignees, staff links, notifications) leave them out.
 *
 * An administrator cannot make their own account inactive, nor the last active administrator.
 * Also: last sign-in (flx_last_login) and last seen (flx_last_seen, at most every 5 minutes).
 *
 * API: flxr_user_active( $id ), flxr_set_user_active( $id, $active ), flxr_user_last_login( $id ),
 *      flxr_user_last_seen( $id ). Action: flx_user_status_changed( $id, $active, $by ).
 *      get_users( array( 'flxr_any_status' => true, … ) ) lists inactive users too.
 *
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

const FLXR_INACTIVE_KEY    = 'flx_inactive';    // Unix time it was made inactive; absent = active.
const FLXR_INACTIVE_BY_KEY = 'flx_inactive_by'; // Who made it inactive.
const FLXR_LAST_LOGIN_KEY  = 'flx_last_login';
const FLXR_LAST_SEEN_KEY   = 'flx_last_seen';

/** Is the account active? Unknown / 0 users count as active (nothing to block). */
function flxr_user_active( $user_id ): bool {
	$user_id = (int) $user_id;
	return $user_id <= 0 || ! (int) get_user_meta( $user_id, FLXR_INACTIVE_KEY, true );
}

/** Unix time the account was made inactive, 0 when active. */
function flxr_user_inactive_since( $user_id ): int {
	return (int) get_user_meta( (int) $user_id, FLXR_INACTIVE_KEY, true );
}

function flxr_user_last_login( $user_id ): int {
	return (int) get_user_meta( (int) $user_id, FLXR_LAST_LOGIN_KEY, true );
}

function flxr_user_last_seen( $user_id ): int {
	return max( (int) get_user_meta( (int) $user_id, FLXR_LAST_SEEN_KEY, true ), flxr_user_last_login( $user_id ) );
}

/** Active administrators (multisite: of this site). */
function flxr_active_admin_ids(): array {
	$ids = get_users(
		array(
			'role'            => 'administrator',
			'fields'          => 'ID',
			'number'          => 200,
			'flxr_any_status' => true,
		)
	);
	return array_values( array_filter( array_map( 'intval', (array) $ids ), 'flxr_user_active' ) );
}

/**
 * Why the signed-in user may not change this account's status; '' when they may.
 */
function flxr_status_blocker( WP_User $u, bool $active ): string {
	if ( get_current_user_id() === (int) $u->ID ) {
		return __( 'You can\'t make your own account inactive.', 'flx-roles' );
	}
	if ( ! current_user_can( 'edit_user', $u->ID ) || ! current_user_can( 'promote_user', $u->ID ) ) {
		return __( 'You are not allowed to change this user.', 'flx-roles' );
	}
	if ( is_multisite() && is_super_admin( $u->ID ) ) {
		return __( 'A network administrator is changed in the network settings.', 'flx-roles' );
	}
	if ( ! $active && user_can( $u, 'manage_options' ) ) {
		$left = array_diff( flxr_active_admin_ids(), array( (int) $u->ID ) );
		if ( ! $left ) {
			return __( 'The last active administrator can\'t be made inactive.', 'flx-roles' );
		}
	}
	return '';
}

/**
 * Makes an account active or inactive. Inactive: every session ends and Flux App tokens are revoked.
 *
 * @return true|WP_Error
 */
function flxr_set_user_active( $user_id, bool $active ) {
	$u = get_userdata( (int) $user_id );
	if ( ! $u instanceof WP_User ) {
		return new WP_Error( 'flxr_not_found', __( 'User not found.', 'flx-roles' ), array( 'status' => 404 ) );
	}
	// user_can() below must see the real capabilities even when the account is inactive.
	$why = flxr_status_blocker( $u, $active );
	if ( '' !== $why ) {
		return new WP_Error( 'flxr_status', $why, array( 'status' => 403 ) );
	}
	if ( flxr_user_active( $u->ID ) === $active ) {
		return true;
	}
	if ( $active ) {
		delete_user_meta( $u->ID, FLXR_INACTIVE_KEY );
		delete_user_meta( $u->ID, FLXR_INACTIVE_BY_KEY );
	} else {
		update_user_meta( $u->ID, FLXR_INACTIVE_KEY, time() );
		update_user_meta( $u->ID, FLXR_INACTIVE_BY_KEY, get_current_user_id() );
		flxr_end_access( (int) $u->ID );
	}
	clean_user_cache( $u->ID );
	if ( class_exists( 'FLXR_Roles_Service' ) ) {
		FLXR_Roles_Service::users_changed();
	}
	do_action( 'flx_user_status_changed', (int) $u->ID, $active, get_current_user_id() );
	return true;
}

/** Ends everything the user has open: WordPress sessions, Flux App tokens. */
function flxr_end_access( int $user_id ): void {
	if ( class_exists( 'WP_Session_Tokens' ) ) {
		WP_Session_Tokens::get_instance( $user_id )->destroy_all();
	}
	if ( function_exists( 'flxapp_revoke_user' ) ) {
		flxapp_revoke_user( $user_id );
	}
	do_action( 'flx_user_access_ended', $user_id );
}

/* ---------------------------------------------------------------- blocking */

/** Message shown on the login form and in API errors. */
function flxr_inactive_error(): WP_Error {
	return new WP_Error( 'flxr_inactive', __( 'This account is inactive. Contact the site administrator.', 'flx-roles' ), array( 'status' => 403 ) );
}

/* Sign-in: the login form, WooCommerce, e-mail login and any authenticator that returns the user (social, Site Kit …). */
add_filter(
	'authenticate',
	static function ( $user ) {
		return $user instanceof WP_User && ! flxr_user_active( $user->ID ) ? flxr_inactive_error() : $user;
	},
	999
);
add_filter(
	'wp_authenticate_user',
	static function ( $user ) {
		return $user instanceof WP_User && ! flxr_user_active( $user->ID ) ? flxr_inactive_error() : $user;
	},
	999
);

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

add_filter(
	'wp_is_application_passwords_available_for_user',
	static function ( $available, $user ) {
		return $user instanceof WP_User && ! flxr_user_active( $user->ID ) ? false : $available;
	},
	10,
	2
);
add_filter(
	'allow_password_reset',
	static function ( $allow, $user_id ) {
		return flxr_user_active( (int) $user_id ) ? $allow : flxr_inactive_error();
	},
	10,
	2
);

/*
 * Lists that pick people by role or capability (task assignees, chat staff links, notification targets, author
 * pickers) leave inactive users out. The Users screen and anything passing flxr_any_status still lists them.
 */
add_action(
	'pre_get_users',
	static function ( WP_User_Query $q ) {
		$v = $q->query_vars;
		if ( ! empty( $v['flxr_any_status'] ) ) {
			return;
		}
		if ( empty( $v['role'] ) && empty( $v['role__in'] ) && empty( $v['capability'] ) && empty( $v['capability__in'] ) ) {
			return;
		}
		global $pagenow;
		if ( is_admin() && in_array( $pagenow, array( 'users.php', 'user-edit.php' ), true ) ) {
			return;
		}
		$mq   = is_array( $v['meta_query'] ?? null ) ? $v['meta_query'] : array();
		$mq[] = array(
			'key'     => FLXR_INACTIVE_KEY,
			'compare' => 'NOT EXISTS',
		);
		$q->set( 'meta_query', $mq );
	}
);

/* ---------------------------------------------------------------- last sign-in / last seen */

add_action(
	'wp_login',
	static function ( $login, $user ) {
		if ( $user instanceof WP_User ) {
			update_user_meta( $user->ID, FLXR_LAST_LOGIN_KEY, time() );
			if ( class_exists( 'FLXR_Roles_Service' ) ) {
				FLXR_Roles_Service::users_changed(); // Users screen shows the new last sign-in.
			}
		}
	},
	10,
	2
);
add_action(
	'flxapp_otp_login',
	static function ( $user_id ) {
		update_user_meta( (int) $user_id, FLXR_LAST_LOGIN_KEY, time() );
	}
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

/* ---------------------------------------------------------------- profile (user-edit.php) */

/* Profile summary chip: status and last sign-in (Flux Admin profile screen). */
add_filter(
	'flxa_profile_summary',
	static function ( $chips, $user ) {
		if ( ! $user instanceof WP_User || ! current_user_can( 'list_users' ) ) {
			return $chips;
		}
		$chips = is_array( $chips ) ? $chips : array();
		if ( ! flxr_user_active( $user->ID ) ) {
			$chips[] = array(
				'label' => __( 'Status', 'flx-roles' ),
				'value' => __( 'Inactive', 'flx-roles' ),
				'icon'  => 'lock',
			);
		}
		$last = flxr_user_last_login( $user->ID );
		if ( $last ) {
			$chips[] = array(
				'label' => __( 'Last sign-in', 'flx-roles' ),
				'value' => wp_date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), $last ),
				'icon'  => 'calendar',
			);
		}
		return $chips;
	},
	10,
	2
);
