<?php
/**
 * @flx-lazy
 */
defined( 'ABSPATH' ) || exit;

/* ---------- Sohbetler ---------- */

function flxc_get_chat__lazy( $id ) {
	global $wpdb;
	return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'chats' ) . ' WHERE id = %d', $id ), ARRAY_A );
}

/**
 * Chat of this account + id. 1.88.0: an individual chat is shared by every account (same number, one chat), so when this
 * account has none the same person's chat on another account is returned (flxc_unify_on).
 */
function flxc_find_chat__lazy( $conn, $jid ) {
	global $wpdb;
	$row = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'chats' ) . ' WHERE conn = %s AND jid = %s', $conn, $jid ), ARRAY_A );
	if ( ! $row && function_exists( 'flxc_unify_applies' ) && flxc_unify_applies( $conn, $jid ) ) {
		$row = flxc_find_unified_chat( 'jid', $jid, $conn );
	}
	return $row;
}

/** @lid gibi ikinci kimlikle bilinen sohbet (meta.jids). */
function flxc_find_chat_by_alias( $conn, $jid ) {
	global $wpdb;
	$row = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'chats' ) . ' WHERE conn = %s AND meta LIKE %s ORDER BY id LIMIT 1', $conn, '%' . $wpdb->esc_like( '"' . $jid . '"' ) . '%' ), ARRAY_A );
	if ( ! $row && function_exists( 'flxc_unify_applies' ) && flxc_unify_applies( $conn, $jid ) ) {
		$row = flxc_find_unified_chat( 'alias', $jid, $conn );
	}
	return $row;
}

/** Sohbetin Evolution'daki tüm kimlikleri (telefon jid'i + @lid). */
function flxc_chat_jids__lazy( $chat ) {
	$meta = flxc_decode( $chat['meta'] );
	$out  = array( (string) $chat['jid'] );
	foreach ( (array) ( $meta['jids'] ?? array() ) as $j ) {
		$out[] = (string) $j;
	}
	return array_values( array_unique( array_filter( $out ) ) );
}

function flxc_remember_alias__lazy( $chat, $jid ) {
	$jid = (string) $jid;
	if ( '' === $jid || $jid === $chat['jid'] || false === strpos( $jid, '@' ) ) {
		return;
	}
	$fresh = flxc_get_chat( (int) $chat['id'] );
	$meta  = flxc_decode( $fresh ? $fresh['meta'] : $chat['meta'] );
	$list  = (array) ( $meta['jids'] ?? array() );
	if ( in_array( $jid, $list, true ) ) {
		return;
	}
	$list[]       = $jid;
	$meta['jids'] = array_values( array_slice( $list, -10 ) );
	flxc_update_chat( (int) $chat['id'], array( 'meta' => flxc_json( $meta ) ) );
}

function flxc_find_chat_by_phone__lazy( $conn, $phone ) {
	global $wpdb;
	$row = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'chats' ) . ' WHERE conn = %s AND phone = %s ORDER BY id LIMIT 1', $conn, $phone ), ARRAY_A );
	if ( ! $row && '' !== (string) $phone && function_exists( 'flxc_unify_applies' ) && flxc_unify_applies( $conn, $phone . '@s.whatsapp.net' ) ) {
		$row = flxc_find_unified_chat( 'phone', $phone, $conn );
	}
	return $row;
}

/**
 * Sohbetin numarası WhatsApp tarafından gizlenmiş mi (@lid ve gerçek numarası yok).
 */
function flxc_is_hidden_lid_chat( $chat ) {
	if ( ! is_array( $chat ) ) {
		return false;
	}
	$jid = (string) ( $chat['jid'] ?? '' );
	if ( '@lid' !== substr( $jid, -4 ) ) {
		return false;
	}
	$cp = (string) ( $chat['phone'] ?? '' );
	return '' === $cp || flxc_lid_digits( $jid ) === $cp;
}

/**
 * Kişi hafızasını bir sohbet kimliğinden diğerine taşır (numara öğrenilince ya da sohbet birleşince).
 */
function flxc_mem_migrate( array $from_chat, array $to_chat ) {
	global $wpdb;
	$t       = flxc_table( 'memory' );
	$from_id = (int) ( $from_chat['id'] ?? 0 );
	$to_id   = (int) ( $to_chat['id'] ?? 0 );
	if ( ! $from_id || ! $to_id ) {
		return;
	}
	$from_who = function_exists( 'flxc_mem_who' )
		? flxc_mem_who( $from_chat )
		: ( '' !== (string) ( $from_chat['phone'] ?? '' ) ? 'p:' . $from_chat['phone'] : 'c:' . $from_id );
	$to_who   = function_exists( 'flxc_mem_who' )
		? flxc_mem_who( $to_chat )
		: ( '' !== (string) ( $to_chat['phone'] ?? '' ) ? 'p:' . $to_chat['phone'] : 'c:' . $to_id );

	if ( $from_who === $to_who ) {
		if ( $from_id !== $to_id ) {
			$wpdb->update( $t, array( 'chat_id' => $to_id ), array( 'chat_id' => $from_id ) );
		}
		return;
	}

	// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$rows = (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE chat_id = %d OR who = %s", $from_id, $from_who ), ARRAY_A );
	foreach ( $rows as $row ) {
		$rid = (int) $row['id'];
		if ( 'fact' === (string) $row['kind'] ) {
			// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			$dup = $wpdb->get_row( $wpdb->prepare( "SELECT id, updated_at FROM $t WHERE who = %s AND kind = 'fact' AND k = %s AND id <> %d LIMIT 1", $to_who, (string) $row['k'], $rid ), ARRAY_A );
			if ( $dup ) {
				if ( (int) $row['updated_at'] > (int) $dup['updated_at'] ) {
					$wpdb->delete( $t, array( 'id' => (int) $dup['id'] ) );
					$wpdb->update( $t, array( 'who' => $to_who, 'chat_id' => $to_id ), array( 'id' => $rid ) );
				} else {
					$wpdb->delete( $t, array( 'id' => $rid ) );
				}
				continue;
			}
		}
		$wpdb->update( $t, array( 'who' => $to_who, 'chat_id' => $to_id ), array( 'id' => $rid ) );
	}
}

/**
 * İki bireysel sohbeti tek sohbette birleştirir (ör. @lid gizli numara sohbeti + telefon sohbeti).
 * Mesajlar, ek kayıtlar, kişi hafızası ve @lid takma adları kalan sohbete taşınır; yinelenen sohbet silinir.
 *
 * @param int $source_id Kaynak sohbet.
 * @param int $target_id Hedef sohbet.
 * @param int $user_id   İşlemi yapan kullanıcı (0: sistem).
 * @return array<string,mixed>|WP_Error birleşen sohbet satırı
 */
