<?php
defined( 'ABSPATH' ) || exit;

/**
 * 1.80.0: every WhatsApp account (connection) keeps its own chats, messages, media, jobs and logs. They are tied together
 * by the connection id (`conn` on chats and messages, `chat_id` everywhere else). When a connection is deleted in Flux Mail
 * the data of that account goes with it; other accounts are not touched. CRM is not touched (messages are not copied there).
 */

/** Chat connection ids (flxc) that use the Flux Mail connection $mail_id. */
function flxc_conn_ids_for_mail( $mail_id ) {
	$ids = array();
	foreach ( flxc_connections() as $c ) {
		if ( 'flxi' === $c['source'] && (int) $c['provider_id'] === (int) $mail_id && (int) $mail_id > 0 ) {
			$ids[] = $c['id'];
		}
	}
	return $ids;
}

/** @return int[] Chat ids that belong to the connection. */
function flxc_conn_chat_ids( $conn_id ) {
	global $wpdb;
	return array_map( 'intval', (array) $wpdb->get_col( $wpdb->prepare( 'SELECT id FROM ' . flxc_table( 'chats' ) . ' WHERE conn = %s', $conn_id ) ) ); // phpcs:ignore
}

/**
 * What a purge would remove.
 *
 * @return array{chats:int,messages:int,media:int}
 */
function flxc_conn_data_counts( $conn_id ) {
	global $wpdb;
	$conn_id = (string) $conn_id;
	if ( '' === $conn_id ) {
		return array( 'chats' => 0, 'messages' => 0, 'media' => 0 );
	}
	$ct = flxc_table( 'chats' );
	$mt = flxc_table( 'messages' );
	// phpcs:disable WordPress.DB.PreparedSQL.NotPrepared
	return array(
		'chats'    => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $ct WHERE conn = %s", $conn_id ) ),
		'messages' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $mt WHERE conn = %s", $conn_id ) ),
		'media'    => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $mt WHERE conn = %s AND media_path <> ''", $conn_id ) ),
	);
	// phpcs:enable
}

/** Counts for a Flux Mail connection (all Chat connections that use it). */
function flxc_mail_conn_data_counts( $mail_id ) {
	$sum = array( 'chats' => 0, 'messages' => 0, 'media' => 0 );
	foreach ( flxc_conn_ids_for_mail( $mail_id ) as $id ) {
		foreach ( flxc_conn_data_counts( $id ) as $k => $n ) {
			$sum[ $k ] += $n;
		}
	}
	return $sum;
}

/**
 * Deletes everything that belongs to one connection: chats, messages, media files nobody else uses, receipts, memory,
 * jobs, reminders, contact log, avatars and the connection's own state. Returns what was removed.
 *
 * @return array{chats:int,messages:int,media:int}
 */
function flxc_purge_connection_data( $conn_id ) {
	global $wpdb;
	$conn_id = (string) $conn_id;
	$out     = array( 'chats' => 0, 'messages' => 0, 'media' => 0 );
	if ( '' === $conn_id ) {
		return $out;
	}
	$ct  = flxc_table( 'chats' );
	$mt  = flxc_table( 'messages' );
	$ids = flxc_conn_chat_ids( $conn_id );

	// phpcs:disable WordPress.DB.PreparedSQL.NotPrepared,WordPress.DB.PreparedSQLPlaceholders.UnfinishedPrepare
	// Media files first (read paths before the rows go). A file shared with another account's message stays.
	$paths = array_unique( (array) $wpdb->get_col( $wpdb->prepare( "SELECT DISTINCT media_path FROM $mt WHERE conn = %s AND media_path <> ''", $conn_id ) ) );
	$out['messages'] = (int) $wpdb->query( $wpdb->prepare( "DELETE FROM $mt WHERE conn = %s", $conn_id ) );
	foreach ( array_chunk( $ids, 500 ) as $chunk ) {
		$in = implode( ',', $chunk );
		$wpdb->query( "DELETE FROM $mt WHERE chat_id IN ($in)" );
		foreach ( array( 'receipts', 'jobs', 'reminders', 'contact_log' ) as $t ) {
			$wpdb->query( 'DELETE FROM ' . flxc_table( $t ) . " WHERE chat_id IN ($in)" );
		}
		// The dekont ledger backs donation records: those stay (detached), the rest goes.
		$dk = flxc_table( 'dekonts' );
		$wpdb->query( "DELETE FROM $dk WHERE donation_id = 0 AND chat_id IN ($in)" );
		$wpdb->query( "UPDATE $dk SET chat_id = 0, message_id = 0 WHERE chat_id IN ($in)" );
		$wpdb->query( 'UPDATE ' . flxc_table( 'blocklist' ) . " SET chat_id = 0 WHERE chat_id IN ($in)" );
		flxc_purge_memory_for_chats( $chunk, $conn_id );
	}
	$out['chats'] = (int) $wpdb->query( $wpdb->prepare( "DELETE FROM $ct WHERE conn = %s", $conn_id ) );
	// phpcs:enable

	foreach ( $paths as $p ) {
		if ( flxc_media_release( $p ) ) {
			++$out['media'];
		}
	}
	flxc_purge_avatars( $ids );

	delete_option( 'flxc_last_webhook_' . $conn_id );
	$state = get_option( 'flxc_conn_state', array() );
	if ( is_array( $state ) && isset( $state[ $conn_id ] ) ) {
		unset( $state[ $conn_id ] );
		update_option( 'flxc_conn_state', $state, false );
	}
	$health = get_option( 'flxc_line_health', array() );
	if ( is_array( $health ) && isset( $health[ $conn_id ] ) ) {
		unset( $health[ $conn_id ] );
		update_option( 'flxc_line_health', $health, false );
	}
	update_option( 'flxc_conn_rev', flxc_rev(), false );
	FLXC_Chat_Service::changed();
	flxc_realtime_ping();
	do_action( 'flxc_connection_purged', $conn_id, $out );
	return $out;
}

