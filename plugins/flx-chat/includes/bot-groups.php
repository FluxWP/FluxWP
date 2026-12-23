<?php
/**
 * 1.81.0 (Ahmet): asistan seçilen WhatsApp gruplarında da çalışır.
 *
 * - Gruplar Ayarlar › Asistan › "Asistan gruplarda"dan eklenir; her grubun yetki düzeyi (yalnız sorgu / tam
 *   personel yetkisi) ve ne zaman cevap vereceği (etiketlenince ya da her personel mesajında) seçilir.
 * - Yalnız personel olarak tanınan numaralara cevap verilir; yazan kişinin kendi rol yetkileri ayrıca geçerlidir.
 * - Grup içindeki sohbet asistana gitmez: yalnız asistana sorulan (etiket, "asistan" diye başlayan, asistanın
 *   mesajına yanıt) mesajlar okunur ve cevaplanır.
 *
 * @flx-lazy flxc_bot_role_tools, flxc_bot_role_prompt
 * @flx-lazy-order 54
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

/**
 * Ayarlı gruplar.
 *
 * @return array jid => { level read|full, trigger mention|all }
 */
function flxc_bot_groups() {
	$out = array();
	foreach ( (array) flxc_setting( 'bot_groups' ) as $jid => $g ) {
		$jid = (string) $jid;
		$g   = (array) $g;
		$lv  = (string) ( $g['level'] ?? '' );
		if ( ! flxc_is_group_jid( $jid ) || ! in_array( $lv, array( 'read', 'full' ), true ) ) {
			continue;
		}
		$out[ $jid ] = array(
			'level'   => $lv,
			'trigger' => 'all' === ( $g['trigger'] ?? '' ) ? 'all' : 'mention',
		);
	}
	return $out;
}

/** Grubun ayarı ya da null (asistan bu grupta çalışmaz). */
function flxc_bot_group__lazy( $jid ) {
	$g = flxc_bot_groups();
	return $g[ (string) $jid ] ?? null;
}

/** Grup mesajları kaydedilsin mi: grupları göster açık ya da asistanın grubu. */
function flxc_group_allowed__lazy( $jid ) {
	return ! flxc_is_group_jid( $jid ) || flxc_setting( 'show_groups' ) || null !== flxc_bot_group( $jid );
}

/** Ayar kaydı: formdan gelen bot_groups[jid][level|trigger]. Ekip grubu (yansıtma) asistan grubu olamaz. */
function flxc_bot_groups_parse( $in, $mirror = '' ) {
	$out = array();
	foreach ( (array) $in as $jid => $g ) {
		$jid = sanitize_text_field( (string) $jid );
		$g   = (array) $g;
		$lv  = (string) ( $g['level'] ?? '' );
		if ( ! preg_match( '/^[0-9-]{5,60}@g\.us$/', $jid ) || $jid === (string) $mirror || ! in_array( $lv, array( 'read', 'full' ), true ) ) {
			continue;
		}
		$out[ $jid ] = array(
			'level'   => $lv,
			'trigger' => 'all' === ( $g['trigger'] ?? '' ) ? 'all' : 'mention',
		);
	}
	return $out;
}

/* ---------- Hattın kendi numarası (etiket tanıma) ---------- */

/** Evolution webhook gövdesindeki "sender" hattın kendi JID'idir; değişince saklanır. */
function flxc_line_me_learn( $conn_id, $jid ) {
	$p = flxc_jid_phone( (string) $jid );
	if ( '' === $p ) {
		return;
	}
	$all = (array) get_option( 'flxc_line_me', array() );
	if ( ( $all[ $conn_id ] ?? '' ) !== $p ) {
		$all[ $conn_id ] = $p;
		update_option( 'flxc_line_me', $all, false );
	}
}

function flxc_line_me( $conn_id ) {
	$all = (array) get_option( 'flxc_line_me', array() );
	return (string) ( $all[ $conn_id ] ?? '' );
}

/* ---------- Gelen grup mesajı ---------- */

/** Grup mesajını yazanın telefon numarası (gizli kimlik @lid değil). */
function flxc_group_sender_phone( array $key, array $d ) {
	foreach ( array( $key, $d ) as $src ) {
		foreach ( array( 'participantPn', 'participantAlt', 'participant' ) as $k ) {
			$v = (string) ( $src[ $k ] ?? '' );
			if ( '' !== $v && false === strpos( $v, '@lid' ) ) {
				$p = flxc_jid_phone( $v );
				if ( '' !== $p ) {
					return $p;
				}
			}
		}
	}
	return '';
}

