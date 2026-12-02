<?php
/**
 * 1.29.0: WhatsApp sunucusu ile bağlantıların eşitlenmesi (Evolution, Flux WPAPI, OpenWA, GOWA).
 * Adres + genel API anahtarı girilince sunucudaki hesaplar (instance) bağlantı olarak eklenir; hesabı olmayan
 * bağlantıya ilk boştaki hesap bağlanır. Sonra kayıtta, Bağlantılar açılınca (10 dk'da bir) ve saatte bir
 * yeniden eşitlenir: sunucuda yeni açılan hesap eklenir, silinen hesabın bağlantısı "sunucuda yok" görünür
 * (silinmez). Elle silinen bağlantının hesabı bir daha eklenmez. Sunucu başka sitelerle paylaşılıyorsa
 * bağlantıdaki "Sunucudaki tüm hesapları ekle" kapatılır.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

function flxi_wa_server_key( $c ) {
	return $c['type'] . '|' . untrailingslashit( strtolower( (string) ( $c['config']['base_url'] ?? '' ) ) );
}

/** Eşitlenen sunucular: anahtar => o sunucunun ilk (en eski) bağlantısı. Eşitleme kapalı olanlar dahil edilmez. */
function flxi_wa_sync_servers() {
	$out = array();
	foreach ( flxi_list_connections( 'whatsapp' ) as $c ) {
		if ( ! flxi_is_evo_type( $c['type'] ) || '' === (string) ( $c['config']['base_url'] ?? '' ) || '' === (string) ( $c['config']['api_key'] ?? '' ) ) {
			continue;
		}
		$k = flxi_wa_server_key( $c );
		if ( ! isset( $out[ $k ] ) || (int) $c['id'] < (int) $out[ $k ]['id'] ) {
			$out[ $k ] = $c;
		}
	}
	foreach ( $out as $k => $c ) {
		if ( empty( $c['config']['sync_all'] ) && array_key_exists( 'sync_all', (array) $c['config'] ) ) {
			unset( $out[ $k ] );
		}
	}
	return $out;
}

/** Elle silinen bağlantıların hesapları: sunucu anahtarı => [ instance adı ]. */
function flxi_wa_sync_skip( $key = null ) {
	$all = get_option( 'flxi_wa_sync_skip', array() );
	$all = is_array( $all ) ? $all : array();
	return null === $key ? $all : (array) ( $all[ $key ] ?? array() );
}

/** Bağlantı silinirken: hesabı eşitlemede yeniden eklenmesin. */
function flxi_wa_sync_forget( $c ) {
	if ( ! $c || ! flxi_is_evo_type( $c['type'] ) || '' === (string) ( $c['config']['instance'] ?? '' ) ) {
		return;
	}
	$all         = flxi_wa_sync_skip();
	$k           = flxi_wa_server_key( $c );
	$all[ $k ]   = array_values( array_unique( array_merge( (array) ( $all[ $k ] ?? array() ), array( (string) $c['config']['instance'] ) ) ) );
	$all[ $k ]   = array_slice( $all[ $k ], -200 );
	update_option( 'flxi_wa_sync_skip', $all, false );
}

/**
 * Bir sunucuyu eşitler.
 *
 * @param array $seed O sunucunun bir bağlantısı.
 * @return array|WP_Error added (yeni bağlantı adları), linked (hesap bağlanan bağlantı id'leri), missing (sunucuda olmayan)
 */
