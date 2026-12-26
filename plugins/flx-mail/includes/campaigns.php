<?php
/**
 * Tekil ve toplu gönderim (e-posta, WhatsApp, SMS): alıcı listesi, kuyruk, abonelikten çıkma.
 *
 * @flx-lazy flxi_run_queue
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/api.php';
require_once __DIR__ . '/blocklist.php';
require_once __DIR__ . '/campaign-origin.php';
require_once __DIR__ . '/limits.php';
require_once __DIR__ . '/netgsm-jobs.php';
require_once __DIR__ . '/optout.php';
require_once __DIR__ . '/wa-guard.php';

/** Alıcı kaynakları (gönderim ekranındaki seçimler). */
function flxi_recipient_sources__lazy() {
	$out = array();
	foreach ( wp_roles()->get_names() as $role => $name ) {
		$count = count_users()['avail_roles'][ $role ] ?? 0;
		if ( $count ) {
			/* translators: 1: rol adı, 2: kişi sayısı */
			$out[ 'role:' . $role ] = sprintf( __( 'Members: %1$s (%2$s)', 'flx-mail' ), translate_user_role( $name ), number_format_i18n( $count ) );
		}
	}
	if ( function_exists( 'flx_people_query' ) ) {
		// 1.15.0: shared FluxWP people table (one record per person across CRM, Certificates, Donate, Commerce…).
		/* translators: %s: number of people */
		$out['flx_people'] = sprintf( __( 'All people, who allowed this channel (%s)', 'flx-mail' ), number_format_i18n( flx_people_query( array( 'count' => true ) ) ) );
		if ( function_exists( 'flxs_table' ) ) {
			/* translators: %s: number of people */
			$out['flxs_people'] = sprintf( __( 'Flux Certificates contacts (%s)', 'flx-mail' ), number_format_i18n( flx_people_query( array( 'count' => true, 'source' => 'certificates' ) ) ) );
		}
	} elseif ( function_exists( 'flxs_table' ) ) {
		global $wpdb;
		$t = flxs_table( 'people' );
		if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $t ) ) === $t ) { // phpcs:ignore
			$n = (int) $wpdb->get_var( "SELECT COUNT(*) FROM $t" ); // phpcs:ignore
			/* translators: %s: kişi sayısı */
			$out['flxs_people'] = sprintf( __( 'Flux Certificates contacts (%s)', 'flx-mail' ), number_format_i18n( $n ) );
		}
	}
	return apply_filters( 'flxi_recipient_sources', $out );
}

/**
 * Alıcı listesini çıkarır.
 *
 * @param array  $sources Kaynak anahtarları.
 * @param string $manual  Elle yazılan liste: her satırda "e-posta", "telefon", "Ad Soyad <e-posta>" ya da "Ad Soyad, e-posta, telefon".
 * @param string $channel email|whatsapp|sms
 * @param array|null $report Verilirse kaynak başına döküm yazılır: [ kaynak => [ found, added, no_address, duplicate, no_consent ] ]
 *                           ve 'unsubscribed' (e-postada abonelikten çıkanlar). Gönder ekranı "neden alıcı yok" sorusunu bununla yanıtlar.
 * @return array [ ['to' => …, 'name' => …], … ] (tekrarsız, abonelikten çıkanlar hariç)
 */
