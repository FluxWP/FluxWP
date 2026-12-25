<?php
/**
 * User activity log (1.11.0): who did what, shown on the user window (Users screen › Activity) and the profile.
 *
 * Table {prefix}flx_activity: one row per action of a signed-in user (sign-in, sign-out, failed sign-in, content
 * added / changed / trashed, users added / changed / made inactive, plugins, and the FluxWP package events below).
 * Rows are kept FLXR_ACTIVITY_DAYS days (filter `flxr_activity_days`).
 *
 * Packages add their own rows without depending on Flux Roles:
 *   do_action( 'flx_activity', 'donation_saved', array( 'object_type' => 'donation', 'object_id' => 12, 'title' => '#12', 'user_id' => 3 ) );
 * Label of an unknown action: filter `flxr_activity_label` ( $label, $action ); link: `flxr_activity_url` ( $url, $row ).
 *
 * @flx-lazy flx_activity, wp_login, flxapp_otp_login, wp_logout, wp_login_failed, after_password_reset, transition_post_status, wp_trash_post, before_delete_post, user_register, profile_update, delete_user, set_user_role, flx_user_status_changed, flx_user_access_changed, flx_user_password_set, flx_user_login_sent, flx_user_password_changed, flx_user_2fa_changed, flx_2fa_settings_changed, activated_plugin, deactivated_plugin, switch_theme, flxb_donation_updated, flxb_type_saved, flxcrm_contact_created, flxcrm_contact_updated, flxcrm_contact_deleting, flx_event_saved, flx_event_deleting, flxc_staff_payment_reported, flxa_profile_tabs, show_user_profile, edit_user_profile, edit_user_profile_update
 * @flx-lazy-order 29
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/account.php';
require_once __DIR__ . '/status.php';

const FLXR_ACTIVITY_DAYS = 365;

function flxr_activity_table(): string {
	global $wpdb;
	return $wpdb->prefix . 'flx_activity';
}

/**
 * Creates the table (flxr_install, DB version 7).
 *
 * @param string $table Another name with the same columns ('' = the activity table).
 */
function flxr_activity_install__lazy( string $table = '' ): void {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	dbDelta(
		'CREATE TABLE ' . ( '' !== $table ? $table : flxr_activity_table() ) . " (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			user_id bigint(20) unsigned NOT NULL DEFAULT 0,
			at datetime NOT NULL,
			action varchar(60) NOT NULL DEFAULT '',
			object_type varchar(40) NOT NULL DEFAULT '',
			object_id bigint(20) unsigned NOT NULL DEFAULT 0,
			title varchar(255) NOT NULL DEFAULT '',
			source varchar(20) NOT NULL DEFAULT '',
			ip varchar(45) NOT NULL DEFAULT '',
			PRIMARY KEY  (id),
			KEY user_at (user_id,at)
		) " . $wpdb->get_charset_collate() . ';'
	);
}

/** Where the request came from: web, app, api, whatsapp, cli, cron. */
function flxr_activity_source(): string {
	if ( defined( 'WP_CLI' ) && WP_CLI ) {
		return 'cli';
	}
	if ( wp_doing_cron() ) {
		return 'cron';
	}
	if ( function_exists( 'flxapp_current_token' ) && flxapp_current_token() ) {
		return 'app';
	}
	if ( ( defined( 'REST_REQUEST' ) && REST_REQUEST ) || ( function_exists( 'is_graphql_http_request' ) && is_graphql_http_request() ) ) {
		return 'api';
	}
	return 'web';
}

