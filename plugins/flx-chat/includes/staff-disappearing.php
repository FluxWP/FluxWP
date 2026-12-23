<?php
/**
 * 1.86.0 (Ahmet 2026-12-03): personel sohbetlerinde WhatsApp kaybolan mesajlar.
 *
 * Yalnız personel numaralarının (Flux Roles personel yetkisi olan) birebir sohbetlerinde açılır; bağışçı, uygulama
 * yeri ve grup sohbetlerine dokunulmaz. Mesajlar panelde kalır, yalnız WhatsApp uygulamasında süre dolunca silinir.
 * Personel kapatırsa (ya da süreyi değiştirirse) WhatsApp'ın ayar bildirimi gelince süre yeniden açılır.
 * Ayar: Ayarlar › Personel › Kaybolan mesajlar (0 kapalı, 86400 = 24 saat, 604800 = 7 gün).
 * Sağlayıcı: /chat/updateDisappearing/{instance} (Flux WhatsApp API 0.2.0+, GOWA köprüsü wa-bridge 0.6.0+); Evolution ve OpenWA'da birebir sohbet için uç
 * yok, desteklemeyen bağlantı bir gün denenmez.
 *
 * @flx-lazy flxc_message_received, flxc_wa_ephemeral
 * @flx-lazy-order 53
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/bot.php';
require_once __DIR__ . '/connections.php';
require_once __DIR__ . '/evolution.php';
require_once __DIR__ . '/rest.php';
require_once __DIR__ . '/staff.php';
require_once __DIR__ . '/store.php';

add_action( 'flxc_message_received', 'flxc_eph_on_message', 30, 2 );
add_action( 'flxc_wa_ephemeral', 'flxc_eph_on_setting', 10, 4 );

/** İstenen süre (sn); 0 = bu özellik kapalı (sohbetlere dokunulmaz). */
function flxc_eph_want() {
	$v = (int) flxc_setting( 'staff_disappearing' );
	return in_array( $v, array( 86400, 604800 ), true ) ? $v : 0;
}

/** Sohbet personel numarasının birebir sohbeti mi. */
function flxc_eph_is_staff_chat( $chat ) {
	if ( ! is_array( $chat ) || empty( $chat['id'] ) || flxc_is_group_jid( (string) ( $chat['jid'] ?? '' ) ) ) {
		return false;
	}
	if ( flxc_is_virtual_conn( (string) ( $chat['conn'] ?? '' ) ) || ! function_exists( 'flxc_staff_identity' ) ) {
		return false;
	}
	$st = flxc_bot_state( $chat );
	unset( $st['as_user'] );
	return (bool) flxc_staff_identity( $chat, $st );
}

/** Sohbette bilinen süre (meta eph.exp) ya da null. */
function flxc_eph_known( $chat ) {
	$meta = flxc_decode( $chat['meta'] ?? '' );
	return isset( $meta['eph']['exp'] ) ? (int) $meta['eph']['exp'] : null;
}

function flxc_eph_remember( $chat_id, $exp ) {
	$fresh = flxc_get_chat( (int) $chat_id );
	if ( ! $fresh ) {
		return;
	}
	$meta        = flxc_decode( $fresh['meta'] );
	$meta['eph'] = array( 'exp' => (int) $exp, 'at' => time() ) + ( isset( $meta['eph'] ) && is_array( $meta['eph'] ) ? $meta['eph'] : array() );
	flxc_update_chat( (int) $chat_id, array( 'meta' => flxc_json( $meta ) ) );
}

/** "24 saat" / "7 gün" / "kapalı". */
function flxc_eph_label( $exp ) {
	$exp = (int) $exp;
	if ( $exp <= 0 ) {
		return __( 'off', 'flx-chat' );
	}
	if ( 0 === $exp % DAY_IN_SECONDS && $exp >= 2 * DAY_IN_SECONDS ) {
		/* translators: %d: days */
		return sprintf( __( '%d days', 'flx-chat' ), (int) ( $exp / DAY_IN_SECONDS ) );
	}
	/* translators: %d: hours */
	return sprintf( __( '%d hours', 'flx-chat' ), max( 1, (int) round( $exp / HOUR_IN_SECONDS ) ) );
}

/**
 * Sağlayıcıdan sohbetin süresini ayarlar.
 *
 * @return true|string true ya da neden: 'unsupported' (bağlantıda uç yok), 'error'.
 */