function flxi_wa_sync_server( $seed ) {
	$r = flxi_evolution_request( $seed['config'], '/instance/fetchInstances', null, 'GET' );
	if ( ! $r['ok'] ) {
		return new WP_Error( 'flxi_wa_sync', flxi_wa_error( $r ) );
	}
	$key    = flxi_wa_server_key( $seed );
	$remote = array();
	foreach ( (array) ( is_array( $r['json'] ) ? $r['json'] : array() ) as $row ) {
		$row  = isset( $row['instance'] ) && is_array( $row['instance'] ) ? $row['instance'] : $row; // v1 biçimi
		$name = is_array( $row ) ? (string) ( $row['name'] ?? ( $row['instanceName'] ?? '' ) ) : '';
		if ( '' === $name ) {
			continue;
		}
		$jid             = (string) ( $row['ownerJid'] ?? ( $row['owner'] ?? '' ) );
		$state           = sanitize_key( (string) ( $row['connectionStatus'] ?? ( $row['status'] ?? '' ) ) );
		$remote[ $name ] = array(
			'state' => 'connected' === $state ? 'open' : $state,
			'me'    => $jid ? '+' . preg_replace( '/\D/', '', strtok( $jid, '@:' ) ) : '',
			'name'  => sanitize_text_field( (string) ( $row['profileName'] ?? '' ) ),
		);
	}

	$mine  = array(); // instance => bağlantı
	$empty = array(); // hesabı olmayan bağlantılar
	foreach ( flxi_list_connections( 'whatsapp' ) as $c ) {
		if ( $c['type'] !== $seed['type'] || flxi_wa_server_key( $c ) !== $key ) {
			continue;
		}
		$inst = (string) ( $c['config']['instance'] ?? '' );
		if ( '' === $inst ) {
			$empty[] = $c;
		} else {
			$mine[ $inst ] = $c;
		}
	}
	$skip = array_flip( flxi_wa_sync_skip( $key ) );
	$out  = array( 'added' => array(), 'linked' => array(), 'missing' => array() );

	foreach ( $remote as $name => $info ) {
		if ( isset( $mine[ $name ] ) ) {
			if ( $info['state'] ) {
				flxi_wa_store_state( $mine[ $name ]['id'], array_merge( $info, array( 'error' => '' ) ) );
			}
			continue;
		}
		if ( isset( $skip[ $name ] ) ) {
			continue;
		}
		if ( $empty ) {
			$c   = array_shift( $empty );
			$set = flxi_wa_set_instance( $c['id'], $name );
			if ( ! is_wp_error( $set ) ) {
				$out['linked'][] = (int) $c['id'];
				flxi_wa_store_state( $c['id'], array_merge( $info, array( 'error' => '' ) ) );
			}
			continue;
		}
		$cfg             = (array) $seed['config'];
		$cfg['instance'] = $name;
		$cfg['sync_all'] = 1;
		$label           = $info['name'] ? $info['name'] : $name;
		if ( $info['me'] ) {
			$label .= ' · ' . $info['me'];
		}
		$id = flxi_save_connection( 0, $seed['type'], $label, $cfg, true, false );
		if ( ! is_wp_error( $id ) ) {
			$out['added'][] = $label;
			flxi_wa_store_state( $id, array_merge( $info, array( 'error' => '' ) ) );
		}
	}
	foreach ( $mine as $name => $c ) {
		if ( ! isset( $remote[ $name ] ) ) {
			$out['missing'][] = $name;
			flxi_wa_store_state( $c['id'], array( 'state' => 'missing', 'me' => '', 'name' => '', 'error' => '' ) );
		}
	}
	set_transient( 'flxi_wa_synced_' . md5( $key ), time(), 10 * MINUTE_IN_SECONDS );
	if ( $out['added'] || $out['linked'] ) {
		do_action( 'flxi_wa_synced', $seed, $out );
	}
	return $out;
}

/**
 * Tüm eşitlenen sunucular. $throttle: son 10 dk'da eşitlenen sunucu atlanır.
 *
 * @return array sunucu anahtarı => sonuç
 */
function flxi_wa_sync_all( $throttle = true ) {
	$res = array();
	foreach ( flxi_wa_sync_servers() as $k => $seed ) {
		if ( $throttle && get_transient( 'flxi_wa_synced_' . md5( $k ) ) ) {
			continue;
		}
		$res[ $k ] = flxi_wa_sync_server( $seed );
	}
	return $res;
}

add_action(
	'flxi_wa_sync',
	function () {
		flxi_wa_sync_all();
	}
);
add_action(
	'admin_init',
	function () {
		if ( ! wp_next_scheduled( 'flxi_wa_sync' ) ) {
			wp_schedule_event( time() + 300, 'hourly', 'flxi_wa_sync' );
		}
	}
);
