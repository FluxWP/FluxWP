<?php
/**
 * 1.88.0: one person, one chat; old accounts fold into the others.
 *
 * - Same number, one chat: a person who writes to two WhatsApp accounts (Evolution, GOWA, OpenWA…) has one chat. Every
 *   message keeps the account it came through (`messages.conn`); the chat's `conn` is the account replies go from.
 *   By default that is the account the person last wrote to; an agent can pin another one (meta `send_conn`).
 *   Groups and site chats are not merged (a group belongs to its account).
 * - Disconnected accounts are not tried: replies go from the pinned / last / default account that is still connected.
 * - An account whose line is gone (Evolution removed, number changed) is archived: "Merge into" moves its chats to another
 *   account, "Add to general inbox" keeps them where they are. Either way the history stays and the account is no longer
 *   a separate account in the call center.
 *
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

/** Merge chats of the same number across accounts (setting, on by default). */
function flxc_unify_on() {
	return (bool) flxc_setting( 'unify_phone' );
}

/** Does cross-account matching apply to this account + id: individual (not group/broadcast) chats on a WhatsApp line. */
function flxc_unify_applies( $conn, $jid ) {
	$jid = (string) $jid;
	return flxc_unify_on() && '' !== $jid && ! flxc_is_group_jid( $jid ) && false === strpos( $jid, '@broadcast' ) && ! flxc_is_virtual_conn( (string) $conn );
}

/**
 * The same person's chat on another account.
 *
 * @param string $field jid | phone | alias
 * @return array|null
 */
function flxc_find_unified_chat( $field, $value, $conn ) {
	global $wpdb;
	$value = (string) $value;
	if ( '' === $value ) {
		return null;
	}
	$t = flxc_table( 'chats' );
	// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	if ( 'alias' === $field ) {
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE conn <> %s AND meta LIKE %s ORDER BY last_ts DESC LIMIT 5", (string) $conn, '%' . $wpdb->esc_like( '"' . $value . '"' ) . '%' ), ARRAY_A );
	} elseif ( 'phone' === $field ) {
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE conn <> %s AND phone = %s ORDER BY last_ts DESC LIMIT 5", (string) $conn, $value ), ARRAY_A );
	} else {
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE conn <> %s AND jid = %s ORDER BY last_ts DESC LIMIT 5", (string) $conn, $value ), ARRAY_A );
	}
	// phpcs:enable
	foreach ( (array) $rows as $r ) {
		if ( ! flxc_is_group_jid( (string) $r['jid'] ) && ! flxc_is_virtual_conn( (string) $r['conn'] ) ) {
			return $r;
		}
	}
	return null;
}

/**
 * Can this account send now: live (not archived), its settings are complete and the line is not known to be down.
 * An unknown state counts as usable (a fresh line has none yet).
 */
function flxc_conn_usable( $id, $reset = false ) {
	static $memo = array();
	if ( $reset ) {
		$memo = array();
		return false;
	}
	$id = (string) $id;
	if ( isset( $memo[ $id ] ) ) {
		return $memo[ $id ];
	}
	$c = '' === $id ? null : flxc_get_connection( $id );
	if ( ! $c || ! empty( $c['archived'] ) ) {
		$memo[ $id ] = false;
		return false;
	}
	if ( flxc_is_virtual_conn( $c ) ) {
		$memo[ $id ] = true;
		return true;
	}
	if ( is_wp_error( flxc_connection_config( $c ) ) ) {
		$memo[ $id ] = false;
		return false;
	}
	$state = flxc_connection_effective_state( $id );
	$ok    = ! in_array( $state, array( 'close', 'closed', 'refused' ), true );
	if ( $ok && 'open' !== $state && function_exists( 'flxc_line_health' ) ) {
		$ok = ! in_array( (string) flxc_line_health( $id )['kind'], array( 'logged_out', 'removed', 'qr' ), true );
	}
	$memo[ $id ] = $ok;
	return $ok;
}