function flxc_merge_chats__lazy( $source_id, $target_id, $user_id = 0 ) {
	global $wpdb;
	$source_id = (int) $source_id;
	$target_id = (int) $target_id;
	if ( $source_id < 1 || $target_id < 1 || $source_id === $target_id ) {
		return new WP_Error( 'flxc_merge_same', __( 'Please select a different chat to merge.', 'flx-chat' ), array( 'status' => 400 ) );
	}
	$src = flxc_get_chat( $source_id );
	$dst = flxc_get_chat( $target_id );
	if ( ! is_array( $src ) || ! is_array( $dst ) ) {
		return new WP_Error( 'flxc_not_found', __( 'Chat not found.', 'flx-chat' ), array( 'status' => 404 ) );
	}
	// 1.88.0: with "same number, one chat" two accounts' chats of one person merge too (messages keep their account).
	$cross = (string) $src['conn'] !== (string) $dst['conn'];
	if ( $cross && ( ! function_exists( 'flxc_unify_on' ) || ! flxc_unify_on() || flxc_is_virtual_conn( (string) $dst['conn'] ) ) ) {
		return new WP_Error( 'flxc_merge_conn', __( 'Only chats on the same connection can be merged.', 'flx-chat' ), array( 'status' => 400 ) );
	}
	if ( flxc_is_virtual_conn( (string) $src['conn'] ) || flxc_is_group_jid( (string) $src['jid'] ) || flxc_is_group_jid( (string) $dst['jid'] ) ) {
		return new WP_Error( 'flxc_merge_unsupported', __( 'Group or site chats cannot be merged.', 'flx-chat' ), array( 'status' => 400 ) );
	}

	$src_hidden = flxc_is_hidden_lid_chat( $src );
	$dst_hidden = flxc_is_hidden_lid_chat( $dst );
	$src_phone  = $src_hidden ? '' : (string) $src['phone'];
	$dst_phone  = $dst_hidden ? '' : (string) $dst['phone'];
	if ( '' !== $src_phone && '' !== $dst_phone && $src_phone !== $dst_phone ) {
		return new WP_Error( 'flxc_merge_phones', __( 'Chats with two different phone numbers cannot be merged.', 'flx-chat' ), array( 'status' => 400 ) );
	}

	// Gerçek numaralı (veya @s.whatsapp.net) sohbet her zaman kalsın; @lid olan onun içine taşınsın.
	$src_is_lid = '@lid' === substr( (string) $src['jid'], -4 );
	$dst_is_lid = '@lid' === substr( (string) $dst['jid'], -4 );
	if ( ( $dst_hidden && ! $src_hidden ) || ( $dst_is_lid && ! $src_is_lid ) ) {
		$tmp = $src;
		$src = $dst;
		$dst = $tmp;
	}

	$src_id    = (int) $src['id'];
	$dst_id    = (int) $dst['id'];
	$dst_phone = flxc_is_hidden_lid_chat( $dst ) ? '' : (string) $dst['phone'];
	if ( '' === $dst_phone && ! flxc_is_hidden_lid_chat( $src ) && '' !== (string) $src['phone'] ) {
		$dst_phone = (string) $src['phone'];
	}

	$t_chats = flxc_table( 'chats' );
	$t_msgs  = flxc_table( 'messages' );
	$t_rec   = flxc_table( 'receipts' );
	$t_dek   = flxc_table( 'dekonts' );
	$t_blk   = flxc_table( 'blocklist' );
	$rev     = flxc_rev();

	// Aynı wa_id iki sohbette de varsa yinelenen mesajı silmeden önce referanslarını hedefteki mesaja çevir.
	// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$dups = (array) $wpdb->get_results(
		$wpdb->prepare(
			"SELECT s.id AS src_mid, d.id AS dst_mid FROM $t_msgs s INNER JOIN $t_msgs d ON d.chat_id = %d AND d.wa_id = s.wa_id WHERE s.chat_id = %d AND s.wa_id <> ''",
			$dst_id,
			$src_id
		),
		ARRAY_A
	);
	foreach ( $dups as $dup ) {
		$smid = (int) $dup['src_mid'];
		$dmid = (int) $dup['dst_mid'];
		if ( $smid && $dmid && $smid !== $dmid ) {
			$wpdb->update( $t_rec, array( 'message_id' => $dmid ), array( 'message_id' => $smid ) );
			$wpdb->update( $t_dek, array( 'message_id' => $dmid ), array( 'message_id' => $smid ) );
			if ( flxc_dekont_ledger_table() ) {
				$wpdb->update( flxc_dekont_ledger_table(), array( 'message_id' => $dmid ), array( 'message_id' => $smid ) );
			}
			$wpdb->update( $t_msgs, array( 'quoted_id' => $dmid ), array( 'quoted_id' => $smid ) );
			$wpdb->delete( $t_msgs, array( 'id' => $smid ) );
		}
	}

	// Kalan mesajları ve bağlı tüm tabloları hedef sohbete taşı.
	// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$wpdb->query( $wpdb->prepare( "UPDATE $t_msgs SET chat_id = %d, rev = %d WHERE chat_id = %d", $dst_id, $rev, $src_id ) );
	foreach ( array( 'receipts', 'jobs', 'reminders', 'blocklist', 'dekonts', 'contact_log' ) as $tbl ) {
		$wpdb->update( flxc_table( $tbl ), array( 'chat_id' => $dst_id ), array( 'chat_id' => $src_id ) );
	}
	if ( flxc_dekont_ledger_table() ) {
		$wpdb->update( flxc_dekont_ledger_table(), array( 'chat_id' => $dst_id ), array( 'chat_id' => $src_id ) );
	}
	if ( '' !== $dst_phone ) {
		// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$wpdb->query( $wpdb->prepare( "UPDATE $t_blk SET phone = %s WHERE chat_id = %d AND phone = ''", $dst_phone, $dst_id ) );
		if ( function_exists( 'flxc_block_index' ) ) {
			flxc_block_index( true );
		}
	}

	// Meta (özellikle @lid takma adları, personel bağlantısı, asistan durumu) birleştir.
	$src_meta = flxc_decode( $src['meta'] ?? '' );
	$dst_meta = flxc_decode( $dst['meta'] ?? '' );
	$jids     = array_merge(
		(array) ( $dst_meta['jids'] ?? array() ),
		array( (string) $src['jid'] ),
		(array) ( $src_meta['jids'] ?? array() )
	);
	$jids = array_values(
		array_unique(
			array_filter(
				array_map( 'strval', $jids ),
				static function ( $j ) use ( $dst ) {
					return '' !== $j && $j !== (string) $dst['jid'] && false !== strpos( $j, '@' );
				}
			)
		)
	);
	if ( $jids ) {
		$dst_meta['jids'] = array_slice( $jids, -10 );
	}
	if ( empty( $dst_meta['staff_user'] ) && ! empty( $src_meta['staff_user'] ) ) {
		$dst_meta['staff_user'] = (int) $src_meta['staff_user'];
	}
	if ( empty( $dst_meta['blocked'] ) && ! empty( $src_meta['blocked'] ) ) {
		$dst_meta['blocked'] = $src_meta['blocked'];
	}
	if ( isset( $src_meta['bot'] ) && is_array( $src_meta['bot'] ) ) {
		$dbot = isset( $dst_meta['bot'] ) && is_array( $dst_meta['bot'] ) ? $dst_meta['bot'] : array();
		if ( ! empty( $src_meta['bot']['ai'] ) ) {
			$dbot['ai'] = 1;
		}
		foreach ( array( 'name', 'full', 'email', 'cur' ) as $bk ) {
			if ( empty( $dbot[ $bk ] ) && ! empty( $src_meta['bot'][ $bk ] ) ) {
				$dbot[ $bk ] = $src_meta['bot'][ $bk ];
			}
		}
		// 3.4.0: konuşma gizli numaralı sohbette sürüyorduysa seçilen bağış, açılan kayıt, dekont ve doğrulamalar kaybolmaz.
		$sbot = $src_meta['bot'];
		if ( (int) $src['last_in_ts'] > (int) $dst['last_in_ts'] ) {
			foreach ( array( 'order', 'order_at', 'donation', 'done_sig', 'receipt', 'prepaid', 'pay_method', 'lang', 'last_in' ) as $bk ) {
				if ( ! empty( $sbot[ $bk ] ) ) {
					$dbot[ $bk ] = $sbot[ $bk ];
				}
			}
		}
		foreach ( array( 'phones_ok', 'emails_ok' ) as $bk ) {
			if ( ! empty( $sbot[ $bk ] ) ) {
				$dbot[ $bk ] = array_values( array_unique( array_merge( (array) ( $dbot[ $bk ] ?? array() ), (array) $sbot[ $bk ] ) ) );
			}
		}
		if ( $dbot ) {
			$dst_meta['bot'] = $dbot;
		}
	}

	// Etiketler, notlar ve alanlar.
	$labels = array_values(
		array_unique(
			array_filter(
				array_merge(
					'' === (string) $dst['labels'] ? array() : explode( ',', (string) $dst['labels'] ),
					'' === (string) $src['labels'] ? array() : explode( ',', (string) $src['labels'] )
				)
			)
		)
	);
	$dst_notes = trim( (string) $dst['notes'] );
	$src_notes = trim( (string) $src['notes'] );
	if ( '' === $dst_notes ) {
		$notes = $src_notes;
	} elseif ( '' === $src_notes || $src_notes === $dst_notes ) {
		$notes = $dst_notes;
	} else {
		$notes = $dst_notes . "\n\n" . $src_notes;
	}

	// Birleşmiş mesajlardan son mesaj zamanlarını yeniden hesapla.
	// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$last_msg = $wpdb->get_row( $wpdb->prepare( "SELECT id, ts FROM $t_msgs WHERE chat_id = %d AND type <> 'reaction' ORDER BY ts DESC, id DESC LIMIT 1", $dst_id ), ARRAY_A );
	// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$last_in  = (int) $wpdb->get_var( $wpdb->prepare( "SELECT MAX(ts) FROM $t_msgs WHERE chat_id = %d AND direction = 'in'", $dst_id ) );

	$created = (string) $dst['created_at'];
	if ( '' !== (string) $src['created_at'] && ( '' === $created || (string) $src['created_at'] < $created ) ) {
		$created = (string) $src['created_at'];
	}

	$upd = array(
		'phone'        => $dst_phone,
		'name'         => '' !== trim( (string) $dst['name'] ) ? (string) $dst['name'] : (string) $src['name'],
		'push_name'    => '' !== trim( (string) $dst['push_name'] ) ? (string) $dst['push_name'] : (string) $src['push_name'],
		'avatar'       => '' !== (string) $dst['avatar'] ? (string) $dst['avatar'] : (string) $src['avatar'],
		'avatar_at'    => '' !== (string) $dst['avatar'] ? (int) $dst['avatar_at'] : (int) $src['avatar_at'],
		'labels'       => implode( ',', $labels ),
		'notes'        => $notes,
		'assigned_to'  => (int) $dst['assigned_to'] ? (int) $dst['assigned_to'] : (int) $src['assigned_to'],
		'pinned'       => ( (int) $dst['pinned'] || (int) $src['pinned'] ) ? 1 : 0,
		'unread'       => (int) $dst['unread'] + (int) $src['unread'],
		'status'       => ( 'open' === (string) $dst['status'] || 'open' === (string) $src['status'] ) ? 'open' : 'closed',
		'last_msg_id'  => $last_msg ? (int) $last_msg['id'] : 0,
		'last_ts'      => $last_msg ? (int) $last_msg['ts'] : max( (int) $dst['last_ts'], (int) $src['last_ts'] ),
		'last_in_ts'   => max( $last_in, (int) $dst['last_in_ts'], (int) $src['last_in_ts'] ),
		'last_auto_ts' => max( (int) $dst['last_auto_ts'], (int) $src['last_auto_ts'] ),
		'mem_ts'       => max( (int) $dst['mem_ts'], (int) $src['mem_ts'] ),
		'created_at'   => $created,
		'meta'         => flxc_json( $dst_meta ),
		'rev'          => flxc_rev(),
	);

	// Kişi hafızasını yeni hedef kimliğe taşı (phone güncellenmiş haliyle).
	flxc_mem_migrate( $src, array_merge( $dst, array( 'phone' => $dst_phone ) ) );

	$wpdb->update( $t_chats, $upd, array( 'id' => $dst_id ) );
	$wpdb->delete( $t_chats, array( 'id' => $src_id ) );
	if ( $cross && function_exists( 'flxc_chat_settle_conn' ) ) {
		flxc_chat_settle_conn( $dst_id ); // replies go from a connected account
	}
	flxc_realtime_ping();

	$fresh = flxc_get_chat( $dst_id );
	$by    = $user_id > 0
		? array( 'source' => 'staff', 'user_id' => (int) $user_id )
		: array( 'source' => 'system', 'user_id' => 0 );

	if ( function_exists( 'flxc_clog_add' ) ) {
		flxc_clog_add( $dst_id, 'merged', (string) $src['jid'], (string) $dst['jid'], array_merge( $by, array( 'note' => flxc_chat_title( $src ) ) ) );
	}
	if ( $fresh && function_exists( 'flxc_system_message' ) ) {
		if ( $cross ) {
			$from = flxc_get_connection( (string) $src['conn'] );
			/* translators: %s: WhatsApp account name */
			$txt = sprintf( __( 'Messages of this number on the %s account were added to this chat', 'flx-chat' ), $from ? $from['label'] : (string) $src['conn'] );
		} elseif ( $user_id > 0 ) {
			/* translators: 1: manager name, 2: merged chat label */
			$txt = sprintf( __( '%1$s merged hidden-number chat (%2$s) into this chat', 'flx-chat' ), flxc_user_name( (int) $user_id ), flxc_chat_title( $src ) );
		} else {
			/* translators: %s: merged chat label */
			$txt = sprintf( __( 'Merged duplicate hidden-number chat (%s) into this chat', 'flx-chat' ), flxc_chat_title( $src ) );
		}
		flxc_system_message( $fresh, $txt, array( 'merged_from' => $src_id, 'merged_jid' => (string) $src['jid'] ) );
	}
	do_action( 'flxc_chats_merged', $dst_id, $src_id, $src );
	$out = flxc_get_chat( $dst_id );
	return is_array( $out ) ? $out : $dst;
}