function flxr_activity_ip(): string {
	$ip = (string) ( $_SERVER['REMOTE_ADDR'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
	return false !== filter_var( $ip, FILTER_VALIDATE_IP ) ? $ip : '';
}

/**
 * Writes one row. The same action on the same object by the same user within 2 minutes updates the time of the
 * earlier row instead (an editor saving every few seconds is one line).
 *
 * @param string              $action Action key (login, post_updated …).
 * @param array<string,mixed> $a      user_id (default: signed-in user), object_type, object_id, title, source.
 */
function flxr_activity_log( string $action, array $a = array() ): int {
	global $wpdb;
	$uid = isset( $a['user_id'] ) ? (int) $a['user_id'] : get_current_user_id();
	if ( $uid <= 0 || '' === $action || get_option( 'flxr_db_version' ) < 7 ) {
		return 0;
	}
	$t    = flxr_activity_table();
	$now  = gmdate( 'Y-m-d H:i:s' );
	$type = substr( sanitize_key( (string) ( $a['object_type'] ?? '' ) ), 0, 40 );
	$oid  = max( 0, (int) ( $a['object_id'] ?? 0 ) );
	$act  = substr( sanitize_key( $action ), 0, 60 );
	// phpcs:disable WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$prev = $wpdb->get_row( $wpdb->prepare( "SELECT id, action, object_type, object_id, at FROM {$t} WHERE user_id = %d ORDER BY id DESC LIMIT 1", $uid ), ARRAY_A );
	if ( $prev && $oid && $prev['action'] === $act && $prev['object_type'] === $type && (int) $prev['object_id'] === $oid && strtotime( $prev['at'] . ' UTC' ) > time() - 120 ) {
		$wpdb->update( $t, array( 'at' => $now ), array( 'id' => (int) $prev['id'] ) );
		return (int) $prev['id'];
	}
	$wpdb->insert(
		$t,
		array(
			'user_id'     => $uid,
			'at'          => $now,
			'action'      => $act,
			'object_type' => $type,
			'object_id'   => $oid,
			'title'       => mb_substr( wp_strip_all_tags( (string) ( $a['title'] ?? '' ) ), 0, 250 ),
			'source'      => substr( sanitize_key( (string) ( $a['source'] ?? flxr_activity_source() ) ), 0, 20 ),
			'ip'          => flxr_activity_ip(),
		)
	);
	$id = (int) $wpdb->insert_id;
	if ( 1 === wp_rand( 1, 200 ) ) {
		$days = max( 7, (int) apply_filters( 'flxr_activity_days', FLXR_ACTIVITY_DAYS ) );
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$t} WHERE at < %s LIMIT 5000", gmdate( 'Y-m-d H:i:s', time() - $days * DAY_IN_SECONDS ) ) );
	}
	// phpcs:enable
	return $id;
}

/**
 * A page of a user's activity, newest first.
 *
 * @return array{items: list<array<string,mixed>>, total: int}
 */
function flxr_activity_rows( int $user_id, int $offset, int $limit ): array {
	global $wpdb;
	if ( $user_id <= 0 || get_option( 'flxr_db_version' ) < 7 ) {
		return array(
			'items' => array(),
			'total' => 0,
		);
	}
	$t = flxr_activity_table();
	// phpcs:disable WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$rows  = (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$t} WHERE user_id = %d ORDER BY at DESC, id DESC LIMIT %d OFFSET %d", $user_id, max( 1, $limit ), max( 0, $offset ) ), ARRAY_A );
	$total = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$t} WHERE user_id = %d", $user_id ) );
	// phpcs:enable
	return array(
		'items' => array_map( 'flxr_activity_view', $rows ),
		'total' => $total,
	);
}

/**
 * One row for the screen: label in the viewer's language, link when the object still exists.
 *
 * @param array<string,mixed> $r Table row.
 * @return array<string,mixed>
 */
function flxr_activity_view( array $r ): array {
	$labels = flxr_activity_labels();
	$action = (string) $r['action'];
	$label  = $labels[ $action ] ?? (string) apply_filters( 'flxr_activity_label', ucfirst( str_replace( '_', ' ', $action ) ), $action );
	$url    = '';
	$oid    = (int) $r['object_id'];
	if ( $oid && 'post' === $r['object_type'] && get_post( $oid ) && current_user_can( 'edit_post', $oid ) ) {
		$url = (string) get_edit_post_link( $oid, 'raw' );
	} elseif ( $oid && 'user' === $r['object_type'] && get_userdata( $oid ) ) {
		$url = (string) get_edit_user_link( $oid );
	}
	return array(
		'id'         => (int) $r['id'],
		'at'         => str_replace( ' ', 'T', (string) $r['at'] ) . 'Z',
		'action'     => $action,
		'label'      => $label,
		'title'      => '' !== (string) $r['title'] ? (string) $r['title'] : null,
		'objectType' => '' !== (string) $r['object_type'] ? (string) $r['object_type'] : null,
		'objectId'   => $oid ? $oid : null,
		'url'        => (string) apply_filters( 'flxr_activity_url', $url, $r ),
		'source'     => (string) $r['source'],
		'ip'         => '' !== (string) $r['ip'] ? (string) $r['ip'] : null,
	);
}

