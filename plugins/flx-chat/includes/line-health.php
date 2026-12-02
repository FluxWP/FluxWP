<?php
/**
 * 1.78.0: hat sağlığı. Evolution (ve aynı olayları gönderen OpenWA/GOWA köprüsü) webhook'undaki
 * CONNECTION_UPDATE, QRCODE_UPDATED, LOGOUT_INSTANCE ve REMOVE_INSTANCE olayları hattın durumunu yazar:
 * - kopma (close, sebep 401 değil): 45 sn sonra hâlâ kapalıysa hat bir kez yeniden başlatılır (10 dk'da en çok bir);
 * - çıkış (401 / logout.instance) ve silinme (remove.instance): kendiliğinden düzelmez, QR gerekir;
 * - QR yenilendi: hat telefonla eşleşmeyi bekliyor.
 * Düzelmeyen durum wp-admin'in başında uyarı olur ve Flux Mail'in hat durumuna da yazılır.
 *
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

/** Webhook olay listesi sürümü: değişince kayıtlı webhook'lar bir kez yeniden kurulur. */
const FLXC_WEBHOOK_EVENTS_REV = 2;

function flxc_line_health_all() {
	$all = get_option( 'flxc_line_health', array() );
	return is_array( $all ) ? $all : array();
}

/** @return array kind (open|dropped|qr|logged_out|removed|''), reason, at, healed (son yeniden başlatma) */
function flxc_line_health( $id ) {
	$all = flxc_line_health_all();
	return wp_parse_args( (array) ( $all[ $id ] ?? array() ), array( 'kind' => '', 'reason' => 0, 'at' => 0, 'healed' => 0, 'heal_ok' => null ) );
}

function flxc_line_health_set( $id, array $h ) {
	$all        = flxc_line_health_all();
	$all[ $id ] = array_merge( flxc_line_health( $id ), $h );
	update_option( 'flxc_line_health', $all, false );
	return $all[ $id ];
}

/** Flux Mail'deki hattın önbellekteki durumunu da günceller (Bağlantılar listesi aynı şeyi göstersin). */
function flxc_line_health_sync_flxi( $conn_id, $state ) {
	$c = flxc_get_connection( $conn_id );
	if ( ! $c || 'flxi' !== flxc_connection_origin( $c ) || ! function_exists( 'flxi_wa_store_state' ) || ! (int) $c['provider_id'] ) {
		return;
	}
	$s = array( 'state' => $state, 'error' => '' );
	if ( 'open' !== $state ) {
		$s['me']   = '';
		$s['name'] = '';
	}
	flxi_wa_store_state( (int) $c['provider_id'], $s );
}

add_action(
	'flxc_webhook_event',
	function ( $event, $data, $conn_id ) {
		$data = is_array( $data ) ? $data : array();
		switch ( (string) $event ) {
			case 'connection.update':
				$state  = (string) ( $data['state'] ?? '' );
				$reason = (int) ( $data['statusReason'] ?? 0 );
				if ( 'open' === $state ) {
					flxc_line_health_set( $conn_id, array( 'kind' => 'open', 'reason' => 0, 'at' => time() ) );
					flxc_line_health_sync_flxi( $conn_id, 'open' );
				} elseif ( 'close' === $state ) {
					$out = 401 === $reason;
					flxc_line_health_set( $conn_id, array( 'kind' => $out ? 'logged_out' : 'dropped', 'reason' => $reason, 'at' => time() ) );
					flxc_line_health_sync_flxi( $conn_id, 'close' );
					if ( ! $out ) {
						flxc_line_heal_schedule( $conn_id );
					}
				} elseif ( 'connecting' === $state ) {
					flxc_line_health_sync_flxi( $conn_id, 'connecting' );
				}
				break;
			case 'qrcode.updated':
				// QR yalnız oturum yokken üretilir: hat telefonla eşleşmeyi bekliyor.
				if ( 'qr' !== flxc_line_health( $conn_id )['kind'] ) {
					flxc_line_health_set( $conn_id, array( 'kind' => 'qr', 'reason' => 0, 'at' => time() ) );
				}
				flxc_set_connection_state( $conn_id, 'connecting' );
				flxc_line_health_sync_flxi( $conn_id, 'connecting' );
				break;
			case 'logout.instance':
				flxc_line_health_set( $conn_id, array( 'kind' => 'logged_out', 'reason' => 401, 'at' => time() ) );
				flxc_set_connection_state( $conn_id, 'close' );
				flxc_line_health_sync_flxi( $conn_id, 'close' );
				break;
			case 'remove.instance':
				flxc_line_health_set( $conn_id, array( 'kind' => 'removed', 'reason' => 0, 'at' => time() ) );
				flxc_set_connection_state( $conn_id, 'close' );
				flxc_line_health_sync_flxi( $conn_id, 'missing' );
				break;
			case 'messages.upsert':
			case 'send.message':
				// Mesaj akıyorsa hat açıktır (köprü bazen "open" olayını kaçırır).
				$h = flxc_line_health( $conn_id );
				if ( in_array( $h['kind'], array( 'dropped', 'qr' ), true ) ) {
					flxc_line_health_set( $conn_id, array( 'kind' => 'open', 'reason' => 0, 'at' => time() ) );
				}
				break;
		}
	},
	10,
	3
);