/**
 * Gizli numaralı (@lid) bir sohbete gerçek telefon numarası bağlar.
 * Aynı bağlantıda bu numarayla sohbet zaten varsa iki sohbeti birleştirir; yoksa sohbetin JID/telefonunu günceller
 * ve eski @lid kimliğini meta.jids içinde saklar (sonraki @lid mesajları bu sohbete düşer).
 *
 * @param array<string,mixed> $chat      Sohbet satırı.
 * @param string              $raw_phone Girilen telefon numarası.
 * @param int                 $user_id   İşlemi yapan kullanıcı (0: sistem).
 * @return array<string,mixed>|WP_Error güncel (veya birleşmiş) sohbet satırı
 */
function flxc_link_chat_phone( array $chat, $raw_phone, $user_id = 0 ) {
	global $wpdb;
	$chat_id = (int) ( $chat['id'] ?? 0 );
	$conn    = (string) ( $chat['conn'] ?? '' );
	$old_jid = (string) ( $chat['jid'] ?? '' );
	if ( ! $chat_id || flxc_is_virtual_conn( $conn ) || flxc_is_group_jid( $old_jid ) ) {
		return new WP_Error( 'flxc_phone_unsupported', __( 'A phone number cannot be linked to this chat.', 'flx-chat' ), array( 'status' => 400 ) );
	}
	$is_lid = '@lid' === substr( $old_jid, -4 );
	if ( ! $is_lid && '' !== (string) ( $chat['phone'] ?? '' ) ) {
		return new WP_Error( 'flxc_has_phone', __( 'This chat already has a phone number.', 'flx-chat' ), array( 'status' => 400 ) );
	}
	$phone = flxc_normalize_phone( (string) $raw_phone );
	if ( '' === $phone ) {
		return new WP_Error( 'flxc_phone', __( 'Invalid phone number.', 'flx-chat' ), array( 'status' => 400 ) );
	}

	$new_jid  = $phone . '@s.whatsapp.net';
	$existing = flxc_find_chat( $conn, $new_jid );
	if ( ! $existing ) {
		$existing = flxc_find_chat_by_phone( $conn, $phone );
	}
	if ( is_array( $existing ) && (int) $existing['id'] !== $chat_id ) {
		$merged = flxc_merge_chats( $chat_id, (int) $existing['id'], $user_id );
		if ( is_wp_error( $merged ) ) {
			return $merged;
		}
		// Hedef sohbet de eski @lid JID'iyle kaldıysa gerçek JID'e geçir, @lid'i takma ad olarak sakla.
		if ( '@lid' === substr( (string) $merged['jid'], -4 ) && ! flxc_find_chat( $conn, $new_jid ) ) {
			$mmeta = flxc_decode( $merged['meta'] ?? '' );
			$mjids = (array) ( $mmeta['jids'] ?? array() );
			if ( ! in_array( (string) $merged['jid'], $mjids, true ) ) {
				$mjids[] = (string) $merged['jid'];
			}
			$mmeta['jids'] = array_slice( array_values( array_unique( array_filter( $mjids ) ) ), -10 );
			flxc_update_chat( (int) $merged['id'], array( 'jid' => $new_jid, 'phone' => $phone, 'meta' => flxc_json( $mmeta ) ) );
			$reloaded = flxc_get_chat( (int) $merged['id'] );
			if ( is_array( $reloaded ) ) {
				$merged = $reloaded;
			}
		}
		return $merged;
	}

	$meta = flxc_decode( $chat['meta'] ?? '' );
	$jids = (array) ( $meta['jids'] ?? array() );
	if ( '' !== $old_jid && $old_jid !== $new_jid && false !== strpos( $old_jid, '@' ) && ! in_array( $old_jid, $jids, true ) ) {
		$jids[] = $old_jid;
	}
	$meta['jids'] = array_slice( array_values( array_unique( array_filter( $jids ) ) ), -10 );

	$upd = array(
		'jid'   => $new_jid,
		'phone' => $phone,
		'meta'  => flxc_json( $meta ),
	);
	if ( '' === trim( (string) ( $chat['name'] ?? '' ) ) ) {
		$known = flxc_lookup_contact_name( $phone );
		if ( '' !== $known ) {
			$upd['name'] = mb_substr( $known, 0, 190 );
		}
	}

	$by = $user_id > 0
		? array( 'source' => 'staff', 'user_id' => (int) $user_id )
		: array( 'source' => 'system', 'user_id' => 0 );
	flxc_update_chat( $chat_id, $upd, $by );

	$fresh = flxc_get_chat( $chat_id );
	if ( is_array( $fresh ) ) {
		flxc_mem_migrate( $chat, $fresh );
		$t_blk = flxc_table( 'blocklist' );
		// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$wpdb->query( $wpdb->prepare( "UPDATE $t_blk SET phone = %s WHERE chat_id = %d AND phone = ''", $phone, $chat_id ) );
		if ( function_exists( 'flxc_block_index' ) ) {
			flxc_block_index( true );
		}
		if ( $user_id > 0 && function_exists( 'flxc_system_message' ) ) {
			/* translators: 1: manager name, 2: formatted phone number */
			$txt = sprintf( __( '%1$s linked phone number %2$s to this chat', 'flx-chat' ), flxc_user_name( (int) $user_id ), flxc_format_phone( $phone ) );
			flxc_system_message( $fresh, $txt, array( 'linked_phone' => $phone ) );
		}
	}
	return is_array( $fresh ) ? $fresh : $chat;
}