/** Action names in the viewer's language. */
function flxr_activity_labels(): array {
	return array(
		'login'              => __( 'Signed in', 'flx-roles' ),
		'login_failed'       => __( 'Failed sign-in attempt', 'flx-roles' ),
		'login_blocked'      => __( 'Sign-in refused: account inactive', 'flx-roles' ),
		'logout'             => __( 'Signed out', 'flx-roles' ),
		'password_reset'     => __( 'Reset the password', 'flx-roles' ),
		'post_created'       => __( 'Added content', 'flx-roles' ),
		'post_updated'       => __( 'Changed content', 'flx-roles' ),
		'post_published'     => __( 'Published content', 'flx-roles' ),
		'post_trashed'       => __( 'Moved content to the trash', 'flx-roles' ),
		'post_deleted'       => __( 'Deleted content', 'flx-roles' ),
		'user_created'       => __( 'Added a user', 'flx-roles' ),
		'user_updated'       => __( 'Changed a user', 'flx-roles' ),
		'user_deleted'       => __( 'Deleted a user', 'flx-roles' ),
		'user_role'          => __( 'Changed a user\'s role', 'flx-roles' ),
		'user_deactivated'   => __( 'Made a user inactive', 'flx-roles' ),
		'user_activated'     => __( 'Made a user active', 'flx-roles' ),
		'user_access'        => __( 'Changed a user\'s access', 'flx-roles' ),
		'user_password_set'  => __( 'Set a temporary password', 'flx-roles' ),
		'user_login_sent'    => __( 'Sent sign-in details', 'flx-roles' ),
		'password_changed'   => __( 'Chose a new password', 'flx-roles' ),
		'2fa_on'             => __( 'Turned on a verification method', 'flx-roles' ),
		'2fa_off'            => __( 'Turned off a verification method', 'flx-roles' ),
		'2fa_backup'         => __( 'Created new backup codes', 'flx-roles' ),
		'2fa_reset'          => __( 'Two-step verification was reset', 'flx-roles' ),
		'2fa_policy'         => __( 'Changed the two-step verification settings', 'flx-roles' ),
		'plugin_activated'   => __( 'Turned on a plugin', 'flx-roles' ),
		'plugin_deactivated' => __( 'Turned off a plugin', 'flx-roles' ),
		'theme_switched'     => __( 'Changed the theme', 'flx-roles' ),
		'donation_updated'   => __( 'Changed a donation', 'flx-roles' ),
		'donation_type'      => __( 'Saved a donation type', 'flx-roles' ),
		'contact_created'    => __( 'Added a contact', 'flx-roles' ),
		'contact_updated'    => __( 'Changed a contact', 'flx-roles' ),
		'contact_deleted'    => __( 'Deleted a contact', 'flx-roles' ),
		'event_saved'        => __( 'Saved an event', 'flx-roles' ),
		'event_deleted'      => __( 'Deleted an event', 'flx-roles' ),
		'staff_payment'      => __( 'Reported a payment on WhatsApp', 'flx-roles' ),
	);
}

/* ---------------------------------------------------------------- what is recorded */

/* Packages: do_action( 'flx_activity', $action, $args ). */
add_action(
	'flx_activity',
	static function ( $action, $args = array() ) {
		flxr_activity_log( (string) $action, is_array( $args ) ? $args : array() );
	},
	10,
	2
);

add_action(
	'wp_login',
	static function ( $login, $user ) {
		if ( $user instanceof WP_User ) {
			flxr_activity_log( 'login', array( 'user_id' => $user->ID ) );
		}
	},
	10,
	2
);
add_action(
	'flxapp_otp_login',
	static function ( $user_id ) {
		flxr_activity_log(
			'login',
			array(
				'user_id' => (int) $user_id,
				'source'  => 'app',
			)
		);
	}
);
add_action(
	'wp_logout',
	static function ( $user_id = 0 ) {
		flxr_activity_log( 'logout', array( 'user_id' => (int) $user_id ) );
	}
);
add_action(
	'wp_login_failed',
	static function ( $login, $error = null ) {
		$login = (string) $login;
		$u     = is_email( $login ) ? get_user_by( 'email', $login ) : get_user_by( 'login', $login );
		if ( $u instanceof WP_User ) {
			$blocked = $error instanceof WP_Error && in_array( 'flxr_inactive', $error->get_error_codes(), true );
			flxr_activity_log( $blocked ? 'login_blocked' : 'login_failed', array( 'user_id' => $u->ID ) );
		}
	},
	10,
	2
);
add_action(
	'after_password_reset',
	static function ( $user ) {
		if ( $user instanceof WP_User ) {
			flxr_activity_log( 'password_reset', array( 'user_id' => $user->ID ) );
		}
	}
);