/**
 * Account a reply goes from.
 * Pinned (if connected) → chat's account (if connected) → the latest connected account this person wrote through →
 * default connected account. When nothing is connected the chat's own account is tried only if it still exists;
 * an archived or deleted account is never tried.
 *
 * @param array<string,mixed> $chat Chat row.
 * @return string|WP_Error connection id
 */
function flxc_chat_reply_conn( array $chat ) {
	global $wpdb;
	$cur = (string) ( $chat['conn'] ?? '' );
	if ( flxc_is_virtual_conn( $cur ) ) {
		return $cur;
	}
	$group = flxc_is_group_jid( (string) ( $chat['jid'] ?? '' ) );
	if ( ! $group ) {
		$meta = flxc_decode( $chat['meta'] ?? '' );
		$pin  = (string) ( $meta['send_conn'] ?? '' );
		if ( '' !== $pin && flxc_conn_usable( $pin ) ) {
			return $pin;
		}
	}
	if ( flxc_conn_usable( $cur ) ) {
		return $cur;
	}
	if ( ! $group ) {
		// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$used = (array) $wpdb->get_col( $wpdb->prepare( 'SELECT conn FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND conn <> '' AND conn <> %s GROUP BY conn ORDER BY MAX(ts) DESC LIMIT 10", (int) $chat['id'], $cur ) );
		foreach ( $used as $id ) {
			if ( ! flxc_is_virtual_conn( (string) $id ) && flxc_conn_usable( (string) $id ) ) {
				return (string) $id;
			}
		}
		foreach ( flxc_connections() as $c ) {
			if ( ! flxc_is_virtual_conn( $c ) && flxc_conn_usable( $c['id'] ) ) {
				return (string) $c['id'];
			}
		}
	}
	// Nothing known to be connected: the chat's own account is tried only while it still exists and is set up
	// (its state may simply be stale). A merged or deleted account is not tried.
	$own = flxc_get_connection( $cur );
	if ( $own && empty( $own['archived'] ) && ! is_wp_error( flxc_connection_config( $own ) ) ) {
		return $cur;
	}
	return new WP_Error( 'flxc_no_line', __( 'No connected WhatsApp account to send from. Connect an account or merge this one into a connected account (Call center › Settings › Connections).', 'flx-chat' ), array( 'status' => 409 ) );
}

/**
 * Points the chat at another account (replies go from there). Skips when that account already has a chat with the same id
 * (an old duplicate the background merge has not reached yet).
 */
function flxc_chat_set_conn( array $chat, $conn ) {
	global $wpdb;
	$conn = (string) $conn;
	if ( '' === $conn || $conn === (string) $chat['conn'] ) {
		return true;
	}
	$t = flxc_table( 'chats' );
	// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$clash = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $t WHERE conn = %s AND jid = %s AND id <> %d", $conn, (string) $chat['jid'], (int) $chat['id'] ) );
	if ( $clash ) {
		return false;
	}
	flxc_update_chat( (int) $chat['id'], array( 'conn' => $conn ) );
	return true;
}

/**
 * An individual chat found through another account (`flxc_ensure_chat`): replies follow the account the person used last,
 * unless an agent pinned one that is still connected.
 */
function flxc_chat_follow_conn( array $chat, $conn ) {
	$conn = (string) $conn;
	if ( $conn === (string) $chat['conn'] || ! flxc_unify_applies( $conn, (string) $chat['jid'] ) || ! flxc_conn_usable( $conn ) ) {
		return $chat;
	}
	$meta = flxc_decode( $chat['meta'] ?? '' );
	$pin  = (string) ( $meta['send_conn'] ?? '' );
	if ( '' !== $pin && flxc_conn_usable( $pin ) ) {
		return $chat;
	}
	if ( flxc_chat_set_conn( $chat, $conn ) ) {
		$chat['conn'] = $conn;
	}
	return $chat;
}

/**
 * Agent picks the reply account ('' = automatic: the account the person last wrote to).
 *
 * @param array<string,mixed> $chat Chat row.
 * @return array<string,mixed>|WP_Error chat
 */