function flxi_collect_recipients__lazy( array $sources, $manual, $channel, &$report = null ) {
	$list = array();
	$stat = array( 'found' => 0, 'added' => 0, 'no_address' => 0, 'duplicate' => 0, 'no_consent' => 0 );
	$cur  = $stat;
	$add  = function ( $name, $email, $phone, $vars = array() ) use ( &$list, &$cur, $channel ) {
		++$cur['found'];
		$to = 'email' === $channel ? strtolower( trim( (string) $email ) ) : flxi_normalize_phone( $phone );
		if ( ! $to || ( 'email' === $channel && ! is_email( $to ) ) ) {
			++$cur['no_address'];
			return;
		}
		if ( isset( $list[ $to ] ) ) {
			++$cur['duplicate'];
			return;
		}
		++$cur['added'];
		$list[ $to ] = array( 'to' => $to, 'name' => trim( (string) $name ) );
		$vars        = flxi_clean_recipient_vars( $vars );
		if ( $vars ) {
			$list[ $to ]['vars'] = $vars;
		}
	};
	$by_source = array();
	foreach ( preg_split( '/\r\n|\r|\n/', (string) $manual ) as $line ) {
		$line = trim( $line );
		if ( '' === $line ) {
			continue;
		}
		$name  = '';
		$email = '';
		$phone = '';
		if ( preg_match( '/^(.*)<([^>]+)>\s*$/', $line, $m ) ) {
			$name  = trim( $m[1], " \t\"'," );
			$email = trim( $m[2] );
		} else {
			foreach ( preg_split( '/[,;\t]/', $line ) as $part ) {
				$part = trim( $part );
				if ( is_email( $part ) ) {
					$email = $part;
				} elseif ( preg_match( '/^[+\d][\d\s().-]{8,}$/', $part ) ) {
					$phone = $part;
				} elseif ( '' !== $part && '' === $name ) {
					$name = $part;
				}
			}
		}
		$add( $name, $email, $phone );
	}
	$by_source['manual'] = $cur;
	foreach ( $sources as $src ) {
		$cur = $stat;
		if ( 0 === strpos( $src, 'role:' ) ) {
			$users = get_users( array( 'role' => substr( $src, 5 ), 'number' => 20000, 'fields' => array( 'ID', 'user_email', 'display_name' ) ) );
			foreach ( array_chunk( $users, 500 ) as $chunk ) {
				update_meta_cache( 'user', wp_list_pluck( $chunk, 'ID' ) );
				foreach ( $chunk as $u ) {
					$phone = flxi_user_phone( $u->ID );
					$first = trim( get_user_meta( $u->ID, 'first_name', true ) . ' ' . get_user_meta( $u->ID, 'last_name', true ) );
					$add( $first ? $first : $u->display_name, $u->user_email, $phone );
				}
			}
		} elseif ( 'flx_people' === $src && function_exists( 'flx_people_query' ) ) {
			// Everyone in the shared table who allowed this channel; the others are counted as "no consent".
			$consent = 'email' === $channel ? 'email' : ( 'sms' === $channel ? 'sms' : 'whatsapp' );
			$all     = flx_people_query( array( 'count' => true ) );
			for ( $pg = 1; $pg <= 100; $pg++ ) {
				$rows = flx_people_query( array( 'consent' => $consent, 'per_page' => 500, 'page' => $pg, 'orderby' => 'id', 'order' => 'asc' ) );
				foreach ( $rows as $r ) {
					$add( $r['name'], $r['email'], $r['phone'] );
				}
				if ( count( $rows ) < 500 ) {
					break;
				}
			}
			$cur['no_consent'] = max( 0, $all - $cur['found'] );
			$cur['found']     += $cur['no_consent'];
		} elseif ( 'flxs_people' === $src && function_exists( 'flxs_table' ) ) {
			global $wpdb;
			$mine = function_exists( 'flxs_people_mine_sql' ) ? ' WHERE ' . flxs_people_mine_sql( 'p' ) : '';
			$rows = $wpdb->get_results( 'SELECT p.name, p.email, p.phone FROM ' . flxs_table( 'people' ) . ' p' . $mine . ' LIMIT 50000', ARRAY_A ); // phpcs:ignore
			foreach ( (array) $rows as $r ) {
				$add( $r['name'], $r['email'], $r['phone'] );
			}
		} else {
			foreach ( (array) apply_filters( 'flxi_recipients_from_source', array(), $src, $channel ) as $r ) {
				$add( $r['name'] ?? '', $r['email'] ?? '', $r['phone'] ?? '', (array) ( $r['vars'] ?? array() ) );
			}
			/**
			 * Kaynak, bu kanal için eleyip hiç döndürmediği kişileri bildirir (ör. Flux CRM: izin vermeyenler).
			 * Dönüş: [ 'total' => kaynaktaki kişi sayısı, 'no_consent' => kanala izin vermediği için alınmayanlar ].
			 */
			$info = (array) apply_filters( 'flxi_recipient_source_info', array(), $src, $channel );
			if ( $info ) {
				$cur['no_consent'] = max( 0, (int) ( $info['no_consent'] ?? 0 ) );
				$cur['found']      = max( $cur['found'] + $cur['no_consent'], (int) ( $info['total'] ?? 0 ) );
			}
		}
		$by_source[ $src ] = $cur;
	}
	$before = count( $list );
	if ( 'email' === $channel ) {
		$unsub = flxi_unsubscribed();
		$list  = array_diff_key( $list, array_flip( $unsub ) );
	}
	if ( null !== $report ) {
		$report = array( 'sources' => $by_source, 'unsubscribed' => $before - count( $list ) );
	}
	return array_values( $list );
}

/**
 * Gönderim oluşturur ve kuyruğa ekler.
 *
 * @param array $data name, channel, subject, heading, body, button_text, button_url, sender, text, connection_id, unsubscribe,
 *                    send_at, media (URL, WhatsApp), file_name, kind ('marketing' varsayılan | 'info'), ref (ör. flxcrm_event:12)
 * @param array $recipients flxi_collect_recipients() sonucu
 * @return int|WP_Error
 */