/** Content types worth recording: those with an admin screen; no revisions, menus, autosaves. */
function flxr_activity_post_ok( $post ): bool {
	if ( ! $post instanceof WP_Post || wp_is_post_revision( $post ) || wp_is_post_autosave( $post ) || 'auto-draft' === $post->post_status ) {
		return false;
	}
	$pt = get_post_type_object( $post->post_type );
	return $pt && $pt->show_ui && ! in_array( $post->post_type, array( 'nav_menu_item', 'wp_global_styles', 'customize_changeset', 'oembed_cache', 'user_request', 'wp_navigation' ), true );
}

function flxr_activity_post_title( WP_Post $post ): string {
	$pt    = get_post_type_object( $post->post_type );
	$title = '' !== trim( $post->post_title ) ? $post->post_title : '#' . $post->ID;
	return ( $pt ? $pt->labels->singular_name . ': ' : '' ) . $title;
}

add_action(
	'transition_post_status',
	static function ( $new, $old, $post ) {
		if ( ! flxr_activity_post_ok( $post ) || 'trash' === $new || 'inherit' === $new ) {
			return;
		}
		if ( 'publish' === $new && 'publish' !== $old ) {
			$action = 'post_published';
		} elseif ( in_array( $old, array( 'new', 'auto-draft' ), true ) ) {
			$action = 'post_created';
		} else {
			$action = 'post_updated';
		}
		flxr_activity_log(
			$action,
			array(
				'object_type' => 'post',
				'object_id'   => $post->ID,
				'title'       => flxr_activity_post_title( $post ),
			)
		);
	},
	10,
	3
);
add_action(
	'wp_trash_post',
	static function ( $id ) {
		$p = get_post( (int) $id );
		if ( flxr_activity_post_ok( $p ) ) {
			flxr_activity_log(
				'post_trashed',
				array(
					'object_type' => 'post',
					'object_id'   => $p->ID,
					'title'       => flxr_activity_post_title( $p ),
				)
			);
		}
	}
);
add_action(
	'before_delete_post',
	static function ( $id ) {
		$p = get_post( (int) $id );
		if ( flxr_activity_post_ok( $p ) ) {
			flxr_activity_log(
				'post_deleted',
				array(
					'object_type' => 'post',
					'title'       => flxr_activity_post_title( $p ),
				)
			);
		}
	}
);

/* Users changed by someone else (one's own profile save is not a line). */
function flxr_activity_user( string $action, int $user_id, string $extra = '' ): void {
	if ( get_current_user_id() === $user_id ) {
		return;
	}
	$u = get_userdata( $user_id );
	flxr_activity_log(
		$action,
		array(
			'object_type' => 'user',
			'object_id'   => $user_id,
			'title'       => ( $u ? $u->display_name : '#' . $user_id ) . ( '' !== $extra ? ' · ' . $extra : '' ),
		)
	);
}
add_action( 'user_register', static fn( $id ) => flxr_activity_user( 'user_created', (int) $id ) );
add_action( 'profile_update', static fn( $id ) => flxr_activity_user( 'user_updated', (int) $id ) );
add_action( 'delete_user', static fn( $id ) => flxr_activity_user( 'user_deleted', (int) $id ) );
add_action(
	'set_user_role',
	static function ( $id, $role ) {
		$names = wp_roles()->role_names;
		flxr_activity_user( 'user_role', (int) $id, translate_user_role( (string) ( $names[ $role ] ?? $role ) ) );
	},
	10,
	2
);
add_action(
	'flx_user_status_changed',
	static function ( $id, $active ) {
		flxr_activity_user( $active ? 'user_activated' : 'user_deactivated', (int) $id );
	},
	10,
	2
);
add_action(
	'flx_user_access_changed',
	static function ( $id, $which, $value ) {
		$what  = 'app' === $which ? __( 'App', 'flx-roles' ) : __( 'WordPress panel', 'flx-roles' );
		$state = 'on' === $value ? __( 'On', 'flx-roles' ) : ( 'off' === $value ? __( 'Off', 'flx-roles' ) : __( 'As the role', 'flx-roles' ) );
		flxr_activity_user( 'user_access', (int) $id, $what . ': ' . $state );
	},
	10,
	3
);
add_action( 'flx_user_password_set', static function ( $id ): void { flxr_activity_user( 'user_password_set', (int) $id ); } );
add_action(
	'flx_user_login_sent',
	static function ( $id, $via ) {
		flxr_activity_user( 'user_login_sent', (int) $id, 'whatsapp' === $via ? 'WhatsApp' : __( 'E-mail', 'flx-roles' ) );
	},
	10,
	2
);
add_action( 'flx_user_password_changed', static function ( $id ): void { flxr_activity_log( 'password_changed', array( 'user_id' => (int) $id ) ); } );
add_action(
	'flx_user_2fa_changed',
	static function ( $id, $what, $method ): void {
		flxr_activity_log( '2fa_' . $what, array( 'user_id' => (int) $id, 'title' => flxr_2fa_method_label( (string) $method ) ) );
	},
	10,
	3
);
add_action( 'flx_2fa_settings_changed', static function (): void { flxr_activity_log( '2fa_policy' ); } );