/**
 * @lid sohbetine gerçek telefon numarasını yazar; aynı numarayla ayrı sohbet varsa birleştirir.
 *
 * @return array|null sohbet
 */
function flxc_lid_chat_learn_phone__lazy( $conn, $lid_jid, $phone ) {
	if ( '' === $phone ) {
		return null;
	}
	$chat = flxc_find_chat( $conn, $lid_jid );
	if ( ! $chat ) {
		return null;
	}
	$res = flxc_link_chat_phone( $chat, $phone, 0 );
	return is_array( $res ) ? $res : null;
}

/** Sohbeti bulur ya da oluşturur. @return array chat satırı */
function flxc_ensure_chat__lazy( $conn, $jid, $data = array() ) {
	global $wpdb;
	$chat = flxc_find_chat( $conn, $jid );
	if ( ! $chat && '@lid' === substr( $jid, -4 ) ) {
		$chat = flxc_find_chat_by_alias( $conn, $jid );
	}
	if ( ! $chat ) {
		$phone = flxc_is_group_jid( $jid ) ? '' : flxc_jid_phone( $jid );
		// Aynı numara farklı jid ile (ör. @lid) daha önce açıldıysa onu kullan.
		if ( $phone ) {
			$chat = flxc_find_chat_by_phone( $conn, $phone );
		}
	}
	if ( $chat ) {
		if ( (string) $chat['conn'] !== (string) $conn && function_exists( 'flxc_chat_follow_conn' ) ) {
			$chat = flxc_chat_follow_conn( $chat, $conn ); // 1.88.0: replies follow the account the person used last
		}
		$upd = array();
		if ( ! empty( $data['push_name'] ) && $data['push_name'] !== $chat['push_name'] ) {
			$upd['push_name'] = mb_substr( $data['push_name'], 0, 190 );
		}
		if ( $upd ) {
			flxc_update_chat( $chat['id'], $upd );
			$chat = array_merge( $chat, $upd );
		}
		// 1.41.0: a chat opened earlier without a name (e.g. by an incoming message) takes the name a plugin
		// sends with (donor, certificate owner); otherwise the name known from records for this number.
		if ( '' === (string) $chat['name'] && ! flxc_is_group_jid( $jid ) ) {
			$name = trim( (string) ( $data['name'] ?? '' ) );
			$note = __( 'Name given by the sending record', 'flx-chat' );
			if ( '' === $name && '' !== (string) $chat['phone'] && ! get_transient( 'flxc_noname_' . $chat['phone'] ) ) {
				$name = flxc_lookup_contact_name( $chat['phone'] );
				$note = __( 'Filled from donation and certificate records', 'flx-chat' );
				if ( '' === $name ) {
					set_transient( 'flxc_noname_' . $chat['phone'], 1, HOUR_IN_SECONDS ); // Incoming messages do not look it up every time.
				}
			}
			if ( '' !== $name && flxc_fill_chat_name( $chat, $name, array_merge( flxc_clog_default_by(), array( 'note' => $note ) ) ) ) {
				$chat = flxc_get_chat( $chat['id'] );
			}
		}
		return $chat;
	}
	$row = array(
		'conn'       => $conn,
		'jid'        => $jid,
		'phone'      => flxc_is_group_jid( $jid ) ? '' : flxc_jid_phone( $jid ),
		'name'       => mb_substr( (string) ( $data['name'] ?? '' ), 0, 190 ),
		'push_name'  => mb_substr( (string) ( $data['push_name'] ?? '' ), 0, 190 ),
		'status'     => 'open',
		'labels'     => '',
		'notes'      => '',
		'rev'        => flxc_rev(),
		'created_at' => flxc_now(),
		'meta'       => '{}',
	);
	$name_note = '' !== $row['name'] ? __( 'Name given by the sending record', 'flx-chat' ) : '';
	if ( '' === $row['name'] && $row['phone'] ) {
		$row['name'] = flxc_lookup_contact_name( $row['phone'] );
		$name_note   = __( 'Filled from donation and certificate records', 'flx-chat' );
	}
	$wpdb->insert( flxc_table( 'chats' ), $row );
	$row['id'] = (int) $wpdb->insert_id;
	if ( ! $row['id'] ) {
		// Aynı anda iki webhook geldiyse benzersiz anahtar ikinciyi reddeder.
		$chat = flxc_find_chat( $conn, $jid );
		if ( $chat ) {
			return $chat;
		}
	}
	if ( '' !== $row['name'] && $row['id'] && function_exists( 'flxc_clog_add' ) ) {
		flxc_clog_add( $row['id'], 'name', '', $row['name'], array_merge( flxc_clog_default_by(), array( 'note' => $name_note ) ) );
	}
	do_action( 'flxc_chat_created', $row );
	flxc_realtime_ping();
	return array_merge(
		$row,
		array(
			'avatar'       => '',
			'avatar_at'    => 0,
			'assigned_to'  => 0,
			'unread'       => 0,
			'pinned'       => 0,
			'last_msg_id'  => 0,
			'last_ts'      => 0,
			'last_in_ts'   => 0,
			'last_auto_ts' => 0,
		)
	);
}

/**
 * Bilinen kişi adı (1.43.0): ortak FluxWP kişi tablosundan (Flux CRM, Certificates, Donate, Commerce aynı kayıt).
 * Ortak tablo yoksa (eski paketler) eski sıra: Certificates kişisi, CRM kişisi, Donate bağışçısı. Filtre: flxc_contact_name.
 */
function flxc_lookup_contact_name__lazy( $phone ) {
	global $wpdb;
	$phone = preg_replace( '/\D+/', '', (string) $phone );
	$name  = '';
	if ( '' === $phone ) {
		return (string) apply_filters( 'flxc_contact_name', '', $phone );
	}
	if ( function_exists( 'flx_person_find' ) ) {
		$p    = flx_person_get( flx_person_find( array( 'phone' => $phone ) ) );
		$name = $p ? trim( (string) $p['name'] ) : '';
		return (string) apply_filters( 'flxc_contact_name', $name, $phone );
	}
	if ( function_exists( 'flxs_table' ) ) {
		$t = flxs_table( 'people' );
		// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$name = (string) $wpdb->get_var( $wpdb->prepare( "SELECT name FROM $t WHERE phone = %s AND name <> '' ORDER BY id DESC LIMIT 1", $phone ) );
	}
	if ( '' === $name && class_exists( 'FLXCRM_Contacts' ) && function_exists( 'flxcrm_contact_for' ) ) {
		$c    = FLXCRM_Contacts::get( flxcrm_contact_for( array( 'phone' => $phone ) ) );
		$name = $c ? trim( (string) $c['name'] ) : '';
	}
	if ( '' === $name && class_exists( 'FLXB_Donors' ) ) {
		$d    = FLXB_Donors::find( '+' . $phone, '' );
		$name = $d ? trim( (string) $d['name'] ) : '';
	}
	return (string) apply_filters( 'flxc_contact_name', $name, $phone );
}

/**
 * @param array $by 1.41.0: who makes the change (source staff|ai|system|contact, user_id, note) for the
 *                  contact change log. Default: the logged-in user, otherwise the system.
 */