/** Mesajdaki contextInfo (etiketler, yanıtlanan mesaj). */
function flxc_group_context( array $d ) {
	if ( ! empty( $d['contextInfo'] ) && is_array( $d['contextInfo'] ) ) {
		return $d['contextInfo'];
	}
	foreach ( (array) ( $d['message'] ?? array() ) as $v ) {
		if ( is_array( $v ) && ! empty( $v['contextInfo'] ) && is_array( $v['contextInfo'] ) ) {
			return $v['contextInfo'];
		}
	}
	return array();
}

/** Asistanı çağıran kelimeler (mesajın başında ya da @ ile). */
function flxc_bot_group_words() {
	$w = array_filter( array_map( 'trim', (array) apply_filters( 'flxc_bot_group_words', array( 'asistan', 'assistant' ) ) ) );
	return $w ? $w : array( 'asistan' );
}

/**
 * Ingest: grup mesajına yazan numara ve "asistana soruldu" işareti (g_ask) eklenir. Yalnız personel numarası işaretlenir.
 *
 * @param array $meta Mesaj meta'sı.
 * @param array $p    flxc_parse_wa_message çıktısı.
 */
function flxc_bot_group_mark__lazy( array $meta, $conn_id, $chat, array $key, array $d, array $p ) {
	$g = flxc_bot_group( (string) ( $chat['jid'] ?? '' ) );
	if ( ! $g ) {
		return $meta;
	}
	$phone = flxc_group_sender_phone( $key, $d );
	if ( '' === $phone ) {
		return $meta;
	}
	$meta['sender_phone'] = $phone;
	if ( ! function_exists( 'flxc_staff_on' ) || ! flxc_staff_on() || ! function_exists( 'flxr_phone_identity' ) ) {
		return $meta;
	}
	$id = flxr_phone_identity( $phone );
	if ( ! $id || ! flxc_staff_can( $id, 'flxc_staff_tools' ) ) {
		return $meta;
	}
	if ( 'all' === $g['trigger'] || flxc_bot_group_called( $conn_id, $chat, $d, $p ) ) {
		$meta['g_ask'] = 1;
	}
	return $meta;
}

/** Asistan çağrıldı mı: hattın etiketi, asistan kelimesi ya da asistanın / hattın mesajına yanıt. */
function flxc_bot_group_called( $conn_id, $chat, array $d, array $p ) {
	$ctx = flxc_group_context( $d );
	$me  = flxc_line_me( $conn_id );
	if ( '' !== $me ) {
		foreach ( (array) ( $ctx['mentionedJid'] ?? array() ) as $m ) {
			if ( flxc_jid_phone( (string) $m ) === $me ) {
				return true;
			}
		}
		if ( ! empty( $ctx['participant'] ) && flxc_jid_phone( (string) $ctx['participant'] ) === $me ) {
			return true;
		}
	}
	$quoted = (string) ( $p['quoted'] ?? ( $ctx['stanzaId'] ?? '' ) );
	if ( '' !== $quoted && ! empty( $chat['id'] ) ) {
		global $wpdb;
		$dir = $wpdb->get_var( $wpdb->prepare( 'SELECT direction FROM ' . flxc_table( 'messages' ) . ' WHERE chat_id = %d AND wa_id = %s LIMIT 1', (int) $chat['id'], $quoted ) ); // phpcs:ignore
		if ( 'out' === $dir ) {
			return true;
		}
	}
	$text  = function_exists( 'mb_strtolower' ) ? mb_strtolower( trim( (string) ( $p['body'] ?? '' ) ) ) : strtolower( trim( (string) ( $p['body'] ?? '' ) ) );
	$words = implode( '|', array_map( 'preg_quote', flxc_bot_group_words() ) );
	return '' !== $text && (bool) preg_match( '/(^@?(' . $words . ')\b|@(' . $words . ')\b)/u', $text );
}