function flxi_create_campaign__lazy( array $data, array $recipients ) {
	global $wpdb;
	if ( ! $recipients ) {
		return new WP_Error( 'flxi_empty', __( 'There are no recipients to send to.', 'flx-mail' ) );
	}
	$channel = in_array( $data['channel'] ?? 'email', array( 'email', 'whatsapp', 'sms' ), true ) ? $data['channel'] : 'email';
	if ( 'email' === $channel && '' === trim( (string) ( $data['subject'] ?? '' ) ) ) {
		return new WP_Error( 'flxi_subject', __( 'Subject is required.', 'flx-mail' ) );
	}
	if ( 'email' !== $channel ) {
		if ( '' === trim( (string) ( $data['text'] ?? '' ) ) ) {
			return new WP_Error( 'flxi_text', __( 'Message text is required.', 'flx-mail' ) );
		}
		if ( ! flxi_resolve_connection( $channel, (int) ( $data['connection_id'] ?? 0 ) ) ) {
			return new WP_Error( 'flxi_conn', __( 'There is no active connection for this channel. Add one in Communication › Connections.', 'flx-mail' ) );
		}
	}
	$send_at = 0;
	if ( ! empty( $data['send_at'] ) ) {
		$date = DateTimeImmutable::createFromFormat( '!Y-m-d\TH:i', (string) $data['send_at'], wp_timezone() );
		if ( ! $date || $date->format( 'Y-m-d\TH:i' ) !== $data['send_at'] || $date->getTimestamp() <= time() + 60 ) { return new WP_Error( 'flxi_schedule', __( 'Choose a scheduled time at least one minute in the future.', 'flx-mail' ) ); }
		$send_at = $date->getTimestamp();
	}
	$name = sanitize_text_field( $data['name'] ?? '' );
	if ( '' === $name ) {
		$name = 'email' === $channel ? sanitize_text_field( $data['subject'] ) : mb_substr( sanitize_text_field( $data['text'] ), 0, 60 );
	}
	$wpdb->insert(
		flxi_table( 'campaigns' ),
		array(
			'name'       => mb_substr( $name, 0, 190 ),
			'channel'    => $channel,
			'data'       => flxi_json(
				array(
					'send_at'       => $send_at,
					'subject'       => sanitize_text_field( $data['subject'] ?? '' ),
					'heading'       => sanitize_text_field( $data['heading'] ?? '' ),
					'body'          => wp_kses_post( $data['body'] ?? '' ),
					'button_text'   => sanitize_text_field( $data['button_text'] ?? '' ),
					'button_url'    => esc_url_raw( $data['button_url'] ?? '' ),
					'sender'        => 'noreply' === ( $data['sender'] ?? '' ) ? 'noreply' : 'info',
					'text'          => sanitize_textarea_field( $data['text'] ?? '' ),
					'connection_id' => (int) ( $data['connection_id'] ?? 0 ),
					'unsubscribe'   => ! empty( $data['unsubscribe'] ),
					// 1.17.0: medya (WhatsApp), tür (marketing: IPTAL'e uyar / info: bilgilendirme), kaynak etiketi.
					'media'         => esc_url_raw( (string) ( $data['media'] ?? '' ) ),
					'file_name'     => sanitize_file_name( (string) ( $data['file_name'] ?? '' ) ),
					'kind'          => flxi_message_kind( $data['kind'] ?? 'marketing' ),
					'ref'           => mb_substr( sanitize_text_field( (string) ( $data['ref'] ?? '' ) ), 0, 120 ),
				)
			),
			'status'     => 'queued',
			'total'      => count( $recipients ),
			'created_by' => get_current_user_id(),
			'created_at' => flxi_now(),
		)
	);
	$cid = (int) $wpdb->insert_id;

	// Mesajlar arası bekleme (WhatsApp numarası engellenmesin).
	$delay = 0;
	if ( 'email' !== $channel ) {
		$conn  = flxi_resolve_connection( $channel, (int) ( $data['connection_id'] ?? 0 ) );
		$delay = max( 0, (float) ( $conn['config']['delay'] ?? 0 ) );
	}
	$t = $send_at ?: time();
	if ( 'sms' === $channel && isset( $conn ) && 'netgsm' === $conn['type'] ) { $t = time(); $delay = 0; }
	$rows  = array();
	$table = flxi_table( 'queue' );
	foreach ( $recipients as $i => $r ) {
		$at     = gmdate( 'Y-m-d H:i:s', $t + (int) ceil( $i * $delay ) );
		$rv     = flxi_clean_recipient_vars( (array) ( $r['vars'] ?? array() ) );
		$rows[] = $wpdb->prepare( '(%d,%s,%s,%s,%s,%s,%s)', $cid, $channel, $r['to'], mb_substr( (string) $r['name'], 0, 190 ), 'queued', $at, $rv ? flxi_json( array( 'fill' => $rv ) ) : '' );
		if ( count( $rows ) >= 200 ) {
			$wpdb->query( "INSERT INTO $table (campaign_id,channel,recipient,name,status,scheduled_at,vars) VALUES " . implode( ',', $rows ) ); // phpcs:ignore
			$rows = array();
		}
	}
	if ( $rows ) {
		$wpdb->query( "INSERT INTO $table (campaign_id,channel,recipient,name,status,scheduled_at,vars) VALUES " . implode( ',', $rows ) ); // phpcs:ignore
	}
	flx_background_log( 'campaign.created', array( 'plugin' => 'flx-mail', 'campaign' => $cid, 'count' => count( $recipients ) ) );
	flxi_kick_queue();
	return $cid;
}