function flxc_chat_pin_conn( array $chat, $conn ) {
	$conn = sanitize_key( (string) $conn );
	if ( flxc_is_virtual_conn( (string) $chat['conn'] ) || flxc_is_group_jid( (string) $chat['jid'] ) ) {
		return new WP_Error( 'flxc_conn_fixed', __( 'Group and site chats reply from their own account.', 'flx-chat' ), array( 'status' => 400 ) );
	}
	$meta = flxc_decode( $chat['meta'] ?? '' );
	if ( '' === $conn ) {
		unset( $meta['send_conn'] );
		flxc_update_chat( (int) $chat['id'], array( 'meta' => flxc_json( $meta ) ) );
		$fresh = flxc_get_chat( (int) $chat['id'] );
		return is_array( $fresh ) ? $fresh : $chat;
	}
	$c = flxc_get_connection( $conn );
	if ( ! $c || ! empty( $c['archived'] ) || flxc_is_virtual_conn( $c ) ) {
		return new WP_Error( 'flxc_conn', __( 'WhatsApp connection not found. Add one under Settings › Connections.', 'flx-chat' ), array( 'status' => 404 ) );
	}
	$meta['send_conn'] = $conn;
	flxc_update_chat( (int) $chat['id'], array( 'meta' => flxc_json( $meta ) ) );
	$fresh = flxc_get_chat( (int) $chat['id'] );
	if ( is_array( $fresh ) ) {
		flxc_chat_set_conn( $fresh, $conn );
	}
	$out = flxc_get_chat( (int) $chat['id'] );
	return is_array( $out ) ? $out : $chat;
}

/**
 * Pinned reply account of a chat ('' = automatic).
 *
 * @param array<string,mixed> $chat Chat row.
 */
function flxc_chat_pinned_conn( array $chat ) {
	$meta = flxc_decode( $chat['meta'] ?? '' );
	return (string) ( $meta['send_conn'] ?? '' );
}

/* ---------- Background merge of the same number across accounts ---------- */

/**
 * Merges up to $limit people who still have chats on more than one account. The chat with the latest activity stays.
 *
 * @return int people merged
 */
function flxc_unify_batch( $limit = 100 ) {
	global $wpdb;
	if ( ! flxc_unify_on() ) {
		return 0;
	}
	$t     = flxc_table( 'chats' );
	$limit = max( 1, (int) $limit );
	// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$groups = array();
	foreach ( (array) $wpdb->get_col( $wpdb->prepare( "SELECT phone FROM $t WHERE phone <> '' AND jid NOT LIKE %s GROUP BY phone HAVING COUNT(DISTINCT conn) > 1 LIMIT %d", '%@g.us', $limit ) ) as $p ) {
		$groups[] = array( 'phone', (string) $p );
	}
	foreach ( (array) $wpdb->get_col( $wpdb->prepare( "SELECT jid FROM $t WHERE phone = '' AND jid LIKE %s GROUP BY jid HAVING COUNT(DISTINCT conn) > 1 LIMIT %d", '%@lid', $limit ) ) as $j ) {
		$groups[] = array( 'jid', (string) $j );
	}
	$done = 0;
	foreach ( $groups as $g ) {
		$rows = 'phone' === $g[0]
			? $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE phone = %s ORDER BY last_ts DESC, id DESC", $g[1] ), ARRAY_A )
			: $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE jid = %s ORDER BY last_ts DESC, id DESC", $g[1] ), ARRAY_A );
		$rows = array_values(
			array_filter(
				(array) $rows,
				static function ( $r ) {
					return ! flxc_is_group_jid( (string) $r['jid'] ) && ! flxc_is_virtual_conn( (string) $r['conn'] );
				}
			)
		);
		if ( count( $rows ) < 2 ) {
			continue;
		}
		$dst    = (int) $rows[0]['id'];
		$merged = false;
		foreach ( array_slice( $rows, 1 ) as $src ) {
			$r = flxc_merge_chats( (int) $src['id'], $dst, 0 );
			if ( is_array( $r ) ) {
				$dst    = (int) $r['id'];
				$merged = true;
			}
		}
		if ( $merged ) {
			flxc_chat_settle_conn( $dst );
			++$done; // a person that cannot be merged (e.g. two different numbers on one @lid) does not keep the loop going
		}
	}
	// phpcs:enable
	return $done;
}