function flxc_update_chat__lazy( $id, array $fields, array $by = array() ) {
	global $wpdb;
	$before = null;
	if ( function_exists( 'flxc_clog_diff' ) && array_intersect( array_keys( $fields ), flxc_clog_fields() ) ) {
		$before = flxc_get_chat( (int) $id );
	}
	$fields['rev'] = flxc_rev();
	$wpdb->update( flxc_table( 'chats' ), $fields, array( 'id' => (int) $id ) );
	flxc_realtime_ping();
	if ( $before ) {
		flxc_clog_diff( $before, $fields, $by );
	}
}

function flxc_chat_title__lazy( $chat ) {
	if ( '' !== (string) $chat['name'] ) {
		return $chat['name'];
	}
	if ( '' !== (string) $chat['push_name'] ) {
		return $chat['push_name'];
	}
	return $chat['phone'] ? flxc_format_phone( $chat['phone'] ) : $chat['jid'];
}

/** Temsilci bu sohbeti görebilir mi? ("Temsilciler yalnız kendi sohbetlerini görsün" ayarı) */
function flxc_user_can_see_chat__lazy( $chat, $user_id = 0 ) {
	if ( ! $chat ) {
		return false;
	}
	$user_id = $user_id ? $user_id : get_current_user_id();
	if ( ! flxc_setting( 'restrict_agents' ) || user_can( $user_id, 'flxc_manage' ) || user_can( $user_id, 'manage_options' ) ) {
		return true;
	}
	return 0 === (int) $chat['assigned_to'] || (int) $chat['assigned_to'] === (int) $user_id;
}

/**
 * Which chats the current user may list: groups hidden unless enabled, and agents only see their own
 * or unassigned chats when "restrict agents" is on. One place for flxc_query_chats() and the GraphQL
 * update feed, so both apply the same visibility rule.
 *
 * @return array{where: list<string>, prm: list<int|string>}
 */
function flxc_chat_scope_sql() {
	$where = array();
	$prm   = array();
	if ( ! flxc_setting( 'show_groups' ) ) {
		$where[] = flxc_group_hide_sql();
	}
	if ( flxc_setting( 'restrict_agents' ) && ! flxc_can_manage() ) {
		$where[] = '(assigned_to = 0 OR assigned_to = %d)';
		$prm[]   = get_current_user_id();
	}
	return array( 'where' => $where, 'prm' => $prm );
}

/**
 * Sohbet listesi.
 * @param array $args filter (all|unread|mine|unassigned|closed), q, label, since (rev), limit, offset, conn
 */
function flxc_query_chats__lazy( $args = array() ) {
	global $wpdb;
	$args  = wp_parse_args( $args, array( 'filter' => 'all', 'q' => '', 'label' => '', 'since' => 0, 'limit' => 60, 'offset' => 0, 'conn' => '', 'channel' => '', 'count' => false ) );
	$t     = flxc_table( 'chats' );
	$where = array( '1=1' );
	$prm   = array();
	$uid   = get_current_user_id();

	if ( $args['since'] ) {
		$where[] = 'rev > %d';
		$prm[]   = (int) $args['since'];
	} else {
		switch ( $args['filter'] ) {
			case 'unread':
				$where[] = "unread > 0 AND status <> 'closed'";
				break;
			case 'mine':
				$where[] = "assigned_to = %d AND status <> 'closed'";
				$prm[]   = $uid;
				break;
			case 'unassigned':
				$where[] = "assigned_to = 0 AND status <> 'closed'";
				break;
			case 'closed':
				$where[] = "status = 'closed'";
				break;
			case 'ai':
				$where[] = 'meta LIKE %s';
				$prm[]   = '%"ai":1%';
				break;
			case 'any':
				break; // kapalılar dahil (uygulamanın "tümü" filtresi)
			default:
				$where[] = "status <> 'closed'";
		}
		if ( '' !== $args['label'] ) {
			$where[] = 'CONCAT(\',\', labels, \',\') LIKE %s';
			$prm[]   = '%,' . $wpdb->esc_like( $args['label'] ) . ',%';
		}
		if ( '' !== trim( $args['q'] ) ) {
			$q       = trim( $args['q'] );
			$like    = '%' . $wpdb->esc_like( $q ) . '%';
			$digits  = preg_replace( '/\D+/', '', $q );
			$sub     = 'SELECT DISTINCT chat_id FROM ' . flxc_table( 'messages' ) . ' WHERE body LIKE %s';
			$cond    = "(name LIKE %s OR push_name LIKE %s OR notes LIKE %s OR id IN ($sub)";
			array_push( $prm, $like, $like, $like, $like );
			if ( strlen( $digits ) >= 3 ) {
				$cond .= ' OR phone LIKE %s';
				$prm[] = '%' . ltrim( $digits, '0' ) . '%';
			}
			$where[] = $cond . ')';
		}
	}
	if ( '' !== $args['conn'] ) {
		$where[] = 'conn = %s';
		$prm[]   = $args['conn'];
	}
	if ( '' !== $args['channel'] && ! $args['since'] ) {
		// 1.37.0: kanal süzgeci. WhatsApp = sanal olmayan bağlantılar; diğerleri kanalın kaydettiği sanal bağlantılar.
		$chs     = flxc_channels();
		$virtual = array();
		foreach ( $chs as $ch ) {
			$virtual = array_merge( $virtual, $ch['conns'] );
		}
		if ( 'whatsapp' === $args['channel'] ) {
			if ( $virtual ) {
				$where[] = 'conn NOT IN (' . implode( ',', array_fill( 0, count( $virtual ), '%s' ) ) . ')';
				$prm     = array_merge( $prm, $virtual );
			}
		} else {
			$own     = $chs[ $args['channel'] ]['conns'] ?? array();
			$where[] = $own ? 'conn IN (' . implode( ',', array_fill( 0, count( $own ), '%s' ) ) . ')' : '1=0';
			$prm     = array_merge( $prm, $own );
		}
	}
	$scope = flxc_chat_scope_sql();
	$where = array_merge( $where, $scope['where'] );
	$prm   = array_merge( $prm, $scope['prm'] );
	if ( ! empty( $args['count'] ) ) {
		// 1.33.0: sayfalama için toplam (uygulama modülü).
		$sql = "SELECT COUNT(*) FROM $t WHERE " . implode( ' AND ', $where );
		// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		return (int) $wpdb->get_var( $prm ? $wpdb->prepare( $sql, $prm ) : $sql );
	}
	$sql = "SELECT * FROM $t WHERE " . implode( ' AND ', $where ) . ' ORDER BY pinned DESC, last_ts DESC, id DESC LIMIT %d OFFSET %d';
	array_push( $prm, (int) $args['limit'], (int) $args['offset'] );
	// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
	return $wpdb->get_results( $wpdb->prepare( $sql, $prm ), ARRAY_A );
}

function flxc_unread_total__lazy() {
	global $wpdb;
	$t   = flxc_table( 'chats' );
	$sql = "SELECT COALESCE(SUM(unread),0) FROM $t WHERE status <> 'closed'";
	if ( ! flxc_setting( 'show_groups' ) ) {
		$sql .= ' AND ' . flxc_group_hide_sql();
	}
	if ( flxc_setting( 'restrict_agents' ) && ! flxc_can_manage() ) {
		$sql .= $wpdb->prepare( ' AND (assigned_to = 0 OR assigned_to = %d)', get_current_user_id() );
	}
	// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
	return (int) $wpdb->get_var( $sql );
}

function flxc_chats_for_js( array $rows ) {
	global $wpdb;
	$ids = array();
	foreach ( $rows as $r ) {
		if ( $r['last_msg_id'] ) {
			$ids[] = (int) $r['last_msg_id'];
		}
	}
	$last = array();
	if ( $ids ) {
		// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		$msgs = $wpdb->get_results( 'SELECT * FROM ' . flxc_table( 'messages' ) . ' WHERE id IN (' . implode( ',', array_map( 'intval', $ids ) ) . ')', ARRAY_A );
		foreach ( $msgs as $m ) {
			$last[ (int) $m['id'] ] = $m;
		}
	}
	$out = array();
	foreach ( $rows as $r ) {
		$out[] = flxc_chat_for_js( $r, $last[ (int) $r['last_msg_id'] ] ?? null );
	}
	return $out;
}

