<?php
/**
 * 1.84.0 (Ahmet, denetim B4): kaçan webhook mesajları geri alınır.
 *
 * Sunucu yoğunken webhook 502/503 alırsa o mesaj panele de asistana da hiç gelmez. İş kuyruğu her dürtüldüğünde
 * (en çok 3 dakikada bir) her bağlantının son mesajları WhatsApp sağlayıcısından tek istekle çekilir; panelde
 * olmayanlar eklenir. Son 15 dakikadaki gelen mesaj canlı gibi işlenir (asistan cevaplar); daha eskisi yalnız
 * geçmişe yazılır. Sağlayıcı desteklemiyorsa (ör. WhatsApp Cloud API) sessizce geçilir.
 *
 * @flx-lazy flxc_jobs_poked, flxc_jobs_tick
 * @flx-lazy-order 52
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/connections.php';
require_once __DIR__ . '/evolution.php';
require_once __DIR__ . '/ingest.php';
require_once __DIR__ . '/store.php';

add_action( 'flxc_jobs_poked', 'flxc_sync_gap_run' );
add_action( 'flxc_jobs_tick', 'flxc_sync_gap_run' );

/** Kaç saniyede bir bakılır (filtre flxc_sync_gap_every, en az 60). */
function flxc_sync_gap_every() {
	return max( 60, (int) apply_filters( 'flxc_sync_gap_every', 180 ) );
}

function flxc_sync_gap_run() {
	if ( ! flxc_setting( 'sync_gap_on' ) || get_transient( 'flxc_sync_gap' ) ) {
		return 0;
	}
	set_transient( 'flxc_sync_gap', 1, flxc_sync_gap_every() );
	if ( ! flxc_lock_acquire( 'sync_gap', 60 ) ) {
		return 0;
	}
	$added = 0;
	try {
		foreach ( flxc_connections() as $c ) {
			$id = (string) ( $c['id'] ?? '' );
			if ( '' === $id || flxc_is_virtual_conn( $id ) || is_wp_error( flxc_connection_config( $id ) ) ) {
				continue;
			}
			$added += flxc_sync_gap_conn( $id );
		}
	} finally {
		flxc_lock_release( 'sync_gap' );
	}
	if ( $added ) {
		update_option( 'flxc_sync_gap_last', array( 'at' => time(), 'added' => $added ), false );
	}
	return $added;
}

/** Bir bağlantının son mesajları; eksik olan eklenir. @return int eklenen */
function flxc_sync_gap_conn( $conn ) {
	$r = flxc_evo(
		$conn,
		'POST',
		'/chat/findMessages/{instance}',
		array(
			'where'  => new stdClass(),
			'page'   => 1,
			'offset' => (int) apply_filters( 'flxc_sync_gap_limit', 40 ),
		),
		10
	);
	if ( empty( $r['ok'] ) ) {
		return 0;
	}
	$j    = (array) $r['json'];
	$recs = isset( $j['messages']['records'] ) ? (array) $j['messages']['records'] : ( isset( $j[0] ) ? $j : array() );
	$now  = time();
	$live = $now - 15 * MINUTE_IN_SECONDS;
	$todo = array();
	foreach ( $recs as $rec ) {
		if ( ! is_array( $rec ) || empty( $rec['key']['id'] ) ) {
			continue;
		}
		$ts = (int) floor( flxc_wa_timestamp( $rec['messageTimestamp'] ?? 0 ) / 1000 );
		// Çok yeni mesaj (webhook yolda olabilir) ve 2 saatten eski olan alınmaz.
		if ( $ts > $now - 30 || $ts < $now - 2 * HOUR_IN_SECONDS ) {
			continue;
		}
		if ( flxc_find_message_by_wa( $conn, (string) $rec['key']['id'] ) ) {
			continue;
		}
		$todo[] = array( $ts, $rec );
	}
	usort(
		$todo,
		function ( $a, $b ) {
			return $a[0] <=> $b[0];
		}
	);
	$added = 0;
	foreach ( $todo as $t ) {
		$hist = $t[0] < $live || ! empty( $t[1]['key']['fromMe'] );
		if ( flxc_ingest_message( $conn, $t[1], $hist ? array( 'history' => true ) : array() ) ) {
			++$added;
		}
	}
	return $added;
}
