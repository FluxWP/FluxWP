<?php
/**
 * @flx-lazy
 */
defined( 'ABSPATH' ) || exit;

/*
 * 1.89.0 (Ahmet): bağlam dökümü. Asistanın her cevabında modele giden girişin nereden geldiği: sistem talimatının
 * bölümleri, araç tanımları, konuşma geçmişi, bu turdaki araç çağrıları/sonuçları. Her model çağrısında parçaların
 * karakter boyu ölçülür, çağrının gerçek giriş token'ına orantılanır, tur boyunca toplanır. Test sohbetinde ve
 * benchmark'ta mesajın altında "Bağlam" olarak görünür, rapora ve indirilen JSON'a girer. 1.89.2: canlı turlarda da
 * ölçülür; turun izine (Arka plan işleri › iz) ve iz mesajına bir satır olarak yazılır.
 */

/** Sistem başlığından kova: prompt | rules | known | staff | memory | reminders | docs | info. */
function flxc_bot_ctx_bucket( $head ) {
	$h = mb_strtolower( (string) $head, 'UTF-8' );
	$map = array(
		'bilinenler'   => 'known',
		'personel'     => 'staff',
		'whatsapp grubu' => 'staff',
		'hafıza'       => 'memory',
		'hatırlatıcı'  => 'reminders',
		'belge'        => 'docs',
		'güvenlik'     => 'rules',
		'bağış ve ödeme' => 'rules',
		'kapanış'      => 'rules',
		'ek talimat'   => 'rules',
		'sistem'       => 'info',
		'kurum hakkında' => 'rules',
	);
	foreach ( $map as $k => $b ) {
		if ( false !== mb_strpos( $h, $k ) ) {
			return $b;
		}
	}
	return 'prompt';
}

/**
 * Bir model çağrısının girişini parçalara ayırır (karakter).
 *
 * @param array $messages OpenAI biçiminde mesajlar (ilki sistem).
 * @param array $tools    Araç tanımları.
 * @param int   $base     Bu turdan önceki mesaj sayısı (sonrakiler bu turun araç çağrıları/sonuçlarıdır).
 * @return array{parts:array<string,int>,heads:array<string,int>,tools:array<string,int>}
 */
function flxc_bot_ctx_measure__lazy( array $messages, array $tools, $base ) {
	$parts = array();
	$heads = array();
	$add   = static function ( &$arr, $k, $n ) {
		$arr[ $k ] = ( $arr[ $k ] ?? 0 ) + (int) $n;
	};
	foreach ( $messages as $i => $m ) {
		$role = (string) ( $m['role'] ?? '' );
		$text = is_string( $m['content'] ?? null ) ? (string) $m['content'] : wp_json_encode( $m['content'] ?? '', JSON_UNESCAPED_UNICODE );
		if ( 0 === $i && 'system' === $role ) {
			$chunks = preg_split( '/\n(?=## )/u', $text );
			foreach ( $chunks as $c ) {
				$head = preg_match( '/^## ([^\n]+)/u', $c, $hm ) ? trim( $hm[1] ) : __( 'Instructions', 'flx-chat' );
				$n    = mb_strlen( $c, 'UTF-8' );
				$add( $parts, flxc_bot_ctx_bucket( $head ), $n );
				$add( $heads, mb_substr( $head, 0, 60 ), $n );
			}
			continue;
		}
		$n = mb_strlen( $text, 'UTF-8' ) + ( ! empty( $m['tool_calls'] ) ? mb_strlen( (string) wp_json_encode( $m['tool_calls'], JSON_UNESCAPED_UNICODE ), 'UTF-8' ) : 0 );
		if ( $i >= $base ) {
			$add( $parts, 'results', $n );
		} elseif ( $i === $base - 1 && 'user' === $role ) {
			$add( $parts, 'last', $n );
		} else {
			$add( $parts, 'history', $n );
		}
	}
	$tl = array();
	foreach ( $tools as $t ) {
		$n = mb_strlen( (string) wp_json_encode( $t, JSON_UNESCAPED_UNICODE ), 'UTF-8' );
		$add( $parts, 'tools', $n );
		$tl[ (string) ( $t['function']['name'] ?? '?' ) ] = $n;
	}
	return array( 'parts' => $parts, 'heads' => $heads, 'tools' => $tl );
}