function flxc_chat_for_js__lazy( $r, $last = null ) {
	$meta = flxc_decode( $r['meta'] ?? '' );
	$typing = get_transient( 'flxc_typing_' . $r['id'] );
	$bot    = function_exists( 'flxc_bot_chat_status' ) ? flxc_bot_chat_status( $r ) : '';
	return array(
		'id'        => (int) $r['id'],
		'conn'      => $r['conn'],
		'jid'       => $r['jid'],
		'phone'     => $r['phone'],
		'phoneFmt'  => flxc_is_virtual_conn( $r['conn'] ) ? (string) apply_filters( 'flxc_virtual_label', __( 'Site chat', 'flx-chat' ), $r ) : ( '' === (string) $r['phone'] && '@lid' === substr( (string) $r['jid'], -4 ) ? __( 'Hidden number (WhatsApp)', 'flx-chat' ) : flxc_format_phone( $r['phone'] ) ),
		'channel'   => flxc_chat_channel( $r ),
		'title'     => flxc_chat_title( $r ),
		'name'      => $r['name'],
		'pushName'  => $r['push_name'],
		'avatar'    => flxc_avatar_url( $r ),
		'avatarAt'  => (int) $r['avatar_at'],
		'labels'    => '' === $r['labels'] ? array() : explode( ',', $r['labels'] ),
		'notes'     => (string) $r['notes'],
		'status'    => $r['status'],
		'assigned'  => (int) $r['assigned_to'],
		'unread'    => (int) $r['unread'],
		'pinned'    => (int) $r['pinned'],
		'lastTs'    => (int) $r['last_ts'],
		'lastInTs'  => (int) $r['last_in_ts'],
		'group'     => flxc_is_group_jid( $r['jid'] ),
		'typing'    => $typing ? (int) $typing : 0,
		'rev'       => (int) $r['rev'],
		'created'   => strtotime( $r['created_at'] . ' UTC' ) * 1000,
		'last'      => $last ? array(
			'dir'    => $last['direction'],
			'type'   => $last['type'],
			'body'   => flxc_preview_text( $last ),
			'status' => $last['status'],
			'user'   => flxc_user_name( $last['user_id'] ),
		) : null,
		'unknownName' => '' === $r['name'],
		'meta'      => array_intersect_key( $meta, array_flip( array( 'blocked' ) ) ),
		'staffUser' => (int) ( $meta['staff_user'] ?? 0 ),
		'bot'       => $bot,
		'botBusy'   => 'on' === $bot && get_transient( 'flxc_bot_busy_' . $r['id'] ) ? 1 : 0,
		'ai'        => ! empty( $meta['bot']['ai'] ) ? 1 : 0,
		'optout'    => function_exists( 'flxc_chat_blocked' ) && flxc_chat_blocked( $r ) ? 1 : 0,
		'replyPinned' => '' !== (string) ( $meta['send_conn'] ?? '' ),
	);
}

/* ---------- Mesajlar ---------- */

function flxc_get_message__lazy( $id ) {
	global $wpdb;
	return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'messages' ) . ' WHERE id = %d', $id ), ARRAY_A );
}

function flxc_find_message_by_wa__lazy( $conn, $wa_id ) {
	global $wpdb;
	if ( '' === (string) $wa_id ) {
		return null;
	}
	return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'messages' ) . ' WHERE wa_id = %s AND conn = %s ORDER BY id LIMIT 1', $wa_id, $conn ), ARRAY_A );
}

/**
 * Mesaj ekler, sohbetin son mesajını ve okunmamış sayısını günceller.
 * @return int mesaj id
 */
function flxc_insert_message__lazy( array $m, $chat = null ) {
	global $wpdb;
	$m = wp_parse_args(
		$m,
		array(
			'chat_id'    => 0,
			'conn'       => '',
			'wa_id'      => '',
			'direction'  => 'in',
			'type'       => 'text',
			'body'       => '',
			'media_path' => '',
			'media_mime' => '',
			'media_name' => '',
			'media_size' => 0,
			'quoted_id'  => 0,
			'quoted_wa'  => '',
			'status'     => '',
			'error'      => '',
			'user_id'    => 0,
			'source'     => '',
			'ts'         => (int) floor( microtime( true ) * 1000 ),
			'meta'       => array(),
		)
	);
	$skip_unread = ! empty( $m['skip_unread'] );
	$m           = array_intersect_key( $m, array_flip( array( 'chat_id', 'conn', 'wa_id', 'direction', 'type', 'body', 'media_path', 'media_mime', 'media_name', 'media_size', 'quoted_id', 'quoted_wa', 'status', 'error', 'user_id', 'source', 'ts', 'meta' ) ) );
	if ( ! $m['quoted_id'] && $m['quoted_wa'] ) {
		$q = flxc_find_message_by_wa( $m['conn'], $m['quoted_wa'] );
		if ( $q ) {
			$m['quoted_id'] = (int) $q['id'];
		}
	}
	$m['meta']       = flxc_json( (object) $m['meta'] );
	$m['rev']        = flxc_rev();
	$m['created_at'] = flxc_now();
	$wpdb->insert( flxc_table( 'messages' ), $m );
	$id = (int) $wpdb->insert_id;
	if ( ! $id ) {
		return 0;
	}
	flxc_realtime_ping();
	$chat = $chat ? $chat : flxc_get_chat( $m['chat_id'] );
	if ( $chat ) {
		$upd = array();
		if ( $m['ts'] >= (int) $chat['last_ts'] && 'reaction' !== $m['type'] ) {
			$upd['last_msg_id'] = $id;
			$upd['last_ts']     = $m['ts'];
		}
		if ( 'in' === $m['direction'] ) {
			$upd['unread'] = (int) $chat['unread'] + 1;
			if ( $m['ts'] > (int) $chat['last_in_ts'] ) {
				$upd['last_in_ts'] = $m['ts'];
			}
			if ( 'closed' === $chat['status'] ) {
				$upd['status'] = 'open';
			}
		}
		if ( 'out' === $m['direction'] ) {
			$upd['unread'] = 0;
		}
		if ( $skip_unread ) {
			unset( $upd['unread'], $upd['status'] );
		}
		if ( $upd ) {
			flxc_update_chat( $chat['id'], $upd );
		}
	}
	return $id;
}

function flxc_update_message__lazy( $id, array $fields ) {
	global $wpdb;
	if ( isset( $fields['meta'] ) && is_array( $fields['meta'] ) ) {
		$fields['meta'] = flxc_json( (object) $fields['meta'] );
	}
	$fields['rev'] = flxc_rev();
	$wpdb->update( flxc_table( 'messages' ), $fields, array( 'id' => (int) $id ) );
	flxc_realtime_ping();
	// Sohbet listesindeki önizleme (tik) de güncellensin.
	$m = flxc_get_message( $id );
	if ( $m ) {
		$chat = flxc_get_chat( $m['chat_id'] );
		if ( $chat && (int) $chat['last_msg_id'] === (int) $id ) {
			flxc_update_chat( $chat['id'], array() );
		}
	}
}

/**
 * 1.38.0: mesaj silme hiçbir zaman satırı veya dosyayı kaldırmaz (hard delete yok).
 * type 'deleted' olur; asıl tür/metin meta'da saklanır, kim/ne zaman/nasıl silindiği yazılır.
 * $scope: contact (kişi sildi), phone (bağlı telefondan silindi), everyone (panelden herkesten silindi), panel (yalnız panelde gizlendi).
 */
/**
 * 1.45.0: mesaj metnini düzenlenmiş olarak günceller (panelden ya da WhatsApp'tan gelen düzenleme).
 * İlk metin meta orig_body'de kalır; düzenleyen panel kullanıcısıysa edited_by yazılır.
 */
function flxc_apply_edit__lazy( $m, $body, $user_id = 0 ) {
	$meta = flxc_decode( $m['meta'] );
	if ( ! isset( $meta['orig_body'] ) ) {
		$meta['orig_body'] = (string) $m['body'];
	}
	$meta['edited']    = 1;
	$meta['edited_at'] = time();
	if ( $user_id ) {
		$meta['edited_by'] = (int) $user_id;
	}
	flxc_update_message( $m['id'], array( 'body' => (string) $body, 'meta' => $meta ) );
}