function flxi_get_campaign__lazy( $id ) {
	global $wpdb;
	$row = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxi_table( 'campaigns' ) . ' WHERE id = %d', (int) $id ), ARRAY_A ); // phpcs:ignore
	if ( $row ) {
		$row['data'] = (array) json_decode( (string) $row['data'], true );
	}
	return $row;
}

function flxi_cancel_campaign__lazy( $id ) {
	global $wpdb;
	$wpdb->query( $wpdb->prepare( 'UPDATE ' . flxi_table( 'queue' ) . " SET status = 'cancelled' WHERE campaign_id = %d AND status IN ('queued','paused')", (int) $id ) ); // phpcs:ignore
	$c = flxi_get_campaign( $id );
	if ( $c ) { $c['data']['stopped'] = true; $wpdb->update( flxi_table( 'campaigns' ), array( 'data' => flxi_json( $c['data'] ) ), array( 'id' => (int) $id ) ); }
	flxi_refresh_campaign( $id );
	flx_background_log( 'campaign.queue.cancelled', array( 'plugin' => 'flx-mail', 'campaign' => (int) $id ) );
}

/** Kuyruk işleyicisini planlar (WP-Cron; kuyruk sayfası açıksa tarayıcı da tetikler). */
function flxi_kick_queue__lazy() {
	flx_background_schedule( 'flxi_run_queue', array(), flx_background_worker_active() ? 1 : 5 );
}

add_action(
	'flxi_run_queue',
	function () {
		flxi_run_queue( 25 );
	}
);

/**
 * Kuyruğu işler.
 *
 * @return array processed, sent, failed, left
 */
