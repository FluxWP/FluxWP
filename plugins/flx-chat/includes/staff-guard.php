<?php
/**
 * Personel güvenlik ağları (Ahmet 2026-12-03, denetim B2 + B6).
 *
 * B2: personelin yazdığı bağışçı numarası. Mesaj göndermeden önce numara WhatsApp'ta var mı bakılır (7 gün
 *     önbellek); yoksa mesajlar bağışçıya değil personele gider ve özet uyarır. Personel başına günde en çok
 *     N (vars. 50) yeni numaraya mesaj gider; aşılınca kayıt açılır ama mesajlar personele gelir (hat ban riski).
 * B6: AI günlük bütçesi. Bağışçı sohbetleri bütçenin %80'ine gelince durur (yedek mesaj + ekibe), personel
 *     sohbetleri bütçenin sonuna kadar devam eder.
 *
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

/* ---------- B2: numara doğrulama ---------- */

/**
 * Numara WhatsApp'ta var mı. true / false / null (bilinmiyor: sağlayıcı desteklemiyor ya da hata).
 *
 * @return array{exists:?bool,name:string}
 */
function flxc_staff_wa_lookup( $conn, $phone ) {
	$phone = flxc_normalize_phone( (string) $phone );
	if ( strlen( $phone ) < 10 || '' === (string) $conn ) {
		return array( 'exists' => null, 'name' => '' );
	}
	$key = 'flxc_wa_' . md5( $conn . '|' . $phone );
	$c   = get_transient( $key );
	if ( is_array( $c ) ) {
		return $c;
	}
	// Numaranın sohbeti zaten varsa WhatsApp'tadır; dış istek atılmaz.
	global $wpdb;
	$known = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . flxc_table( 'chats' ) . " WHERE phone = %s AND jid NOT LIKE '%%@g.us' LIMIT 1", $phone ) ); // phpcs:ignore
	if ( $known ) {
		$out = array( 'exists' => true, 'name' => '' );
		set_transient( $key, $out, 7 * DAY_IN_SECONDS );
		return $out;
	}
	$r = function_exists( 'flxc_evo_check_numbers' ) ? flxc_evo_check_numbers( $conn, array( $phone ) ) : null;
	if ( ! is_array( $r ) ) {
		return array( 'exists' => null, 'name' => '' );
	}
	$row = $r[ $phone ] ?? ( $r ? reset( $r ) : null );
	$out = array(
		'exists' => is_array( $row ) ? (bool) $row['exists'] : false,
		'name'   => is_array( $row ) ? (string) ( $row['name'] ?? '' ) : '',
	);
	set_transient( $key, $out, ( $out['exists'] ? 7 : 1 ) * DAY_IN_SECONDS );
	return $out;
}

/** Personel başına günlük yeni numara sınırı (Ayarlar › Personel; 0 = sınırsız). */
function flxc_staff_new_number_cap() {
	return max( 0, (int) flxc_setting( 'staff_new_numbers' ) );
}

/** Bu numara bugün bu personel için "yeni" sayılır mı (sohbeti yok ve bugün listede değil). */
function flxc_staff_new_number_state( $user_id, $phone ) {
	$day = wp_date( 'Y-m-d' );
	$m   = (array) get_user_meta( (int) $user_id, 'flxc_new_nums', true );
	if ( ( $m['day'] ?? '' ) !== $day ) {
		$m = array( 'day' => $day, 'nums' => array() );
	}
	return $m;
}

/**
 * Mesaj gönderilmeden önce: numara WhatsApp'ta mı, günlük yeni numara sınırı aşıldı mı.
 *
 * @return array{send:bool,reason:string,name:string}
 */