function flxc_soft_delete_message__lazy( $m, $scope, $user_id = 0 ) {
	if ( ! is_array( $m ) ) {
		$m = flxc_get_message( (int) $m );
	}
	if ( ! $m ) {
		return false;
	}
	$meta = flxc_decode( $m['meta'] );
	if ( 'deleted' !== $m['type'] ) {
		$meta['deleted_type'] = $m['type'];
		$meta['deleted_body'] = $m['body'];
	} elseif ( ! empty( $meta['deleted_scope'] ) && ! in_array( $scope, array( 'everyone', 'panel' ), true ) ) {
		return true; // Zaten silinmiş; webhook yankısı mevcut kaydı ezmez.
	}
	$meta['deleted_scope'] = (string) $scope;
	$meta['deleted_by']    = (int) $user_id;
	$meta['deleted_at']    = time();
	flxc_update_message( $m['id'], array( 'type' => 'deleted', 'body' => '', 'meta' => $meta ) );
	return true;
}

/** WhatsApp "herkesten sil" süresi (saat). WhatsApp sınırı yaklaşık 2 gün 12 saat; daha uzun ayar anlamsız. */
function flxc_revoke_limit_hours() {
	return (int) min( 60, max( 0, (int) flxc_setting( 'delete_everyone_hours' ) ) );
}

/** Bu bağlantıda karşı taraftan silme destekleniyor mu (yalnız Evolution hattı; Cloud API ve site sohbeti desteklemez). */
function flxc_conn_can_revoke__lazy( $conn_id ) {
	static $cache = array();
	$conn_id = (string) $conn_id;
	if ( ! isset( $cache[ $conn_id ] ) ) {
		$ok = '' !== $conn_id && ! flxc_is_virtual_conn( $conn_id );
		if ( $ok ) {
			$cfg = flxc_connection_config( $conn_id );
			$ok  = ! is_wp_error( $cfg ) && empty( $cfg['wacloud'] );
		}
		$cache[ $conn_id ] = (bool) apply_filters( 'flxc_conn_can_revoke', $ok, $conn_id );
	}
	return $cache[ $conn_id ];
}

/** Herkesten silinebileceği son an (ms), olmuyorsa 0. */
function flxc_revoke_until( $m ) {
	$h = flxc_revoke_limit_hours();
	if ( ! $h || 'out' !== $m['direction'] || '' === (string) $m['wa_id'] || 'deleted' === $m['type'] || 'failed' === $m['status'] || ! flxc_conn_can_revoke( $m['conn'] ) ) {
		return 0;
	}
	return (int) $m['ts'] + $h * HOUR_IN_SECONDS * 1000;
}

/**
 * 1.45.0: WhatsApp düzenleme süresi (dakika). WhatsApp gönderimden sonra 15 dakika izin verir.
 * Filtre `flxc_edit_minutes` (0 = düzenleme kapalı, en çok 15).
 */
function flxc_edit_minutes() {
	return (int) min( 15, max( 0, (int) apply_filters( 'flxc_edit_minutes', 15 ) ) );
}

/**
 * Düzenlenebileceği son an (ms), olmuyorsa 0. Yalnız Evolution hattından giden, gönderilmiş mesaj:
 * metin ya da (1.46.0) fotoğraf/video/belge açıklaması (WhatsApp açıklamayı da düzenletir).
 */
function flxc_edit_until( $m ) {
	$min = flxc_edit_minutes();
	if ( ! $min || 'out' !== $m['direction'] || '' === (string) $m['wa_id'] || ! in_array( $m['type'], array( 'text', 'image', 'video', 'document' ), true ) || in_array( $m['status'], array( 'failed', 'pending', '' ), true ) || ! flxc_conn_can_revoke( $m['conn'] ) ) {
		return 0;
	}
	return (int) $m['ts'] + $min * MINUTE_IN_SECONDS * 1000;
}

/** Durum yalnız ileri gider: pending < sent < delivered < read < played. */
function flxc_status_rank__lazy( $s ) {
	$r = array( 'failed' => -1, '' => 0, 'pending' => 1, 'sent' => 2, 'delivered' => 3, 'read' => 4, 'played' => 5 );
	return $r[ $s ] ?? 0;
}

function flxc_chat_messages__lazy( $chat_id, $before_id = 0, $limit = 40 ) {
	global $wpdb;
	$t = flxc_table( 'messages' );
	if ( $before_id ) {
		$b    = flxc_get_message( $before_id );
		$rows = $b ? $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE chat_id = %d AND type <> 'reaction' AND (ts < %d OR (ts = %d AND id < %d)) ORDER BY ts DESC, id DESC LIMIT %d", $chat_id, $b['ts'], $b['ts'], $b['id'], $limit ), ARRAY_A ) : array(); // phpcs:ignore
	} else {
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE chat_id = %d AND type <> 'reaction' ORDER BY ts DESC, id DESC LIMIT %d", $chat_id, $limit ), ARRAY_A ); // phpcs:ignore
	}
	return array_reverse( $rows );
}

/**
 * Yapay zekâya verilecek geçmiş: son $hours saatteki tüm mesajlar (iki taraf), en az $min, en çok $max mesaj.
 */
function flxc_recent_messages__lazy( $chat_id, $hours = 24, $min = 10, $max = 120 ) {
	$cut  = ( time() - max( 1, (int) $hours ) * HOUR_IN_SECONDS ) * 1000;
	$rows = array_reverse( flxc_chat_messages( $chat_id, 0, $max ) );
	$out  = array();
	foreach ( $rows as $m ) {
		if ( count( $out ) >= $min && (int) $m['ts'] < $cut ) {
			break;
		}
		$out[] = $m;
	}
	return array_reverse( $out );
}

function flxc_messages_since( $chat_id, $since, $after_id = 0, $limit = 200 ) {
	global $wpdb;
	$t = flxc_table( 'messages' );
	// after_id: istemcinin gördüğü en büyük id; geç yazılan satır rev penceresini kaçırsa da gelir.
	// The default limit is the REST sync page (200). GraphQL asks for at most 50.
	return $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE chat_id = %d AND (rev > %d OR id > %d) AND type <> 'reaction' ORDER BY ts ASC, id ASC LIMIT %d", $chat_id, $since, $after_id ? $after_id : PHP_INT_MAX, max( 1, (int) $limit ) ), ARRAY_A ); // phpcs:ignore
}

/** Gelen yeni mesajlar (bildirim için): verilen rev'den sonra eklenen, gelen yönlü mesajlar. */
function flxc_new_incoming_since( $since ) {
	global $wpdb;
	$t  = flxc_table( 'messages' );
	$c  = flxc_table( 'chats' );
	$ms = (int) floor( $since );
	$rows = $wpdb->get_results( $wpdb->prepare( "SELECT m.id, m.chat_id, m.type, m.body, m.ts FROM $t m WHERE m.rev > %d AND m.direction = 'in' AND m.ts > %d ORDER BY m.id DESC LIMIT 20", $since, $ms - 120000 ), ARRAY_A ); // phpcs:ignore
	$out  = array();
	foreach ( $rows as $r ) {
		$chat = flxc_get_chat( $r['chat_id'] );
		if ( ! $chat || ! flxc_user_can_see_chat( $chat ) || ! flxc_group_allowed( $chat['jid'] ) ) {
			continue;
		}
		$out[] = array(
			'id'     => (int) $r['id'],
			'chat'   => (int) $r['chat_id'],
			'title'  => flxc_chat_title( $chat ),
			'body'   => flxc_preview_text( $r ),
			'avatar' => flxc_avatar_url( $chat ),
		);
	}
	unset( $c );
	return $out;
}

/** Listedeki kısa metin. Medyada türün adı. */
function flxc_preview_text__lazy( $m ) {
	$body = trim( (string) $m['body'] );
	$labels = array(
		'image'    => __( 'Photo', 'flx-chat' ),
		'video'    => __( 'Video', 'flx-chat' ),
		'audio'    => __( 'Voice message', 'flx-chat' ),
		'document' => __( 'Document', 'flx-chat' ),
		'sticker'  => __( 'Sticker', 'flx-chat' ),
		'location' => __( 'Location', 'flx-chat' ),
		'contact'  => __( 'Contact card', 'flx-chat' ),
		'poll'     => __( 'Poll', 'flx-chat' ),
		'deleted'  => __( 'This message was deleted', 'flx-chat' ),
		'unknown'  => __( 'Unsupported message', 'flx-chat' ),
	);
	$type = $m['type'];
	if ( 'note' === ( $m['direction'] ?? '' ) ) {
		return '📝 ' . mb_substr( $body, 0, 120 );
	}
	if ( isset( $labels[ $type ] ) ) {
		if ( 'document' === $type && ! empty( $m['media_name'] ) && '' === $body ) {
			return $m['media_name'];
		}
		return '' !== $body && ! in_array( $type, array( 'deleted', 'location', 'contact' ), true ) ? $labels[ $type ] . ': ' . mb_substr( $body, 0, 100 ) : $labels[ $type ];
	}
	return mb_substr( preg_replace( '/\s+/', ' ', $body ), 0, 120 );
}