add_action(
	'activated_plugin',
	static function ( $p ): void {
		flxr_activity_log( 'plugin_activated', array( 'title' => (string) $p ) );
	}
);
add_action(
	'deactivated_plugin',
	static function ( $p ): void {
		flxr_activity_log( 'plugin_deactivated', array( 'title' => (string) $p ) );
	}
);
add_action(
	'switch_theme',
	static function ( $name ): void {
		flxr_activity_log( 'theme_switched', array( 'title' => (string) $name ) );
	}
);

/* FluxWP packages (their existing hooks; recorded only when a signed-in user did it). */
add_action(
	'flxb_donation_updated',
	static function ( $id, $changes = array() ) {
		$what = array_keys( array_diff_key( (array) $changes, array( 'updated_at' => 1 ) ) );
		flxr_activity_log(
			'donation_updated',
			array(
				'object_type' => 'donation',
				'object_id'   => (int) $id,
				'title'       => '#' . (int) $id . ( isset( $changes['status'] ) ? ' · ' . (string) $changes['status'] : ( $what ? ' · ' . implode( ', ', $what ) : '' ) ),
			)
		);
	},
	10,
	2
);
add_action(
	'flxb_type_saved',
	static function ( $id ) {
		$title = get_the_title( (int) $id );
		flxr_activity_log(
			'donation_type',
			array(
				'object_type' => 'donation_type',
				'object_id'   => (int) $id,
				'title'       => '' !== $title ? $title : '#' . (int) $id,
			)
		);
	}
);
add_action(
	'flxcrm_contact_created',
	static function ( $id, $row = array() ) {
		$row = (array) $row;
		flxr_activity_log(
			'contact_created',
			array(
				'object_type' => 'contact',
				'object_id'   => (int) $id,
				'title'       => trim( (string) ( $row['name'] ?? ( ( $row['first_name'] ?? '' ) . ' ' . ( $row['last_name'] ?? '' ) ) ) ),
			)
		);
	},
	10,
	2
);
add_action(
	'flxcrm_contact_updated',
	static function ( $id ) {
		flxr_activity_log(
			'contact_updated',
			array(
				'object_type' => 'contact',
				'object_id'   => (int) $id,
				'title'       => '#' . (int) $id,
			)
		);
	}
);
add_action(
	'flxcrm_contact_deleting',
	static function ( $id ) {
		flxr_activity_log(
			'contact_deleted',
			array(
				'object_type' => 'contact',
				'title'       => '#' . (int) $id,
			)
		);
	}
);
add_action(
	'flx_event_saved',
	static function ( $id, $row = array() ) {
		flxr_activity_log(
			'event_saved',
			array(
				'object_type' => 'event',
				'object_id'   => (int) $id,
				'title'       => (string) ( ( (array) $row )['name'] ?? '#' . (int) $id ),
			)
		);
	},
	10,
	2
);
add_action(
	'flx_event_deleting',
	static function ( $id, $row = array() ) {
		flxr_activity_log(
			'event_deleted',
			array(
				'object_type' => 'event',
				'title'       => (string) ( ( (array) $row )['name'] ?? '#' . (int) $id ),
			)
		);
	},
	10,
	2
);
/* WhatsApp: the staff member is who wrote (no signed-in user). */
add_action(
	'flxc_staff_payment_reported',
	static function ( $d, $paid = null, $id = array() ) {
		$uid = (int) ( ( (array) $id )['user_id'] ?? 0 );
		if ( $uid && empty( ( (array) $id )['test'] ) ) {
			flxr_activity_log(
				'staff_payment',
				array(
					'user_id'     => $uid,
					'object_type' => 'donation',
					'object_id'   => (int) ( ( (array) $d )['id'] ?? 0 ),
					'title'       => '#' . (int) ( ( (array) $d )['id'] ?? 0 ),
					'source'      => 'whatsapp',
				)
			);
		}
	},
	10,
	3
);

