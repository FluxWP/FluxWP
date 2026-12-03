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
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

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
	$meta['eph'] = array( 'exp' => (int) $exp, 'at' => time() );
	flxc_update_chat( (int) $chat_id, array( 'meta' => flxc_json( $meta ) ) );
}

/**
 * Sağlayıcıdan sohbetin süresini ayarlar.
 *
 * @return bool
 */
function flxc_eph_apply( $chat, $exp ) {
	$conn = (string) ( $chat['conn'] ?? '' );
	if ( '' === $conn || get_transient( 'flxc_eph_no_' . md5( $conn ) ) ) {
		return false;
	}
	$cfg = flxc_connection_config( $conn );
	if ( is_wp_error( $cfg ) || ! empty( $cfg['wacloud'] ) ) {
		return false;
	}
	$r = flxc_evo( $conn, 'POST', '/chat/updateDisappearing/{instance}', array( 'number' => (string) $chat['jid'], 'expiration' => (int) $exp ), 10 );
	if ( empty( $r['ok'] ) ) {
		// 404 / 405 / 501: bu sağlayıcıda uç yok (Evolution, OpenWA). Bir gün yeniden denenmez.
		if ( in_array( (int) ( $r['code'] ?? 0 ), array( 404, 405, 501 ), true ) ) {
			set_transient( 'flxc_eph_no_' . md5( $conn ), 1, DAY_IN_SECONDS );
		}
		return false;
	}
	return true;
}

/** Personelden gelen mesajda: süre henüz ayarlanmadıysa ya da ayar değiştiyse açılır. */
function flxc_eph_on_message( $msg_id, $chat ) {
	$want = flxc_eph_want();
	if ( ! $want || ! is_array( $chat ) || flxc_eph_known( $chat ) === $want || ! flxc_eph_is_staff_chat( $chat ) ) {
		return;
	}
	if ( flxc_eph_apply( $chat, $want ) ) {
		flxc_eph_remember( (int) $chat['id'], $want );
	}
}

/**
 * WhatsApp'ın "kaybolan mesajlar açıldı / kapatıldı" bildirimi (ingest). Personel değiştirdiyse geri alınır.
 *
 * @param int $exp saniye (0 = kapattı).
 */
function flxc_eph_on_setting( $conn, $jid, $exp, $from_me ) {
	$chat = flxc_find_chat( (string) $conn, (string) $jid );
	if ( ! $chat ) {
		return;
	}
	$want = flxc_eph_want();
	if ( $from_me || ! $want || (int) $exp === $want || ! flxc_eph_is_staff_chat( $chat ) ) {
		flxc_eph_remember( (int) $chat['id'], (int) $exp );
		return;
	}
	if ( flxc_eph_apply( $chat, $want ) ) {
		flxc_eph_remember( (int) $chat['id'], $want );
		flxc_system_message( $chat, __( 'The staff member changed disappearing messages; they were set back automatically.', 'flx-chat' ) );
	} else {
		flxc_eph_remember( (int) $chat['id'], (int) $exp );
	}
}