/** Toplu gönderim kaynağı olabilecek mesaj kaynakları (eski mesajlarda etiket bir kez sorulur). */
function flxc_origin_source( $source ) {
	$ok = 0 === strpos( $source, 'flx-mail' ) || 'campaign' === $source;
	return (bool) apply_filters( 'flxc_origin_source', $ok, $source );
}

function flxc_media_url( $id ) {
	static $nonce = null;
	if ( null === $nonce ) {
		$nonce = wp_create_nonce( 'wp_rest' );
	}
	return add_query_arg( '_wpnonce', $nonce, rest_url( 'flx-chat/v1/media/' . (int) $id ) );
}

function flxc_messages_for_js( array $rows ) {
	global $wpdb;
	$qids = array();
	foreach ( $rows as $r ) {
		if ( $r['quoted_id'] ) {
			$qids[] = (int) $r['quoted_id'];
		}
	}
	$quoted = array();
	if ( $qids ) {
		// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		foreach ( $wpdb->get_results( 'SELECT * FROM ' . flxc_table( 'messages' ) . ' WHERE id IN (' . implode( ',', array_unique( $qids ) ) . ')', ARRAY_A ) as $q ) {
			$quoted[ (int) $q['id'] ] = $q;
		}
	}
	$out = array();
	foreach ( $rows as $r ) {
		$out[] = flxc_message_for_js( $r, $quoted[ (int) $r['quoted_id'] ] ?? null );
	}
	return $out;
}

function flxc_message_for_js__lazy( $r, $q = null ) {
	$meta = flxc_decode( $r['meta'] );
	// Karşı tarafın sildiği mesaj: içerik bizde saklı, ekip görür ("Silindi" etiketiyle). Yapay zekâ okumaz.
	$del = 'deleted' === $r['type'] && ! empty( $meta['deleted_type'] ) && 'deleted' !== $meta['deleted_type'];
	if ( $del ) {
		$r['type'] = (string) $meta['deleted_type'];
		$r['body'] = (string) ( $meta['deleted_body'] ?? '' );
	}
	$out  = array(
		'id'      => (int) $r['id'],
		'chat'    => (int) $r['chat_id'],
		'wa'      => $r['wa_id'],
		'dir'     => $r['direction'],
		'type'    => $r['type'],
		'body'    => (string) $r['body'],
		'status'  => $r['status'],
		'error'   => (string) $r['error'],
		'user'    => flxc_user_name( $r['user_id'] ),
		'userId'  => (int) $r['user_id'],
		'source'  => $r['source'],
		'ts'      => (int) $r['ts'],
		'rev'     => (int) $r['rev'],
		'react'   => isset( $meta['reactions'] ) ? (array) $meta['reactions'] : new stdClass(),
		'edited'  => ! empty( $meta['edited'] ),
		'sender'  => (string) ( $meta['sender'] ?? '' ),
	);
	if ( $del || 'deleted' === $r['type'] ) {
		$out['deleted'] = true;
		$scope          = (string) ( $meta['deleted_scope'] ?? ( 'in' === $r['direction'] ? 'contact' : ( 'note' === $r['direction'] ? 'panel' : 'phone' ) ) );
		$at             = (int) ( $meta['deleted_at'] ?? 0 );
		$uloc           = static function () {
			return get_user_locale();
		}; // REST site dilinde çalışır; tarih panel kullanıcısının dilinde olsun.
		add_filter( 'flx_lang_locale', $uloc );
		$out['del']     = array(
			'scope'  => $scope,
			'by'     => ! empty( $meta['deleted_by'] ) ? flxc_user_name( (int) $meta['deleted_by'] ) : '',
			'at'     => $at * 1000,
			'atText' => $at ? flx_date( $at, 'datetime' ) : '',
			'ago'    => $at ? flx_time_ago( $at ) : '',
			'empty'  => ! $del, // 1.38.0 öncesi silinen not: içerik saklanmamış.
		);
		remove_filter( 'flx_lang_locale', $uloc );
	} else {
		$until = flxc_revoke_until( $r );
		if ( $until ) {
			$out['revokeUntil'] = $until;
		}
		$euntil = flxc_edit_until( $r );
		if ( $euntil ) {
			$out['editUntil'] = $euntil;
		}
	}
	// 1.48.0: toplu gönderim etiketi. Eski mesajlarda (kaynak biliniyor, kontrol edilmemiş) bir kez sorulup saklanır.
	if ( 'out' === $r['direction'] && empty( $meta['origin'] ) && empty( $meta['origin_checked'] ) && flxc_origin_source( (string) $r['source'] ) && function_exists( 'flxc_resolve_origin' ) ) {
		$chat_row = flxc_get_chat( $r['chat_id'] );
		$o        = flxc_resolve_origin( (string) $r['wa_id'], $chat_row ? (string) $chat_row['phone'] : '', (string) $r['body'], (string) $r['source'], (int) $r['ts'] );
		$meta['origin_checked'] = 1;
		if ( $o ) {
			$meta['origin'] = $o;
		}
		flxc_update_message( $r['id'], array( 'meta' => $meta ) );
	}
	if ( ! empty( $meta['origin']['label'] ) ) {
		$out['origin'] = array(
			'label' => (string) $meta['origin']['label'],
			'url'   => (string) ( $meta['origin']['url'] ?? '' ),
			'kind'  => (string) ( $meta['origin']['kind'] ?? '' ),
		);
	}
	if ( ! empty( $meta['lp'] ) ) {
		$out['lp'] = $meta['lp'];
	} elseif ( ! empty( $meta['nolp'] ) ) {
		$out['lp'] = false;
	}
	if ( ! empty( $meta['receipts'] ) ) {
		$out['receipts'] = array_values( (array) $meta['receipts'] );
	}
	if ( ! empty( $meta['rcheck']['verdict'] ) && 'skipped' !== $meta['rcheck']['verdict'] && function_exists( 'flxc_rcheck_summary' ) ) {
		$out['rcheck'] = array( 'v' => (string) $meta['rcheck']['verdict'], 's' => flxc_rcheck_summary( $meta['rcheck'] ) );
	}
	if ( $r['media_path'] || in_array( $r['type'], array( 'image', 'video', 'audio', 'document', 'sticker' ), true ) ) {
		$out['media'] = array(
			'url'   => flxc_media_url( $r['id'] ),
			'mime'  => $r['media_mime'],
			'name'  => $r['media_name'],
			'size'  => (int) $r['media_size'],
			'ready' => '' !== $r['media_path'],
			'ptt'   => ! empty( $meta['ptt'] ),
			'secs'  => (int) ( $meta['seconds'] ?? 0 ),
			'w'     => (int) ( $meta['w'] ?? 0 ),
			'h'     => (int) ( $meta['h'] ?? 0 ),
			'thumb' => (string) ( $meta['thumb'] ?? '' ),
		);
	}
	if ( 'location' === $r['type'] ) {
		$out['loc'] = array(
			'lat'  => (float) ( $meta['lat'] ?? 0 ),
			'lng'  => (float) ( $meta['lng'] ?? 0 ),
			'name' => (string) ( $meta['loc_name'] ?? '' ),
		);
	}
	if ( 'contact' === $r['type'] ) {
		if ( ! empty( $meta['vcard_phone'] ) ) {
			$out['vcardPhone'] = (string) $meta['vcard_phone'];
		}
		if ( ! empty( $meta['vcards'] ) && is_array( $meta['vcards'] ) ) {
			$cards = array();
			foreach ( $meta['vcards'] as $c ) {
				if ( is_array( $c ) ) {
					$cards[] = array(
						'name'  => (string) ( $c['name'] ?? '' ),
						'phone' => (string) ( $c['phone'] ?? '' ),
					);
				}
			}
			if ( $cards ) {
				$out['vcards'] = $cards;
			}
		}
	}
	if ( $q ) {
		$out['quoted'] = array(
			'id'   => (int) $q['id'],
			'dir'  => $q['direction'],
			'type' => $q['type'],
			'body' => flxc_preview_text( $q ),
			'user' => flxc_user_name( $q['user_id'] ),
		);
	}
	return $out;
}