/** After a merge: the surviving chat replies from a connected account (its own if connected, else the latest used). */
function flxc_chat_settle_conn( $chat_id ) {
	$chat = flxc_get_chat( (int) $chat_id );
	if ( ! is_array( $chat ) || flxc_conn_usable( (string) $chat['conn'] ) ) {
		return;
	}
	$to = flxc_chat_reply_conn( $chat );
	if ( is_string( $to ) && $to !== (string) $chat['conn'] ) {
		flxc_chat_set_conn( $chat, $to );
	}
}

/** Runs the background merge in admin requests until no duplicates are left (once per setting change). */
const FLXC_UNIFY_REV = 1;

add_action(
	'admin_init',
	function () {
		if ( ! flxc_unify_on() || (int) get_option( 'flxc_unify_rev' ) >= FLXC_UNIFY_REV || get_transient( 'flxc_unify_lock' ) ) {
			return;
		}
		set_transient( 'flxc_unify_lock', 1, MINUTE_IN_SECONDS );
		$n = flxc_unify_batch( 100 );
		if ( $n < 100 ) {
			update_option( 'flxc_unify_rev', FLXC_UNIFY_REV, false );
		}
		if ( $n ) {
			FLXC_Chat_Service::changed();
			flxc_realtime_ping();
		}
		delete_transient( 'flxc_unify_lock' );
	}
);

/* ---------- Archive (merge) an account ---------- */

/** Writes fields of one connection entry in Chat settings (secrets stay sealed as saved). */
function flxc_connection_entry_set( $conn_id, array $fields ) {
	$s     = flxc_settings();
	$found = false;
	foreach ( (array) ( $s['connections'] ?? array() ) as $i => $c ) {
		if ( is_array( $c ) && (string) ( $c['id'] ?? '' ) === (string) $conn_id ) {
			$s['connections'][ $i ] = array_merge( $c, $fields );
			$found                  = true;
		}
	}
	if ( $found ) {
		update_option( 'flxc_settings', $s, false );
		flxc_settings( true );
		update_option( 'flxc_conn_rev', flxc_rev(), false );
		flxc_conn_usable( '', true );
	}
	return $found;
}

/**
 * Folds an account into the others. With $into its chats move to that account (the same person's chats merge);
 * without it they stay where they are and reply from a connected account. History is kept; the account is no longer
 * listed, synced or sent from. Undo with flxc_unarchive_connection().
 *
 * @return array{chats:int,merged:int}|WP_Error
 */
function flxc_archive_connection( $conn_id, $into = '', $user_id = 0 ) {
	global $wpdb;
	$conn_id = sanitize_key( (string) $conn_id );
	$into    = sanitize_key( (string) $into );
	$c       = flxc_get_connection( $conn_id );
	if ( ! $c || flxc_is_virtual_conn( $c ) ) {
		return new WP_Error( 'flxc_conn', __( 'WhatsApp connection not found. Add one under Settings › Connections.', 'flx-chat' ), array( 'status' => 404 ) );
	}
	if ( '' !== $into ) {
		$to = flxc_get_connection( $into );
		if ( $into === $conn_id || ! $to || ! empty( $to['archived'] ) || flxc_is_virtual_conn( $to ) ) {
			return new WP_Error( 'flxc_merge_target', __( 'Pick another live account to merge into.', 'flx-chat' ), array( 'status' => 400 ) );
		}
	}
	$out = array( 'chats' => 0, 'merged' => 0 );
	flxc_connection_entry_set( $conn_id, array( 'archived' => time(), 'merged_into' => $into ) );

	if ( '' !== $into ) {
		$t = flxc_table( 'chats' );
		// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$rows = (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE conn = %s", $conn_id ), ARRAY_A );
		foreach ( $rows as $r ) {
			$group  = flxc_is_group_jid( (string) $r['jid'] );
			$target = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE conn = %s AND jid = %s", $into, (string) $r['jid'] ), ARRAY_A );
			if ( ! $target && ! $group && '' !== (string) $r['phone'] ) {
				$target = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE conn = %s AND phone = %s ORDER BY last_ts DESC LIMIT 1", $into, (string) $r['phone'] ), ARRAY_A );
			}
			if ( $target && ! $group ) {
				if ( is_array( flxc_merge_chats( (int) $r['id'], (int) $target['id'], (int) $user_id ) ) ) {
					++$out['merged'];
				}
				continue;
			}
			if ( ! $target ) {
				$wpdb->update( $t, array( 'conn' => $into, 'rev' => flxc_rev() ), array( 'id' => (int) $r['id'] ) );
				++$out['chats'];
			}
			// A group the target account is also in stays with the old account (groups are not merged).
		}
		// phpcs:enable
	}
	// The same people's chats on other accounts merge too.
	for ( $round = 0; $round < 20 && flxc_unify_batch( 100 ) >= 100; $round++ ) {
		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( 60 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		}
	}
	delete_option( 'flxc_unify_rev' ); // anything left is picked up in the background
	FLXC_Chat_Service::changed();
	flxc_realtime_ping();
	do_action( 'flxc_connection_archived', $conn_id, $into, $out );
	return $out;
}

