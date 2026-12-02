<?php
/**
 * Kendi numarasına yazma testi (1.81.0).
 *
 * WhatsApp'ta kendine mesaj (self chat) fromMe=true ve remoteJid = hattın kendi numarası olarak gelir; normalde bu,
 * "telefondan yazılan giden mesaj" sayılır ve asistan çalışmaz. Flux Mail'deki WhatsApp bağlantısında "Kendi numarasına
 * yazılanlara cevap ver (test)" kutusu açıksa (varsayılan KAPALI) bu mesajlar gelen mesaj gibi işlenir: asistan, kayıt ve
 * diğer tüm akışlar tek telefonla denenebilir.
 *
 * Döngü koruması: asistanın / panelin kendi gönderdiği mesajın yankısı da aynı biçimde (fromMe, kendi numara) gelir.
 * Yankı üç katmanla elenir: (1) bekleyen giden mesajla eşleşme ve kayıtlı wa_id (ingest.php), (2) son 10 dakikada aynı
 * sohbete giden aynı metin, (3) sohbet başına dakikada en çok 10 mesaj kesici.
 *
 * @package FLX_CHAT
 */

defined( 'ABSPATH' ) || exit;

/** Dakikada en çok kaç kendine yazılan mesaj işlenir (yankı döngüsüne karşı son çare). */
const FLXC_SELF_CHAT_RATE = 10;

/**
 * Bu bağlantıda kendi numarasına yazma testi açık mı? Varsayılan: hayır.
 *
 * @param string $conn_id Bağlantı kimliği.
 */
function flxc_conn_self_chat( $conn_id ) {
	$on   = false;
	$conn = flxc_get_connection( (string) $conn_id );
	if ( $conn && 'flxi' === $conn['source'] && flxc_flxi_on() && function_exists( 'flxi_wa_self_chat' ) ) {
		$on = (bool) flxi_wa_self_chat( (int) $conn['provider_id'] );
	}
	return (bool) apply_filters( 'flxc_conn_self_chat', $on, (string) $conn_id );
}

/**
 * Hattın kendi numarası (yalnız rakamlar). Önce webhook'un `sender` alanı, sonra Flux Mail'in hat durumu.
 *
 * @param string $conn_id Bağlantı kimliği.
 * @param string $hint    Webhook kökündeki `sender` (jid olabilir).
 */
function flxc_conn_own_phone( $conn_id, $hint = '' ) {
	$phone = '' !== (string) $hint ? flxc_jid_phone( (string) $hint ) : '';
	if ( '' === $phone ) {
		$conn = flxc_get_connection( (string) $conn_id );
		if ( $conn && 'flxi' === $conn['source'] && flxc_flxi_on() && function_exists( 'flxi_whatsapp_state' ) ) {
			// Önce önbellek (webhook içinde sunucuya gitmeyelim); numara yoksa hat durumu sorulur.
			$st = function_exists( 'flxi_wa_cached_state' ) ? (array) flxi_wa_cached_state( (int) $conn['provider_id'] ) : array();
			if ( empty( $st['me'] ) ) {
				$st = (array) flxi_whatsapp_state( (int) $conn['provider_id'] );
			}
			$phone = preg_replace( '/\D+/', '', (string) ( $st['me'] ?? '' ) );
		}
	}
	return (string) apply_filters( 'flxc_conn_own_phone', preg_replace( '/\D+/', '', (string) $phone ), (string) $conn_id );
}

/** İki numara aynı mı? Uluslararası biçim farkları için son 10 hane de yeter. */
function flxc_self_chat_same_phone( $a, $b ) {
	$a = preg_replace( '/\D+/', '', (string) $a );
	$b = preg_replace( '/\D+/', '', (string) $b );
	if ( '' === $a || '' === $b ) {
		return false;
	}
	return $a === $b || ( strlen( $a ) >= 10 && strlen( $b ) >= 10 && substr( $a, -10 ) === substr( $b, -10 ) );
}

/** Bu jid bu bağlantının kendi numarası mı (grup değil)? */
function flxc_self_chat_is_own_jid( $conn_id, $jid, $opts = array() ) {
	if ( '' === (string) $jid || flxc_is_group_jid( $jid ) || ! flxc_conn_self_chat( $conn_id ) ) {
		return false;
	}
	$phone = flxc_jid_phone( $jid );
	return '' !== $phone && flxc_self_chat_same_phone( $phone, flxc_conn_own_phone( $conn_id, (string) ( $opts['sender'] ?? '' ) ) );
}

/**
 * fromMe mesaj, kendine yazılan ve gelen sayılacak bir mesaj mı?
 *
 * @param string $conn_id Bağlantı.
 * @param array  $chat   Sohbet satırı.
 * @param string $jid    Çözülmüş jid.
 * @param array  $p      flxc_parse_wa_message sonucu.
 * @param array  $opts   ingest seçenekleri (sender, history).
 */
function flxc_self_chat_inbound( $conn_id, $chat, $jid, array $p, $opts = array() ) {
	if ( ! empty( $opts['history'] ) || ! flxc_self_chat_is_own_jid( $conn_id, $jid, $opts ) ) {
		return false;
	}
	global $wpdb;
	$mt   = flxc_table( 'messages' );
	$body = trim( (string) $p['body'] );
	if ( '' !== $body ) {
		// Yankı: son 10 dakikada bu sohbete giden aynı metin (asistan, panel, otomatik yanıt).
		$min  = ( time() - 10 * MINUTE_IN_SECONDS ) * 1000;
		$echo = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $mt WHERE chat_id = %d AND direction = 'out' AND ts > %d AND TRIM(body) = %s LIMIT 1", (int) $chat['id'], $min, $body ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		if ( $echo ) {
			return false;
		}
	}
	// Kesici: dakikada en çok FLXC_SELF_CHAT_RATE mesaj.
	$key = 'flxc_selfchat_' . (int) $chat['id'];
	$n   = (int) get_transient( $key );
	if ( $n >= (int) apply_filters( 'flxc_self_chat_rate', FLXC_SELF_CHAT_RATE ) ) {
		return false;
	}
	set_transient( $key, $n + 1, MINUTE_IN_SECONDS );
	return true;
}

/**
 * Kendi numarana yazma testinde, asistanın (giden) mesajına attığın tepki mi? Asistanın kendi tepkisi gelen mesajın
 * üstünde olur (hedef giden değil), o yüzden hedefi giden olan tepki senindir.
 */
function flxc_self_chat_reaction( $conn_id, $jid, $target_wa, $opts = array() ) {
	if ( ! flxc_self_chat_is_own_jid( $conn_id, $jid, $opts ) ) {
		return false;
	}
	$t = flxc_find_message_by_wa( $conn_id, (string) $target_wa );
	return $t && 'out' === $t['direction'];
}