function flxi_run_queue__lazy( $budget = 20 ) {
	global $wpdb;
	return flx_background_run( 'mail-campaigns', function () use ( $budget, $wpdb ) {
		$t      = flxi_table( 'queue' );
		$cutoff = gmdate( 'Y-m-d H:i:s', time() - 600 );
		$interrupted = $wpdb->get_col( $wpdb->prepare( "SELECT DISTINCT campaign_id FROM $t WHERE status = 'processing' AND scheduled_at <= %s", $cutoff ) );
		flxi_netgsm_recover_processing( $cutoff );
		$wpdb->query( $wpdb->prepare( "UPDATE $t SET status = CASE WHEN attempts >= 3 THEN 'failed' ELSE 'queued' END, scheduled_at = %s WHERE status = 'processing' AND scheduled_at <= %s", flxi_now(), $cutoff ) );
		foreach ( $interrupted as $cid ) { flxi_refresh_campaign( (int) $cid ); }
		$start  = microtime( true );
		$limit  = max( 1, (int) flxi_setting( 'bulk_per_run' ) );
		$stats  = array( 'processed' => 0, 'sent' => 0, 'failed' => 0 );
		$camps  = array();
		$emails = 0;
		while ( true ) {
			$left    = $budget - ( microtime( true ) - $start );
			$timeout = (int) floor( $left - 5 );
			if ( $timeout < 5 ) {
				break;
			}
			$row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE status = 'queued' AND scheduled_at <= %s ORDER BY scheduled_at ASC, id ASC LIMIT 1", flxi_now() ), ARRAY_A ); // phpcs:ignore
			if ( ! $row ) {
				break;
			}
			if ( 'email' === $row['channel'] && $emails >= $limit ) {
				break;
			}
			$cid = (int) $row['campaign_id'];
			if ( ! isset( $camps[ $cid ] ) ) {
				$camps[ $cid ] = flxi_get_campaign( $cid );
				if ( $camps[ $cid ] && 'queued' === $camps[ $cid ]['status'] ) {
					$wpdb->update( flxi_table( 'campaigns' ), array( 'status' => 'running' ), array( 'id' => $cid ) );
				}
			}
			// Duraklatılmış kampanya: yeniden denemeye düşen ya da kurtarılan satır da beklemeye alınır.
			$fresh = flxi_get_campaign( $cid );
			if ( $fresh && ! empty( $fresh['data']['paused'] ) ) {
				$wpdb->query( $wpdb->prepare( "UPDATE $t SET status = 'paused' WHERE id = %d AND status = 'queued'", $row['id'] ) );
				continue;
			}
			// Posta kutusu günlük sınırı: toplu e-posta yedek payı tekil e-postalara bırakır, hak açılınca devam eder.
			if ( 'email' === $row['channel'] ) {
				$snd = ( $camps[ $cid ]['data']['sender'] ?? 'info' ) === 'noreply' ? 'noreply' : 'info';
				if ( ! flxi_quota_bulk_allowed( $snd ) ) {
					$when = gmdate( 'Y-m-d H:i:s', flxi_quota_next_free( flxi_quota_mailbox( $snd ) ) + 60 );
					$wpdb->query( $wpdb->prepare( "UPDATE $t SET scheduled_at = %s WHERE status = 'queued' AND channel = 'email' AND scheduled_at < %s", $when, $when ) ); // phpcs:ignore
					update_option( 'flxi_quota_paused', strtotime( $when . ' UTC' ), false );
					$stats['paused_until'] = strtotime( $when . ' UTC' );
					break;
				}
			}
			if ( $camps[ $cid ] && empty( $camps[ $cid ]['data']['stopped'] ) && 'sms' === $row['channel'] ) {
				$conn = flxi_resolve_connection( 'sms', (int) $camps[ $cid ]['data']['connection_id'] );
				$type = $conn ? ( flxi_connection_types()[ $conn['type'] ] ?? array() ) : array();
				if ( is_callable( $type['queue_batch'] ?? null ) ) {
					$GLOBALS['flxi_queue_timeout'] = min( 30, $timeout );
					$res = call_user_func( $type['queue_batch'], $row, $camps[ $cid ] );
					unset( $GLOBALS['flxi_queue_timeout'] );
					if ( is_array( $res ) ) { foreach ( array( 'processed', 'sent', 'failed', 'submitted' ) as $key ) { $stats[ $key ] = ( $stats[ $key ] ?? 0 ) + (int) ( $res[ $key ] ?? 0 ); } if ( empty( $res['processed'] ) ) { break; } continue; }
				}
			}
			// WhatsApp ban koruması: bağlantının kapısı kapalıysa bu kampanyanın sıradakileri kapı açılana ertelenir.
			$guard_conn = null;
			if ( 'whatsapp' === $row['channel'] && $camps[ $cid ] && empty( $camps[ $cid ]['data']['stopped'] ) && ! flxi_is_wa_group( $row['recipient'] ) ) {
				$guard_conn = flxi_resolve_connection( 'whatsapp', (int) ( $camps[ $cid ]['data']['connection_id'] ?? 0 ) );
				$gate       = flxi_wa_guard_check( $guard_conn );
				if ( $gate['wait'] > 0 ) {
					$when = gmdate( 'Y-m-d H:i:s', $gate['until'] );
					$wpdb->query( $wpdb->prepare( "UPDATE $t SET scheduled_at = %s WHERE campaign_id = %d AND status = 'queued' AND scheduled_at < %s", $when, $cid, $when ) ); // phpcs:ignore
					flxi_campaign_note_wait( $cid, $gate );
					continue;
				}
			}
			$claimed = $wpdb->query( $wpdb->prepare( "UPDATE $t SET status = 'processing', attempts = attempts + 1, scheduled_at = %s WHERE id = %d AND status = 'queued'", flxi_now(), $row['id'] ) );
			if ( 1 !== (int) $claimed ) {
				continue;
			}
			flx_background_log( 'message.claimed', array( 'plugin' => 'flx-mail', 'campaign' => $cid, 'item' => (int) $row['id'], 'attempt' => (int) $row['attempts'] + 1 ) );
			$GLOBALS['flxi_queue_timeout'] = min( 30, $timeout );
			try {
				$res = flxi_send_queue_item( $row, flxi_get_campaign( $cid ) );
			} catch ( Throwable $error ) {
				flx_background_log( 'message.exception', array( 'plugin' => 'flx-mail', 'campaign' => $cid, 'item' => (int) $row['id'], 'error_class' => get_class( $error ), 'error_file' => basename( $error->getFile() ), 'error_line' => $error->getLine() ) );
				$res = array( 'ok' => false, 'error' => $error->getMessage(), 'retry' => true );
			}
			unset( $GLOBALS['flxi_queue_timeout'] );
			if ( $guard_conn ) {
				flxi_wa_guard_after( $guard_conn, $res );
			}
			$stats['processed']++;
			if ( 'email' === $row['channel'] ) {
				$emails++;
			}
			if ( $res['ok'] ) {
				$stats['sent']++;
				$wpdb->update( $t, array( 'status' => 'sent', 'sent_at' => flxi_now(), 'error' => '', 'ext_id' => mb_substr( (string) ( $res['external_id'] ?? '' ), 0, 120 ) ), array( 'id' => $row['id'] ) );
				// Flux Chat 1.48.0+: sohbette balonun üstünde kampanya başlığı.
				if ( 'whatsapp' === $row['channel'] && '' !== (string) ( $res['external_id'] ?? '' ) && function_exists( 'flxc_set_message_origin' ) ) {
					$origin = flxi_campaign_origin( $cid );
					if ( $origin ) {
						flxc_set_message_origin( (string) $res['external_id'], $origin );
					}
				}
			} elseif ( ! empty( $res['skip'] ) ) {
				$wpdb->update( $t, array( 'status' => 'skipped', 'error' => mb_substr( (string) $res['error'], 0, 500 ) ), array( 'id' => $row['id'] ) );
			} elseif ( ! empty( $res['retry'] ) && (int) $row['attempts'] < 2 ) {
				$wpdb->update( $t, array( 'status' => 'queued', 'error' => mb_substr( (string) $res['error'], 0, 500 ), 'scheduled_at' => gmdate( 'Y-m-d H:i:s', time() + 120 ) ), array( 'id' => $row['id'] ) );
			} else {
				$stats['failed']++;
				$wpdb->update( $t, array( 'status' => 'failed', 'error' => mb_substr( (string) $res['error'], 0, 500 ) ), array( 'id' => $row['id'] ) );
			}
			flx_background_log( 'message.result', array( 'plugin' => 'flx-mail', 'campaign' => $cid, 'item' => (int) $row['id'], 'state' => $wpdb->get_var( $wpdb->prepare( "SELECT status FROM $t WHERE id=%d", $row['id'] ) ), 'attempt' => (int) $row['attempts'] + 1 ) );
		}
		foreach ( array_keys( $camps ) as $cid ) {
			flxi_refresh_campaign( $cid );
		}

		$stats['left'] = (int) $wpdb->get_var( "SELECT COUNT(*) FROM $t WHERE status = 'queued'" ); // phpcs:ignore
		if ( $stats['left'] ) {
			$next = $wpdb->get_var( "SELECT MIN(scheduled_at) FROM $t WHERE status = 'queued'" ); // phpcs:ignore
			$when = max( time() + ( flx_background_worker_active() ? 1 : 30 ), $next ? strtotime( $next . ' UTC' ) : time() + 60 );
			flx_background_schedule( 'flxi_run_queue', array(), $when - time() );
		}
		$processing = $wpdb->get_var( "SELECT MIN(scheduled_at) FROM $t WHERE status = 'processing'" );
		if ( $processing ) { flx_background_schedule( 'flxi_run_queue', array(), max( 30, strtotime( $processing . ' UTC' ) + 600 - time() ) ); }
		return $stats;
	}, array(
		'ttl' => $budget + 90,
		'hook' => 'flxi_run_queue',
		'on_defer' => static function () use ( $wpdb ) {
			flxi_kick_queue();
			return array( 'processed' => 0, 'sent' => 0, 'failed' => 0, 'left' => (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . flxi_table( 'queue' ) . " WHERE status = 'queued'" ), 'deferred' => true );
		},
	) );
}