/** Makes an archived account a separate account again (chats already moved stay where they are). */
function flxc_unarchive_connection( $conn_id ) {
	$c = flxc_get_connection( sanitize_key( (string) $conn_id ) );
	if ( ! $c || empty( $c['archived'] ) ) {
		return new WP_Error( 'flxc_conn', __( 'WhatsApp connection not found. Add one under Settings › Connections.', 'flx-chat' ), array( 'status' => 404 ) );
	}
	flxc_connection_entry_set( $c['id'], array( 'archived' => 0, 'merged_into' => '' ) );
	FLXC_Chat_Service::changed();
	flxc_realtime_ping();
	return true;
}

/** Archived accounts for the settings screen. */
function flxc_archived_connections() {
	$out = array();
	foreach ( flxc_connections( true ) as $c ) {
		if ( ! empty( $c['archived'] ) ) {
			$out[ $c['id'] ] = $c;
		}
	}
	return $out;
}

/**
 * Flux Mail deleted a connection and the admin kept its Chat data: the account is taken into the general inbox
 * (history stays, no separate account, replies from a connected account).
 */
add_action(
	'flxi_connection_deleted',
	function ( $mail_id, $opts = array() ) {
		if ( ! empty( $opts['purge_chat'] ) ) {
			return;
		}
		foreach ( flxc_conn_ids_for_mail( $mail_id ) as $conn_id ) {
			$c = flxc_get_connection( $conn_id );
			if ( $c && empty( $c['archived'] ) ) {
				flxc_archive_connection( $conn_id, '' );
			}
		}
	},
	21,
	2
);

/* ---------- REST (manage) ---------- */

add_action(
	'rest_api_init',
	function () {
		$perm = static function () {
			return flxc_can_manage();
		};
		register_rest_route(
			'flx-chat/v1',
			'/connections/(?P<id>[a-z0-9]+)/archive',
			array(
				'methods'             => 'POST',
				'permission_callback' => $perm,
				'callback'            => static function ( WP_REST_Request $r ) {
					$res = flxc_archive_connection( (string) $r['id'], (string) $r->get_param( 'into' ), get_current_user_id() );
					return is_wp_error( $res ) ? $res : rest_ensure_response( array( 'ok' => true ) + $res );
				},
			)
		);
		register_rest_route(
			'flx-chat/v1',
			'/connections/(?P<id>[a-z0-9]+)/unarchive',
			array(
				'methods'             => 'POST',
				'permission_callback' => $perm,
				'callback'            => static function ( WP_REST_Request $r ) {
					$res = flxc_unarchive_connection( (string) $r['id'] );
					return is_wp_error( $res ) ? $res : rest_ensure_response( array( 'ok' => true ) );
				},
			)
		);
	}
);