/* ---------------- Kopan hattı kendiliğinden toparlama ---------------- */

function flxc_line_heal_schedule( $conn_id ) {
	$h = flxc_line_health( $conn_id );
	if ( (int) $h['healed'] > time() - 10 * MINUTE_IN_SECONDS || wp_next_scheduled( 'flxc_line_heal', array( (string) $conn_id ) ) ) {
		return;
	}
	wp_schedule_single_event( time() + 45, 'flxc_line_heal', array( (string) $conn_id ) );
}

add_action(
	'flxc_line_heal',
	function ( $conn_id ) {
		$c = flxc_get_connection( (string) $conn_id );
		if ( ! $c || ! flxc_evo_compatible_type( flxc_connection_type( $c ) ) ) {
			return;
		}
		if ( 'dropped' !== flxc_line_health( $c['id'] )['kind'] ) {
			return; // bu arada açıldı ya da çıkış yapıldı
		}
		$st = flxc_evo_connection_state( $c['id'] );
		if ( 'open' === $st['state'] ) {
			flxc_set_connection_state( $c['id'], 'open' );
			flxc_line_health_set( $c['id'], array( 'kind' => 'open', 'at' => time() ) );
			flxc_line_health_sync_flxi( $c['id'], 'open' );
			return;
		}
		$r = flxc_evo( $c['id'], 'POST', '/instance/restart/{instance}', array(), 30 );
		if ( ! $r['ok'] && in_array( (int) $r['code'], array( 404, 405 ), true ) ) {
			$r = flxc_evo( $c['id'], 'PUT', '/instance/restart/{instance}', array(), 30 ); // eski Evolution
		}
		flxc_line_health_set( $c['id'], array( 'healed' => time(), 'heal_ok' => (bool) $r['ok'] ) );
		flxc_log_error( sprintf( 'line %s dropped (reason %d), restart %s', $c['id'], (int) flxc_line_health( $c['id'] )['reason'], $r['ok'] ? 'ok' : 'failed: ' . ( $r['error'] ? $r['error'] : 'HTTP ' . $r['code'] ) ) );
	}
);

/** Bağlantının sağlayıcı türü (Flux Mail'deki tür; kendi/flxs bağlantısı Evolution sayılır). */
function flxc_connection_type( $c ) {
	if ( 'flxi' === flxc_connection_origin( $c ) && function_exists( 'flxi_get_connection' ) ) {
		$m = flxi_get_connection( (int) $c['provider_id'] );
		return $m ? (string) $m['type'] : '';
	}
	return 'evolution';
}

/** Bağlantı türünün marka adı (kanal kartı rozeti). */
function flxc_connection_type_label( $c ) {
	$map = array( 'evolution' => 'Evolution API', 'flxwpapi' => 'Flux WPAPI', 'flx-wpapi' => 'Flux WPAPI', 'openwa' => 'OpenWA', 'gowa' => 'GOWA', 'wacloud' => 'WhatsApp Cloud API' );
	$t   = flxc_connection_type( $c );
	return $map[ $t ] ?? '';
}