function flxi_refresh_campaign( $cid ) {
	global $wpdb;
	$t   = flxi_table( 'queue' );
	$cnt = $wpdb->get_results( $wpdb->prepare( "SELECT status, COUNT(*) n FROM $t WHERE campaign_id = %d GROUP BY status", $cid ), ARRAY_A ); // phpcs:ignore
	$by  = array();
	foreach ( (array) $cnt as $r ) {
		$by[ $r['status'] ] = (int) $r['n'];
	}
	$open = ( $by['queued'] ?? 0 ) + ( $by['processing'] ?? 0 );
	$c = flxi_get_campaign( $cid );
	$state = ! empty( $by['paused'] ) && ! empty( $c['data']['paused'] ) && ! ( $by['processing'] ?? 0 ) ? 'paused' : ( $open || ! empty( $by['paused'] ) ? 'running' : ( ! empty( $by['submitted'] ) ? 'reporting' : ( ! empty( $by['unknown'] ) ? 'review' : ( ! empty( $c['data']['stopped'] ) ? 'cancelled' : 'done' ) ) ) );
	$data = array( 'sent' => ( $by['sent'] ?? 0 ) + ( $by['delivered'] ?? 0 ), 'failed' => $by['failed'] ?? 0, 'skipped' => $by['skipped'] ?? 0, 'status' => $state, 'finished_at' => in_array( $state, array( 'done', 'cancelled' ), true ) ? flxi_now() : null );

	$wpdb->update( flxi_table( 'campaigns' ), $data, array( 'id' => (int) $cid ) );
}