/**
 * Person memory is shared by phone across accounts: it goes only when the person has no chat on another account;
 * otherwise the row just points at that other chat.
 */
function flxc_purge_memory_for_chats( array $chat_ids, $conn_id ) {
	global $wpdb;
	$mem = flxc_table( 'memory' );
	$ct  = flxc_table( 'chats' );
	$in  = implode( ',', array_map( 'intval', $chat_ids ) );
	if ( '' === $in ) {
		return;
	}
	// phpcs:disable WordPress.DB.PreparedSQL.NotPrepared
	$rows = (array) $wpdb->get_results( "SELECT DISTINCT who FROM $mem WHERE chat_id IN ($in)", ARRAY_A );
	foreach ( $rows as $r ) {
		$who   = (string) $r['who'];
		$other = 0;
		if ( 0 === strpos( $who, 'p:' ) ) {
			$other = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $ct WHERE phone = %s AND conn <> %s ORDER BY last_ts DESC LIMIT 1", substr( $who, 2 ), $conn_id ) );
		}
		if ( $other ) {
			$wpdb->query( $wpdb->prepare( "UPDATE $mem SET chat_id = %d WHERE who = %s AND chat_id IN ($in)", $other, $who ) );
		} else {
			$wpdb->query( $wpdb->prepare( "DELETE FROM $mem WHERE who = %s AND chat_id IN ($in)", $who ) );
		}
	}
	// phpcs:enable
}

function flxc_purge_avatars( array $chat_ids ) {
	if ( ! $chat_ids ) {
		return;
	}
	$dir = flxc_media_dir() . '/avatars';
	if ( ! is_dir( $dir ) ) {
		return;
	}
	$want = array_flip( array_map( 'strval', $chat_ids ) );
	foreach ( (array) scandir( $dir ) as $name ) {
		if ( preg_match( '/^(\d+)-[a-f0-9]{10}\.(jpg|png|webp)$/', (string) $name, $m ) && isset( $want[ $m[1] ] ) ) {
			wp_delete_file( $dir . '/' . $name );
		}
	}
	flxc_avatar_file( 0, true );
}

/** Removes the connection from Chat settings (the Flux Mail one it pointed at is gone). */
function flxc_remove_connection_entry( $conn_id ) {
	$s    = flxc_settings();
	$keep = array();
	foreach ( (array) ( $s['connections'] ?? array() ) as $c ) {
		if ( is_array( $c ) && (string) ( $c['id'] ?? '' ) !== (string) $conn_id ) {
			$keep[] = $c;
		}
	}
	$s['connections'] = $keep;
	update_option( 'flxc_settings', $s, false );
	flxc_settings( true );
}

/**
 * Flux Mail deleted a connection ("Delete" or "Also delete from the server"): this account's Chat data goes too.
 * Hooked late so other listeners see the connection state first.
 */
add_action(
	'flxi_connection_deleted',
	function ( $mail_id, $opts = array() ) {
		// Data goes only when the admin ticked "Also delete Flux Chat data"; otherwise the account's chats stay readable.
		if ( empty( $opts['purge_chat'] ) ) {
			return;
		}
		foreach ( flxc_conn_ids_for_mail( $mail_id ) as $conn_id ) {
			flxc_purge_connection_data( $conn_id );
			flxc_remove_connection_entry( $conn_id );
		}
	},
	20,
	2
);

/** Tick box on Flux Mail's delete buttons (only when the account has Chat data). */
add_filter(
	'flxi_connection_delete_options',
	function ( $opts, $mail_id ) {
		$n = flxc_mail_conn_data_counts( $mail_id );
		if ( $n['chats'] || $n['messages'] ) {
			$opts['purge_chat'] = __( 'Also delete this account\'s Flux Chat data', 'flx-chat' );
		}
		return $opts;
	},
	10,
	2
);

/** Flux Mail's delete confirmation shows how much Chat data goes. */
add_filter(
	'flxi_connection_delete_notice',
	function ( $text, $mail_id ) {
		$n = flxc_mail_conn_data_counts( $mail_id );
		if ( ! $n['chats'] && ! $n['messages'] ) {
			return $text;
		}
		/* translators: 1: chat count, 2: message count, 3: media file count */
		$msg = sprintf( __( 'Flux Chat has %1$s chats, %2$s messages and %3$s media files for this account. They are deleted only if you tick "Also delete this account\'s Flux Chat data"; otherwise they stay. Other accounts are not affected.', 'flx-chat' ), number_format_i18n( $n['chats'] ), number_format_i18n( $n['messages'] ), number_format_i18n( $n['media'] ) );
		return trim( (string) $text . "\n\n" . $msg );
	},
	10,
	2
);
