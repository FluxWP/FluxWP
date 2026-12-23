<?php
/**
 * 1.84.0 (Ahmet 2026-12-03): personel araçları gruplara bölünür, token azalır.
 *
 * Her çağrıda yalnız temel araçlar gider (kayıt aç, sorgula, kendi bağışları, kişi). İptal, ödeme, taksit,
 * düzeltme/devir, toplu liste ve rapor grupları personelin mesajındaki kelimeyle kendiliğinden ya da modelin
 * staff_tools_open çağrısıyla açılır; açılan grup o sohbette 30 dk açık kalır, kullanıldıkça süre uzar.
 * Kapalı grupların araç tanımları ve talimat satırları modele gitmez.
 *
 * @flx-lazy
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/bot.php';
require_once __DIR__ . '/staff.php';
require_once __DIR__ . '/store.php';

/**
 * Gruplar: araçlar, kısa ad (modele), kendiliğinden açan kelimeler (küçük harf, düzenli ifade).
 *
 * @return array<string, array{label:string, tools:string[], words:string}>
 */
function flxc_staff_tool_groups() {
	return (array) apply_filters(
		'flxc_staff_tool_groups',
		array(
			'cancel' => array(
				'label' => 'iptal / geri al',
				'tools' => array( 'staff_cancel' ),
				'words' => 'iptal|geri al|vazge[çc]|kayd[ıi] sil',
			),
			'pay'    => array(
				'label' => 'ödeme bildirimi, ödeme linki',
				'tools' => array( 'staff_payment', 'staff_payment_link' ),
				'words' => '[öo]de(di|me|yecek)|nakit|havale|eft|dekont|link|para(y[ıi])? (ald|verdi)',
			),
			'inst'   => array(
				'label' => 'taksit takibi',
				'tools' => array( 'staff_installments' ),
				'words' => 'taksit|vade',
			),
			'edit'   => array(
				'label' => 'kayıt düzeltme (isim, dua, tarih), devir, yeniden gönderme, sertifika, vekâlet',
				'tools' => array( 'staff_edit_record', 'staff_transfer', 'staff_resend', 'staff_send_certificate', 'staff_proxy_taken' ),
				'words' => 'd[üu]zelt|de[ğg]i[şs]tir|tarih|ertele|yanl[ıi][şs]|devret|aktar|tekrar g[öo]nder|yeniden g[öo]nder|sertifika|vek[âa]let',
			),
			'bulk'   => array(
				'label' => 'toplu kayıt (Excel / fotoğraf / PDF liste)',
				'tools' => array( 'staff_bulk' ),
				'words' => 'excel|toplu|liste|tablo|xlsx|\[(belge|foto[ğg]raf|g[öo]rsel|document|image)',
			),
			'report' => array(
				'label' => 'rapor, dosya okuma, zamanlanmış rapor',
				'tools' => array( 'staff_report', 'staff_report_send', 'staff_file_read' ),
				'words' => 'rapor|excel|dosya|pdf|csv|xlsx|her (g[üu]n|hafta|ay|pazartesi|sabah)',
			),
		)
	);
}

/** Grupların açık kalma süresi (sn). */
function flxc_staff_tg_ttl() {
	return max( 300, (int) apply_filters( 'flxc_staff_tg_ttl', 30 * MINUTE_IN_SECONDS ) );
}

/** Gruplama açık mı (filtreyle kapatılabilir: flxc_staff_tool_groups_on). */
function flxc_staff_tg_on() {
	return (bool) apply_filters( 'flxc_staff_tool_groups_on', true );
}

/** @return string[] açık gruplar */
function flxc_staff_tg_active( array $state ) {
	$now = time();
	$out = array();
	foreach ( (array) ( $state['tg'] ?? array() ) as $g => $until ) {
		if ( (int) $until > $now ) {
			$out[] = (string) $g;
		}
	}
	return $out;
}

/** Aracın grubu ya da '' (temel araç). */
function flxc_staff_tg_of__lazy( $tool ) {
	foreach ( flxc_staff_tool_groups() as $g => $def ) {
		if ( in_array( $tool, $def['tools'], true ) ) {
			return $g;
		}
	}
	return '';
}

/**
 * flxc_staff_tools_for çıktısı: kapalı grupların araçları çıkar; kapalı grup varsa staff_tools_open eklenir.
 *
 * @param array $tools Yetkiye göre süzülmüş araç tanımları.
 */