/**
 * Turun ölçümlerini gerçek giriş token'larıyla birleştirir.
 *
 * @param array $marks [ index => measure ] (index: ctx['usage'] içindeki çağrı sırası).
 * @param array $usage ctx['usage'] listesi.
 * @return array|null {total, calls, parts:[{k,tok,pct}], heads:[{label,tok}], tools:[{name,tok}]}
 */
function flxc_bot_ctx_breakdown__lazy( array $marks, array $usage ) {
	if ( ! $marks ) {
		return null;
	}
	$parts = array();
	$heads = array();
	$tools = array();
	$total = 0;
	foreach ( $marks as $idx => $m ) {
		$in    = (int) ( $usage[ $idx ]['in'] ?? 0 );
		$chars = array_sum( $m['parts'] );
		if ( $chars <= 0 ) {
			continue;
		}
		// Gerçek token sayısı yoksa ~3,5 karakter = 1 token tahmini.
		$ratio  = $in > 0 ? $in / $chars : 1 / 3.5;
		$total += $in > 0 ? $in : (int) round( $chars / 3.5 );
		foreach ( (array) $m['parts'] as $name => $n ) {
			$parts[ $name ] = ( $parts[ $name ] ?? 0 ) + $n * $ratio;
		}
		foreach ( (array) $m['heads'] as $name => $n ) {
			$heads[ $name ] = ( $heads[ $name ] ?? 0 ) + $n * $ratio;
		}
		foreach ( (array) $m['tools'] as $name => $n ) {
			$tools[ $name ] = ( $tools[ $name ] ?? 0 ) + $n * $ratio;
		}
	}
	if ( ! $total ) {
		return null;
	}
	arsort( $parts );
	arsort( $heads );
	arsort( $tools );
	$out = array( 'total' => $total, 'calls' => count( $marks ), 'parts' => array(), 'heads' => array(), 'tools' => array() );
	foreach ( $parts as $k => $t ) {
		$out['parts'][] = array( 'k' => $k, 'tok' => (int) round( $t ), 'pct' => round( 100 * $t / $total, 1 ) );
	}
	foreach ( array_slice( $heads, 0, 12, true ) as $k => $t ) {
		$out['heads'][] = array( 'label' => (string) $k, 'tok' => (int) round( $t ) );
	}
	foreach ( array_slice( $tools, 0, 8, true ) as $k => $t ) {
		$out['tools'][] = array( 'name' => (string) $k, 'tok' => (int) round( $t ) );
	}
	return $out;
}

/** Benchmark raporu (md) için tek satır: "Bağlam: araçlar %38 · geçmiş %22 …". */
function flxc_bot_ctx_line__lazy( $c ) {
	if ( empty( $c['parts'] ) ) {
		return '';
	}
	$lab = flxc_bot_ctx_labels();
	$out = array();
	foreach ( $c['parts'] as $p ) {
		$out[] = ( $lab[ $p['k'] ] ?? $p['k'] ) . ' ' . number_format_i18n( $p['pct'], 0 ) . '% (' . number_format_i18n( $p['tok'] ) . ')';
	}
	return implode( ' · ', $out );
}

/** Kova adları (panel ve rapor). */
function flxc_bot_ctx_labels() {
	return array(
		'prompt'    => __( 'Instructions', 'flx-chat' ),
		'rules'     => __( 'Rules', 'flx-chat' ),
		'info'      => __( 'Tool map', 'flx-chat' ),
		'known'     => __( 'Known facts', 'flx-chat' ),
		'staff'     => __( 'Staff', 'flx-chat' ),
		'memory'    => __( 'Memory', 'flx-chat' ),
		'reminders' => __( 'Reminders', 'flx-chat' ),
		'docs'      => __( 'Documents', 'flx-chat' ),
		'tools'     => __( 'Tool definitions', 'flx-chat' ),
		'history'   => __( 'Chat history', 'flx-chat' ),
		'last'      => __( 'Last message', 'flx-chat' ),
		'results'   => __( 'Tool calls and results', 'flx-chat' ),
	);
}