/** Tek kuyruk satırını gönderir. */
function flxi_send_queue_item( $row, $camp ) {
	if ( ! $camp || 'cancelled' === $camp['status'] || ! empty( $camp['data']['stopped'] ) ) {
		return array( 'ok' => false, 'error' => __( 'Sending was canceled.', 'flx-mail' ), 'retry' => false );
	}
	$d    = $camp['data'];
	$name = (string) $row['name'];
	$vars = array(
		'ad'       => $name ? preg_split( '/\s+/u', trim( $name ) )[0] : '',
		'ad_soyad' => $name,
		'eposta'   => 'email' === $row['channel'] ? $row['recipient'] : '',
		'telefon'  => 'email' !== $row['channel'] ? $row['recipient'] : '',
	);
	// Kişiye özel değişkenler ({fidan}, {adet}, {tutar}…): yerleşikleri ezmez.
	$vars = array_merge( flxi_row_vars( $row ), $vars );
	if ( flxi_contact_blocked( 'email' === $row['channel'] ? '' : $row['recipient'], 'email' === $row['channel'] ? $row['recipient'] : '', $row['channel'] ) ) {
		return array( 'ok' => false, 'error' => __( 'On the blocklist: not sent', 'flx-mail' ), 'retry' => false, 'skip' => true );
	}
	$kind = flxi_message_kind( $d['kind'] ?? 'marketing' );
	/**
	 * 3.1.0: a package that keeps the permission of its own people leaves one of them out of a promotional message,
	 * also when the permission was withdrawn after the message was queued. Return the reason; '' lets it go.
	 */
	$stop = 'marketing' === $kind ? (string) apply_filters( 'flxi_marketing_block', '', $row['channel'], $row['recipient'] ) : '';
	if ( '' !== $stop ) {
		return array( 'ok' => false, 'error' => $stop, 'retry' => false, 'skip' => true );
	}
	if ( 'marketing' === $kind && 'email' !== $row['channel'] && flxi_optout_has( $row['channel'], $row['recipient'] ) ) {
		return array( 'ok' => false, 'error' => __( 'Opted out of promotional messages (replied STOP): not sent', 'flx-mail' ), 'retry' => false, 'skip' => true );
	}
	if ( 'email' === $row['channel'] ) {
		if ( 'marketing' === $kind && in_array( $row['recipient'], flxi_unsubscribed(), true ) ) {
			return array( 'ok' => false, 'error' => __( 'Unsubscribed.', 'flx-mail' ), 'retry' => false );
		}
		$unsub   = ! empty( $d['unsubscribe'] ) && flxi_setting( 'bulk_unsubscribe' ) ? flxi_unsubscribe_url( $row['recipient'] ) : '';
		$headers = $unsub ? flxi_unsubscribe_headers( $row['recipient'] ) : array();
		$error = '';
		$catch = function ( $e ) use ( &$error ) {
			$error = $e->get_error_message();
		};
		add_action( 'wp_mail_failed', $catch );
		$ok = flxi_send_email(
			array(
				'to'              => $row['recipient'],
				'template'        => 'flx-mail/campaign',
				'vars'            => $vars,
				'subject'         => $d['subject'],
				'heading'         => $d['heading'],
				'body'            => $d['body'],
				'button_text'     => $d['button_text'],
				'button_url'      => $d['button_url'],
				'sender'          => $d['sender'],
				'campaign_id'     => (int) $camp['id'],
				'unsubscribe_url' => $unsub,
				'headers'         => $headers,
			)
		);
		remove_action( 'wp_mail_failed', $catch );
		return array( 'ok' => (bool) $ok, 'error' => $error, 'retry' => ! $ok );
	}
	if ( 'whatsapp' === $row['channel'] && ! flxi_is_wa_group( $row['recipient'] ) ) {
		$conn = flxi_resolve_connection( 'whatsapp', (int) $d['connection_id'] );
		if ( flxi_wa_guard_applies( $conn ) && flxi_wa_guard_conf( $conn )['skip_no_wa'] && false === flxi_wa_exists( $conn, $row['recipient'] ) ) {
			return array( 'ok' => false, 'error' => __( 'This number does not have WhatsApp.', 'flx-mail' ), 'retry' => false, 'skip' => true );
		}
	}
	return flxi_send_message(
		$row['channel'],
		$row['recipient'],
		flxi_fill( flxi_spin( (string) $d['text'] ), $vars ),
		array(
			'connection_id' => (int) $d['connection_id'],
			'campaign_id'   => (int) $camp['id'],
			'source'        => (string) ( $d['ref'] ?? '' ) !== '' ? mb_substr( 'flx-mail:' . $d['ref'], 0, 80 ) : 'flx-mail',
			'template'      => 'flx-mail/campaign',
			'kind'          => $kind,
			'media'         => 'whatsapp' === $row['channel'] ? (string) ( $d['media'] ?? '' ) : '',
			'file_name'     => (string) ( $d['file_name'] ?? '' ),
		)
	);
}

/** Kampanyanın neden beklediğini not eder (Gönder ekranında görünür). */
function flxi_campaign_note_wait( $cid, array $gate ) {
	global $wpdb;
	$c = flxi_get_campaign( $cid );
	if ( ! $c || ( (int) ( $c['data']['wait_until'] ?? 0 ) === (int) $gate['until'] && ( $c['data']['wait_reason'] ?? '' ) === $gate['reason'] ) ) {
		return;
	}
	$c['data']['wait_until']  = (int) $gate['until'];
	$c['data']['wait_reason'] = (string) $gate['reason'];
	$wpdb->update( flxi_table( 'campaigns' ), array( 'data' => flxi_json( $c['data'] ) ), array( 'id' => (int) $cid ) );
}

/* ------------------------------------------------------------------ */
/* Abonelikten çıkma                                                   */
/* ------------------------------------------------------------------ */

function flxi_unsubscribe_token__lazy( $email ) {
	return substr( hash_hmac( 'sha256', strtolower( $email ), wp_salt( 'auth' ) . 'flxi-unsub' ), 0, 20 );
}

function flxi_unsubscribe_url__lazy( $email ) {
	$e = rtrim( strtr( base64_encode( strtolower( $email ) ), '+/', '-_' ), '=' );
	return add_query_arg( array( 'flxi_unsub' => $e, 'k' => flxi_unsubscribe_token( $email ) ), home_url( '/' ) );
}

/** Headers of a promotional e-mail: the mail client shows its own "unsubscribe" (RFC 8058, one click). */
function flxi_unsubscribe_headers__lazy( $email ) {
	return array( 'List-Unsubscribe: <' . flxi_unsubscribe_url( $email ) . '>', 'List-Unsubscribe-Post: List-Unsubscribe=One-Click' );
}