function flxc_staff_tg_filter__lazy( array $tools, array $state ) {
	if ( ! flxc_staff_tg_on() || ! $tools ) {
		return $tools;
	}
	$open   = flxc_staff_tg_active( $state );
	$out    = array();
	$closed = array();
	foreach ( $tools as $t ) {
		$g = flxc_staff_tg_of( (string) ( $t['function']['name'] ?? '' ) );
		if ( '' === $g || in_array( $g, $open, true ) ) {
			$out[] = $t;
		} else {
			$closed[ $g ] = 1;
		}
	}
	if ( $closed ) {
		$groups = flxc_staff_tool_groups();
		$enum   = array_keys( $closed );
		$desc   = array();
		foreach ( $enum as $g ) {
			$desc[] = $g . ' = ' . $groups[ $g ]['label'];
		}
		$f     = flxc_bot_tool_def_fn();
		$out[] = $f(
			'staff_tools_open',
			'Personel işi için gereken araç grubunu açar (sonraki adımda araçlar gelir). Gruplar: ' . implode( '; ', $desc ) . '. İstek bunlardan birine giriyorsa önce bunu çağır; tahmin edip "yapamam" deme.',
			array(
				'groups' => array(
					'type'  => 'array',
					'items' => array( 'type' => 'string', 'enum' => $enum ),
				),
			),
			array( 'groups' )
		);
	}
	return $out;
}

/** Talimata tek satır: kapalı gruplar (yalnız personelin yetkisi olan). */
function flxc_staff_tg_prompt_line__lazy( array $all_names, array $state ) {
	if ( ! flxc_staff_tg_on() ) {
		return '';
	}
	$open   = flxc_staff_tg_active( $state );
	$closed = array();
	foreach ( flxc_staff_tool_groups() as $g => $def ) {
		if ( ! in_array( $g, $open, true ) && array_intersect( $def['tools'], $all_names ) ) {
			$closed[] = $def['label'];
		}
	}
	return $closed ? '- Şu an kapalı araç grupları (gerekince staff_tools_open ile aç, sonra kullan): ' . implode( '; ', $closed ) . '.' : '';
}

/**
 * Grupları aç: state['tg'][grup] = şimdi + süre. Sandbox'ta test durumu, gerçekte sohbet durumu yazılır.
 *
 * @param string[] $groups
 */
function flxc_staff_tg_open__lazy( array $groups, array &$state ) {
	$all   = flxc_staff_tool_groups();
	$until = time() + flxc_staff_tg_ttl();
	$done  = array();
	foreach ( $groups as $g ) {
		$g = (string) $g;
		if ( isset( $all[ $g ] ) ) {
			$state['tg'][ $g ] = $until;
			$done[]            = $g;
		}
	}
	return $done;
}

/** staff_tools_open aracı. */
function flxc_staff_tg_tool__lazy( array $a, array &$state, array &$ctx, $save ) {
	$done = flxc_staff_tg_open( (array) ( $a['groups'] ?? array() ), $state );
	if ( ! $done ) {
		return array( 'ok' => false, 'error' => 'Geçerli grup yok.' );
	}
	$save( $state );
	$ctx['tools_changed'] = 1;
	return array( 'ok' => true, 'opened' => $done, 'note' => 'Araçlar şimdi açık; isteği bu araçlarla sürdür (açıklamalarına göre).' );
}

/**
 * Tur başında: personelin son mesajı bir grubun kelimesini içeriyorsa grup kendiliğinden açılır (modele ek tur
 * gerekmez). Kullanılan grubun süresi uzar.
 *
 * @param array $messages Modele giden mesajlar (son user mesajı okunur).
 */
function flxc_staff_tg_auto__lazy( array $messages, $chat, array &$st_now, array &$ctx ) {
	if ( ! flxc_staff_tg_on() || ! function_exists( 'flxc_staff_identity' ) || ! flxc_staff_identity( $chat, $st_now ) ) {
		return;
	}
	$text = '';
	for ( $i = count( $messages ) - 1; $i >= 0; $i-- ) {
		if ( 'user' === ( $messages[ $i ]['role'] ?? '' ) ) {
			$c    = $messages[ $i ]['content'] ?? '';
			$text = is_string( $c ) ? $c : wp_json_encode( $c );
			break;
		}
	}
	$text = function_exists( 'mb_strtolower' ) ? mb_strtolower( (string) $text ) : strtolower( (string) $text );
	if ( '' === trim( $text ) ) {
		return;
	}
	$want = array();
	foreach ( flxc_staff_tool_groups() as $g => $def ) {
		if ( '' !== $def['words'] && preg_match( '/' . $def['words'] . '/u', $text ) ) {
			$want[] = $g;
		}
	}
	if ( ! $want ) {
		return;
	}
	flxc_staff_tg_open( $want, $st_now );
	if ( ! empty( $ctx['sandbox'] ) ) {
		$ctx['sandbox']['state']['tg'] = $st_now['tg'];
	} elseif ( ! empty( $chat['id'] ) ) {
		$fresh       = flxc_bot_state( flxc_get_chat( (int) $chat['id'] ) );
		$fresh['tg'] = $st_now['tg'];
		flxc_bot_save_state( (int) $chat['id'], $fresh );
	}
}