function flxc_staff_number_guard( array $id, $chat, $phone, $commit = false ) {
	$phone = flxc_normalize_phone( (string) $phone );
	$conn  = (string) ( $chat['conn'] ?? '' );
	$look  = flxc_staff_wa_lookup( $conn, $phone );
	if ( false === $look['exists'] ) {
		return array( 'send' => false, 'reason' => 'not_on_whatsapp', 'name' => '' );
	}
	$cap = flxc_staff_new_number_cap();
	$uid = (int) ( $id['user_id'] ?? 0 );
	if ( $cap && $uid ) {
		global $wpdb;
		$has_chat = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM ' . flxc_table( 'chats' ) . ' WHERE phone = %s LIMIT 1', $phone ) ); // phpcs:ignore
		if ( ! $has_chat ) {
			$m = flxc_staff_new_number_state( $uid, $phone );
			if ( ! in_array( $phone, (array) $m['nums'], true ) ) {
				if ( count( (array) $m['nums'] ) >= $cap ) {
					return array( 'send' => false, 'reason' => 'daily_cap', 'name' => $look['name'] );
				}
				if ( $commit ) {
					$m['nums'][] = $phone;
					update_user_meta( $uid, 'flxc_new_nums', $m );
				}
			}
		}
	}
	return array( 'send' => true, 'reason' => '', 'name' => $look['name'] );
}

/** Modele ve personele kısa açıklama. */
function flxc_staff_number_note( array $g, $phone ) {
	if ( 'not_on_whatsapp' === $g['reason'] ) {
		return sprintf( '%s numarası WhatsApp\'ta görünmüyor; bağışçıya mesaj gönderilmez, ödeme bilgileri personele gelir. Personele numarayı kontrol etmesini söyle (yanlış yazılmış olabilir).', flxc_format_phone( $phone ) );
	}
	if ( 'daily_cap' === $g['reason'] ) {
		return sprintf( 'Bugün yeni numaralara gönderilebilecek mesaj sınırı (%d) doldu; bu kaydın mesajları bağışçıya değil personele gelir. Personele kısaca söyle.', flxc_staff_new_number_cap() );
	}
	return '' !== $g['name'] ? sprintf( 'WhatsApp adı: %s. Ödeyecek kişinin adıyla uyuşmuyorsa personele numarayı teyit ettir.', $g['name'] ) : '';
}

/* ---------- B6: AI bütçesinde personel önceliği ---------- */

/**
 * Bağışçı sohbetleri için bütçe eşiği (yüzde). Flux AI günlük harcama bilgisini veriyorsa ve bağışçı sohbeti bu
 * eşiği geçtiyse asistan bağışçıya cevap vermez (yedek mesaj + ekibe devir); personel sohbeti sona kadar sürer.
 */
function flxc_ai_donor_share() {
	return max( 0, min( 100, (int) flxc_setting( 'ai_donor_share' ) ) );
}

/**
 * AI harcaması / sınırı (Flux AI'ın gün/hafta/ay sınırlarından en dolu olanı; filtre flxc_ai_budget_status).
 * Sınır yoksa null: kısıt uygulanmaz.
 *
 * @return array{spent:float,limit:float}|null
 */
function flxc_ai_budget_status() {
	$b = null;
	if ( function_exists( 'flxai_budget_status' ) ) {
		// Sınırı olan dönemlerden (gün / hafta / ay) en dolu olanı.
		foreach ( (array) flxai_budget_status() as $row ) {
			$lim = (float) ( $row['limit'] ?? 0 );
			if ( $lim > 0 && ( ! $b || (float) $row['spent'] / $lim > $b['spent'] / $b['limit'] ) ) {
				$b = array( 'spent' => (float) $row['spent'], 'limit' => $lim );
			}
		}
	}
	$b = apply_filters( 'flxc_ai_budget_status', $b );
	if ( ! is_array( $b ) || empty( $b['limit'] ) || (float) $b['limit'] <= 0 ) {
		return null;
	}
	return array( 'spent' => (float) ( $b['spent'] ?? 0 ), 'limit' => (float) $b['limit'] );
}

/** Bağışçı sohbeti bütçe yüzünden beklemeli mi. */
function flxc_ai_donor_blocked( $chat, array $state = array() ) {
	$share = flxc_ai_donor_share();
	if ( ! $share || $share >= 100 ) {
		return false;
	}
	$b = flxc_ai_budget_status();
	if ( ! $b || $b['spent'] < $b['limit'] * $share / 100 ) {
		return false;
	}
	return ! ( function_exists( 'flxc_staff_identity' ) && flxc_staff_identity( $chat, $state ) );
}