/**
 * Why a promotional message may not go to a person, '' when it may. For packages that send promotional messages
 * themselves; bulk messages from the Send screen ask by themselves.
 */
function flxi_marketing_stop__lazy( $channel, $to ) {
	$why = (string) apply_filters( 'flxi_marketing_block', '', $channel, $to );
	if ( '' !== $why ) {
		return $why;
	}
	if ( 'email' === $channel ) {
		return in_array( strtolower( trim( (string) $to ) ), flxi_unsubscribed(), true ) ? __( 'Unsubscribed.', 'flx-mail' ) : '';
	}
	return flxi_optout_has( $channel, $to ) ? __( 'Opted out of promotional messages (replied STOP): not sent', 'flx-mail' ) : '';
}

/**
 * Removes what Flux Mail keeps about an e-mail address when its account is deleted: log, queued and sent bulk messages,
 * opt-outs. Letters in the mailbox stay, they are correspondence.
 *
 * @param bool $keep_optout Keeps the address on the unsubscribed list, for people another package still knows.
 * @return int Number of rows removed.
 */
function flxi_forget_address__lazy( $email, $keep_optout = false ) {
	global $wpdb;
	$email = strtolower( trim( (string) $email ) );
	if ( ! is_email( $email ) ) {
		return 0;
	}
	flxi_subscriber_forget( $email );
	$q     = flxi_table( 'queue' );
	$open  = $wpdb->get_col( $wpdb->prepare( "SELECT DISTINCT campaign_id FROM $q WHERE channel = 'email' AND recipient = %s AND status NOT IN ('sent','failed','skipped')", $email ) ); // phpcs:ignore WordPress.DB
	$count = (int) $wpdb->query( $wpdb->prepare( "DELETE FROM $q WHERE channel = 'email' AND recipient = %s", $email ) ); // phpcs:ignore WordPress.DB
	// The log keeps the address as it was written: "a@b.c" or "Name <a@b.c>".
	$count += (int) $wpdb->query( $wpdb->prepare( 'DELETE FROM ' . flxi_table( 'log' ) . " WHERE channel = 'email' AND (recipient = %s OR recipient LIKE %s)", $email, '%<' . $wpdb->esc_like( $email ) . '>%' ) ); // phpcs:ignore WordPress.DB
	if ( ! $keep_optout ) {
		$count += (int) $wpdb->delete( flxi_table( 'optouts' ), array( 'channel' => 'email', 'recipient' => $email ) ); // phpcs:ignore WordPress.DB
		$count += flxi_unsubscribed_change( $email, false ) ? 1 : 0;
		unset( $GLOBALS['flxi_optout_cache'] );
	}
	foreach ( $open as $cid ) { // A campaign that only waited for this address is finished now.
		flxi_refresh_campaign( (int) $cid );
	}
	return $count;
}

/**
 * Alıcıya özel değişkenleri temizler: anahtar [a-z0-9_] (küçük harf, en çok 40), değer düz metin (en çok 1000).
 * Yerleşik değişkenler (ad, ad_soyad, eposta, telefon) kişi kaydından gelir, buradan ezilmez. En çok 50 anahtar.
 */
function flxi_clean_recipient_vars( $vars ) {
	$out = array();
	foreach ( (array) $vars as $k => $v ) {
		$k = strtolower( (string) $k );
		if ( ! preg_match( '/^[a-z0-9_]{1,40}$/', $k ) || in_array( $k, array( 'ad', 'ad_soyad', 'eposta', 'telefon' ), true ) || ! is_scalar( $v ) ) {
			continue;
		}
		$out[ $k ] = mb_substr( wp_strip_all_tags( (string) $v ), 0, 1000 );
		if ( count( $out ) >= 50 ) {
			break;
		}
	}
	return $out;
}

/** Kuyruk satırında saklanan alıcı değişkenleri. */
function flxi_row_vars( $row ) {
	$v = json_decode( (string) ( $row['vars'] ?? '' ), true );
	return is_array( $v ) && is_array( $v['fill'] ?? null ) ? flxi_clean_recipient_vars( $v['fill'] ) : array();
}

/**
 * Kullanıcının telefonu: WooCommerce fatura telefonu (billing_phone), yoksa hesap telefonu (Flux Roles, flx_phone),
 * o da yoksa ortak kişi kaydı (user_id eşleşmesi).
 */
function flxi_user_phone( $user_id ) {
	$user_id = (int) $user_id;
	foreach ( array( 'billing_phone', 'flx_phone' ) as $key ) {
		$p = trim( (string) get_user_meta( $user_id, $key, true ) );
		if ( '' !== $p ) {
			return $p;
		}
	}
	if ( function_exists( 'flx_person_find' ) && function_exists( 'flx_people_ready' ) && flx_people_ready() ) {
		$p = flx_person_get( (int) flx_person_find( array( 'user_id' => $user_id ) ) );
		if ( $p && '' !== (string) $p['phone'] ) {
			return (string) $p['phone'];
		}
	}
	return (string) apply_filters( 'flxi_user_phone', '', $user_id );
}