/* ---------------------------------------------------------------- profile: Activity tab */

add_filter(
	'flxa_profile_tabs',
	static function ( $tabs, $user ) {
		if ( ! $user instanceof WP_User || ! current_user_can( 'list_users' ) ) {
			return $tabs;
		}
		$tabs   = is_array( $tabs ) ? $tabs : array();
		$tabs[] = array(
			'id'    => 'activity',
			'label' => __( 'Activity', 'flx-roles' ),
			'icon'  => 'chart',
			'order' => 45,
			'match' => array( '#flxr-activity' ),
		);
		return $tabs;
	},
	10,
	2
);

/** Profile (another user's or one's own, for those who can list users): status, last sign-in, latest activity. */
function flxr_activity_profile_section( $user ) {
	if ( ! $user instanceof WP_User || ! current_user_can( 'list_users' ) ) {
		return;
	}
	$fmt    = get_option( 'date_format' ) . ' ' . get_option( 'time_format' );
	$last   = flxr_user_last_login( $user->ID );
	$seen   = flxr_user_last_seen( $user->ID );
	$off    = flxr_user_inactive_since( $user->ID );
	$rows   = flxr_activity_rows( (int) $user->ID, 0, 30 )['items'];
	$can_st = get_current_user_id() !== (int) $user->ID && current_user_can( 'promote_user', $user->ID );
	echo '<h2 id="flxr-activity" data-flxa-tab="activity">' . esc_html__( 'Account status and activity', 'flx-roles' ) . '</h2>';
	echo '<table class="form-table" role="presentation">';
	echo '<tr><th scope="row">' . esc_html__( 'Status', 'flx-roles' ) . '</th><td>';
	if ( $can_st ) {
		wp_nonce_field( 'flxr_status_' . $user->ID, 'flxr_status_nonce' );
		echo '<select name="flxr_status" id="flxr-status"><option value="active"' . selected( ! $off, true, false ) . '>' . esc_html__( 'Active', 'flx-roles' ) . '</option><option value="inactive"' . selected( (bool) $off, true, false ) . '>' . esc_html__( 'Inactive', 'flx-roles' ) . '</option></select>';
	} else {
		echo '<strong>' . esc_html( $off ? __( 'Inactive', 'flx-roles' ) : __( 'Active', 'flx-roles' ) ) . '</strong>';
	}
	if ( $off ) {
		/* translators: %s: date and time */
		echo ' <span class="description">' . esc_html( sprintf( __( 'since %s', 'flx-roles' ), wp_date( $fmt, $off ) ) ) . '</span>';
	}
	echo '<p class="description">' . esc_html__( 'An inactive account keeps its data but cannot sign in or use anything: open sessions end, app and API access stop, and the WhatsApp assistant treats the number like a customer.', 'flx-roles' ) . '</p>';
	echo '</td></tr>';
	foreach ( array( 'panel' => __( 'WordPress panel', 'flx-roles' ), 'app' => __( 'App', 'flx-roles' ) ) as $which => $label ) {
		$st = flxr_access_state( $user, $which );
		echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>';
		if ( $st['fixed'] ) {
			echo esc_html__( 'Always on for administrators', 'flx-roles' );
		} elseif ( $can_st ) {
			/* translators: %s: On or Off */
			$def = sprintf( __( 'As the role (%s)', 'flx-roles' ), $st['default'] ? __( 'On', 'flx-roles' ) : __( 'Off', 'flx-roles' ) );
			echo '<select name="flxr_access_' . esc_attr( $which ) . '">';
			foreach ( array( '' => $def, 'on' => __( 'On', 'flx-roles' ), 'off' => __( 'Off', 'flx-roles' ) ) as $v => $l ) {
				echo '<option value="' . esc_attr( (string) $v ) . '"' . selected( $st['override'], (string) $v, false ) . '>' . esc_html( $l ) . '</option>';
			}
			echo '</select>';
		} else {
			echo '<strong>' . esc_html( $st['effective'] ? __( 'On', 'flx-roles' ) : __( 'Off', 'flx-roles' ) ) . '</strong>';
		}
		echo '<p class="description">' . esc_html( 'panel' === $which ? __( 'wp-admin. When off they still use their own account, the app and the WhatsApp assistant.', 'flx-roles' ) : __( 'FluxWP app on the phone and computer. Turning it off ends app sessions.', 'flx-roles' ) ) . '</p></td></tr>';
	}
	if ( $can_st ) {
		echo '<tr><th scope="row">' . esc_html__( 'Password', 'flx-roles' ) . '</th><td>';
		if ( flxr_must_change_password( $user->ID ) ) {
			echo '<p>' . esc_html__( 'Temporary: they choose a new one at the next sign-in', 'flx-roles' ) . '</p>';
		}
		echo '<label><input type="checkbox" name="flxr_pw_temp" value="1" checked> ' . esc_html__( 'A password I set above under "New password" is temporary: they choose their own at the next sign-in.', 'flx-roles' ) . '</label></td></tr>';
	}
	echo '<tr><th scope="row">' . esc_html__( 'Last sign-in', 'flx-roles' ) . '</th><td>' . esc_html( $last ? wp_date( $fmt, $last ) : __( 'Never', 'flx-roles' ) ) . '</td></tr>';
	echo '<tr><th scope="row">' . esc_html__( 'Last seen', 'flx-roles' ) . '</th><td>' . esc_html( $seen ? wp_date( $fmt, $seen ) : '—' ) . '</td></tr>';
	echo '<tr><th scope="row">' . esc_html__( 'Recent activity', 'flx-roles' ) . '</th><td>';
	if ( ! $rows ) {
		echo '<p class="description">' . esc_html__( 'Nothing recorded yet.', 'flx-roles' ) . '</p>';
	} else {
		echo '<ul class="flxr-activity">';
		foreach ( $rows as $r ) {
			$when  = wp_date( $fmt, (int) strtotime( (string) $r['at'] ) );
			$title = (string) ( $r['title'] ?? '' );
			echo '<li><time>' . esc_html( $when ) . '</time> · <strong>' . esc_html( (string) $r['label'] ) . '</strong>';
			if ( '' !== $title ) {
				echo ': ' . ( '' !== $r['url'] ? '<a href="' . esc_url( (string) $r['url'] ) . '">' . esc_html( $title ) . '</a>' : esc_html( $title ) );
			}
			echo '</li>';
		}
		echo '</ul>';
	}
	echo '</td></tr></table>';
}
add_action( 'show_user_profile', 'flxr_activity_profile_section', 30 );
add_action( 'edit_user_profile', 'flxr_activity_profile_section', 30 );

/* Saving the status select on another user's profile. */
add_action(
	'edit_user_profile_update',
	static function ( $user_id ) {
		if ( ! isset( $_POST['flxr_status_nonce'], $_POST['flxr_status'] ) ) {
			return;
		}
		check_admin_referer( 'flxr_status_' . (int) $user_id, 'flxr_status_nonce' );
		foreach ( array( 'panel', 'app' ) as $which ) {
			if ( isset( $_POST[ 'flxr_access_' . $which ] ) ) {
				$v = sanitize_key( wp_unslash( $_POST[ 'flxr_access_' . $which ] ) );
				flxr_set_access( (int) $user_id, $which, $v );
			}
		}
		$active = 'inactive' !== sanitize_key( wp_unslash( $_POST['flxr_status'] ) );
		if ( flxr_user_active( (int) $user_id ) === $active ) {
			return;
		}
		$r = flxr_set_user_active( (int) $user_id, $active );
		if ( is_wp_error( $r ) ) {
			add_action(
				'user_profile_update_errors',
				static function ( $errors ) use ( $r ) {
					$errors->add( $r->get_error_code(), $r->get_error_message() );
				}
			);
		}
	}
);