/** Grupta asistana en son soran personelin numarası (bu turun sahibi). */
function flxc_bot_group_author__lazy( $chat_id ) {
	global $wpdb;
	$meta = $wpdb->get_var( $wpdb->prepare( 'SELECT meta FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction = 'in' AND meta LIKE %s ORDER BY id DESC LIMIT 1", (int) $chat_id, '%"g_ask":1%' ) ); // phpcs:ignore
	$m    = flxc_decode( (string) $meta );
	return flxc_normalize_phone( (string) ( $m['sender_phone'] ?? '' ) );
}

/** Grup sohbeti mi (id ile; tur içinde sık çağrılır). */
function flxc_bot_is_group_chat__lazy( $chat_id ) {
	static $c = array();
	$chat_id = (int) $chat_id;
	if ( ! isset( $c[ $chat_id ] ) ) {
		$chat           = flxc_get_chat( $chat_id );
		$c[ $chat_id ] = $chat && flxc_is_group_jid( (string) $chat['jid'] );
	}
	return $c[ $chat_id ];
}

/* ---------- Araçlar ve talimat ---------- */

/** Grupta açık araçlar. Yazanın kendi yetkisi (staff caps) ayrıca geçerlidir. */
function flxc_bot_group_tool_names( $level ) {
	$read = array( 'current_time', 'search_site', 'donation_options', 'send_price_list', 'react', 'read_doc', 'team_note', 'staff_query', 'staff_report', 'staff_report_send', 'staff_my_donations', 'staff_installments', 'staff_file_read', 'staff_person', 'find_chats', 'read_chat', 'staff_tools_open' );
	$full = array( 'edit_dua' );
	return (array) apply_filters( 'flxc_bot_group_tools', 'full' === $level ? array_merge( $read, $full ) : $read, $level );
}

add_filter(
	'flxc_bot_role_tools',
	function ( $tools, $role, $chat ) {
		$g = is_array( $chat ) ? flxc_bot_group( (string) ( $chat['jid'] ?? '' ) ) : null;
		if ( ! $g ) {
			return $tools;
		}
		if ( 'staff' !== $role ) {
			return array(); // Personel değil: grupta hiçbir araç yok (zaten cevap verilmez).
		}
		$allow = flxc_bot_group_tool_names( $g['level'] );
		return array_values(
			array_filter(
				(array) $tools,
				function ( $t ) use ( $allow, $g ) {
					$n = (string) ( $t['function']['name'] ?? '' );
					return in_array( $n, $allow, true ) || ( 'full' === $g['level'] && 0 === strpos( $n, 'staff_' ) );
				}
			)
		);
	},
	99,
	3
);

add_filter(
	'flxc_bot_role_prompt',
	function ( $p, $role, $chat ) {
		$g = is_array( $chat ) ? flxc_bot_group( (string) ( $chat['jid'] ?? '' ) ) : null;
		if ( ! $g ) {
			return $p;
		}
		$id   = function_exists( 'flxc_staff_identity' ) ? flxc_staff_identity( $chat, flxc_bot_state( $chat ) ) : null;
		$name = $id ? (string) $id['name'] : '';
		$t    = "## WhatsApp grubu\nBu bir personel WhatsApp grubu; birden çok kişi yazar. Geçmişte her mesajın başında [Ad] var. Şu an sana soran: " . ( '' !== $name ? $name : 'personel' ) . '. Yalnız sana sorulan son isteğe cevap ver, cevaba kişinin adıyla hitap ederek başla, kısa yaz. '
			. 'Bağışçının telefon numarası, adresi gibi kişisel bilgileri grupta açık yazma (gerekirse maskeli). ';
		$t   .= 'read' === $g['level']
			? 'Bu grupta yetki: yalnız sorgu ve rapor. Kayıt açma, iptal, ödeme, düzeltme, devir gibi işlemler bu grupta yapılamaz; isteyene birebir sohbetten yazmasını söyle.'
			: 'Bu grupta yetki: personelin kendi yetkileri kadar. Onay isteyen işlemlerde onayı yalnız işi isteyen kişi verebilir.';
		return trim( $p . "\n\n" . $t );
	},
	99,
	3
);

/** Grupları göster kapalıyken sohbet listesi koşulu: gruplar gizli, asistanın grupları görünür. */
function flxc_group_hide_sql__lazy() {
	global $wpdb;
	$jids = array_keys( flxc_bot_groups() );
	if ( ! $jids ) {
		return "jid NOT LIKE '%@g.us'";
	}
	$in = implode( ',', array_map( function ( $j ) use ( $wpdb ) { return $wpdb->prepare( '%s', $j ); }, $jids ) );
	return "(jid NOT LIKE '%@g.us' OR jid IN ($in))";
}