function flxc_eph_apply( $chat, $exp ) {
	$conn = (string) ( $chat['conn'] ?? '' );
	if ( '' === $conn ) {
		return 'error';
	}
	if ( get_transient( 'flxc_eph_no_' . md5( $conn ) ) ) {
		return 'unsupported';
	}
	$cfg = flxc_connection_config( $conn );
	if ( is_wp_error( $cfg ) ) {
		return 'error';
	}
	if ( ! empty( $cfg['wacloud'] ) ) {
		return 'unsupported';
	}
	$r = flxc_evo( $conn, 'POST', '/chat/updateDisappearing/{instance}', array( 'number' => (string) $chat['jid'], 'expiration' => (int) $exp ), 10 );
	if ( empty( $r['ok'] ) ) {
		// 404 / 405 / 501: bu sağlayıcıda uç yok (Evolution, OpenWA). Bir gün yeniden denenmez.
		if ( in_array( (int) ( $r['code'] ?? 0 ), array( 404, 405, 501 ), true ) ) {
			set_transient( 'flxc_eph_no_' . md5( $conn ), 1, DAY_IN_SECONDS );
			return 'unsupported';
		}
		return 'error';
	}
	return true;
}

/**
 * 1.86.1 (Ahmet: "süreli mesaj açılınca sohbette not görünmüyor"): ayarın sonucu panelde sohbete not düşer.
 * Desteklemeyen bağlantı notu sohbet başına bir kez yazılır (meta eph.unsup).
 */
function flxc_eph_note( $chat, $res, $exp ) {
	if ( true === $res ) {
		/* translators: %s: duration, e.g. 24 hours */
		flxc_system_message( $chat, sprintf( __( 'Disappearing messages turned on for this staff chat: %s. Messages stay here in the panel.', 'flx-chat' ), flxc_eph_label( $exp ) ) );
		return;
	}
	$meta = flxc_decode( ( flxc_get_chat( (int) $chat['id'] ) ?: $chat )['meta'] ?? '' );
	if ( 'unsupported' === $res && empty( $meta['eph']['unsup'] ) ) {
		flxc_system_message( $chat, __( 'Disappearing messages could not be turned on: this WhatsApp connection does not support it in one-to-one chats (Evolution API, OpenWA, Cloud API). Flux WhatsApp API and GOWA do.', 'flx-chat' ) );
		$meta['eph']['unsup'] = time();
		flxc_update_chat( (int) $chat['id'], array( 'meta' => flxc_json( $meta ) ) );
	}
}

/** Personelden gelen mesajda: süre henüz ayarlanmadıysa ya da ayar değiştiyse açılır. */
function flxc_eph_on_message( $msg_id, $chat ) {
	$want = flxc_eph_want();
	if ( ! $want || ! is_array( $chat ) || flxc_eph_known( $chat ) === $want || ! flxc_eph_is_staff_chat( $chat ) ) {
		return;
	}
	$res = flxc_eph_apply( $chat, $want );
	if ( true === $res ) {
		flxc_eph_remember( (int) $chat['id'], $want );
	}
	flxc_eph_note( $chat, $res, $want );
}

/**
 * WhatsApp'ın "kaybolan mesajlar açıldı / kapatıldı" bildirimi (ingest). Her sohbette panele not düşer (WhatsApp'taki
 * bildirim gibi); personel sohbetinde personel değiştirdiyse geri alınır.
 *
 * @param int $exp saniye (0 = kapattı).
 */
function flxc_eph_on_setting( $conn, $jid, $exp, $from_me ) {
	$chat = flxc_find_chat( (string) $conn, (string) $jid );
	if ( ! $chat ) {
		return;
	}
	$exp  = (int) $exp;
	$meta = flxc_decode( $chat['meta'] ?? '' );
	// Kendi ayarımızın yankısı (az önce biz açtık, not yazıldı): ikinci not yok.
	$echo = $from_me && isset( $meta['eph']['exp'] ) && (int) $meta['eph']['exp'] === $exp && (int) ( $meta['eph']['at'] ?? 0 ) > time() - 120;
	if ( ! $echo ) {
		$who = $from_me ? __( 'We', 'flx-chat' ) : __( 'The contact', 'flx-chat' );
		flxc_system_message(
			$chat,
			$exp > 0
				/* translators: 1: who, 2: duration */
				? sprintf( __( '%1$s turned on disappearing messages: %2$s.', 'flx-chat' ), $who, flxc_eph_label( $exp ) )
				/* translators: %s: who */
				: sprintf( __( '%s turned off disappearing messages.', 'flx-chat' ), $who )
		);
	}
	$want = flxc_eph_want();
	if ( $from_me || ! $want || $exp === $want || ! flxc_eph_is_staff_chat( $chat ) ) {
		flxc_eph_remember( (int) $chat['id'], $exp );
		return;
	}
	$res = flxc_eph_apply( $chat, $want );
	if ( true === $res ) {
		flxc_eph_remember( (int) $chat['id'], $want );
		/* translators: %s: duration */
		flxc_system_message( $chat, sprintf( __( 'This is a staff chat: disappearing messages were set back to %s.', 'flx-chat' ), flxc_eph_label( $want ) ) );
	} else {
		flxc_eph_remember( (int) $chat['id'], $exp );
		flxc_eph_note( $chat, $res, $want );
	}
}