/* ---------------- Uyarı ---------------- */

/**
 * Düzelmeyen hat sorunları: [ [ conn, kind, at, url ] ]. Kopmada yeniden başlatma denenene kadar (≈2 dk) uyarı yok.
 */
function flxc_line_problems() {
	$out = array();
	foreach ( flxc_connections() as $c ) {
		if ( flxc_is_virtual_conn( $c ) ) {
			continue;
		}
		$h = flxc_line_health( $c['id'] );
		if ( ! in_array( $h['kind'], array( 'dropped', 'qr', 'logged_out', 'removed' ), true ) || 'open' === flxc_connection_effective_state( $c['id'] ) ) {
			continue;
		}
		if ( time() - (int) $h['at'] < 2 * MINUTE_IN_SECONDS ) {
			continue;
		}
		$flxi = 'flxi' === flxc_connection_origin( $c ) && function_exists( 'flxi_admin_url' );
		$out[] = array(
			'conn' => $c,
			'kind' => $h['kind'],
			'at'   => (int) $h['at'],
			'url'  => $flxi ? flxi_admin_url( 'flxi-baglantilar', array( 'wa_connect' => (int) $c['provider_id'] ) ) : admin_url( 'admin.php?page=flx-chat-ayarlar' ),
		);
	}
	return $out;
}

function flxc_line_problem_text( $kind ) {
	switch ( $kind ) {
		case 'logged_out':
			return __( 'the number was logged out on the phone. Scan the QR again.', 'flx-chat' );
		case 'removed':
			return __( 'the account was deleted on the server. Create it again and scan the QR.', 'flx-chat' );
		case 'qr':
			return __( 'waiting for a QR scan; messages are not sent or received.', 'flx-chat' );
	}
	return __( 'the connection dropped and an automatic restart did not fix it. Check the server and reconnect.', 'flx-chat' );
}

add_action(
	'admin_notices',
	function () {
		if ( ! flxc_can_manage() ) {
			return;
		}
		$list = flxc_line_problems();
		if ( ! $list ) {
			return;
		}
		echo '<div class="notice notice-error flxc-line-notice"><p><strong>' . esc_html__( 'WhatsApp line problem', 'flx-chat' ) . '</strong></p><ul>';
		foreach ( $list as $p ) {
			/* translators: 1: line name, 2: problem, 3: time ago */
			printf( '<li>%s <a href="%s">%s</a></li>', esc_html( sprintf( __( '%1$s: %2$s (%3$s)', 'flx-chat' ), $p['conn']['label'], flxc_line_problem_text( $p['kind'] ), flx_time_ago( $p['at'] ) ) ), esc_url( $p['url'] ), esc_html__( 'Reconnect', 'flx-chat' ) );
		}
		echo '</ul></div>';
	}
);

/* ---------------- Yeni olaylar için webhook'u bir kez yeniden kur ---------------- */

add_action(
	'admin_init',
	function () {
		if ( (int) get_option( 'flxc_webhook_events_rev', 0 ) >= FLXC_WEBHOOK_EVENTS_REV || wp_doing_ajax() ) {
			return;
		}
		update_option( 'flxc_webhook_events_rev', FLXC_WEBHOOK_EVENTS_REV, false );
		foreach ( flxc_connections() as $c ) {
			// Yalnız webhook'u daha önce kurulmuş (olay almış) Evolution uyumlu hatlar.
			if ( flxc_is_virtual_conn( $c ) || ! (int) get_option( 'flxc_last_webhook_' . $c['id'] ) || ! flxc_evo_compatible_type( flxc_connection_type( $c ) ) ) {
				continue;
			}
			wp_schedule_single_event( time() + 5, 'flxc_rewebhook', array( (string) $c['id'] ) );
		}
	}
);

add_action(
	'flxc_rewebhook',
	function ( $conn_id ) {
		if ( flxc_get_connection( (string) $conn_id ) ) {
			flxc_evo_set_webhook( (string) $conn_id );
		}
	}
);
