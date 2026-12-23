<?php
/**
 * @flx-lazy
 */
defined( 'ABSPATH' ) || exit;

/**
 * Evolution webhook olaylarını işler. Mesajlar (gelen ve telefondan/başka sistemden giden), durum (tik),
 * silme/düzenleme, tepki, bağlantı durumu, "yazıyor…" ve kişi adı/fotoğrafı.
 */
function flxc_handle_event__lazy( $conn_id, array $payload ) {
	$event = strtolower( str_replace( '_', '.', (string) ( $payload['event'] ?? '' ) ) );
	$data  = $payload['data'] ?? array();
	if ( ! is_array( $data ) ) {
		return;
	}
	switch ( $event ) {
		case 'messages.upsert':
		case 'send.message':
			$list = isset( $data['messages'] ) && is_array( $data['messages'] ) ? $data['messages'] : ( isset( $data[0] ) ? $data : array( $data ) );
			// 1.81.0: Evolution webhook kökündeki `sender` (hattın kendi numarası) kendine yazılan mesajı tanımak için taşınır.
			$self_opts = array( 'sender' => is_string( $payload['sender'] ?? null ) ? (string) $payload['sender'] : '' );
			foreach ( $list as $d ) {
				if ( is_array( $d ) ) {
					flxc_ingest_message( $conn_id, $d, $self_opts );
				}
			}
			break;
		case 'messages.update':
			foreach ( isset( $data[0] ) ? $data : array( $data ) as $d ) {
				if ( ! is_array( $d ) ) {
					continue;
				}
				// 1.45.0: bazı Evolution sürümleri düzenlemeyi update olayıyla yollar (message.editedMessage / protocolMessage).
				if ( isset( $d['message'] ) && is_array( $d['message'] ) && ( isset( $d['message']['editedMessage'] ) || isset( $d['message']['protocolMessage'] ) ) ) {
					flxc_ingest_message( $conn_id, $d );
					continue;
				}
				flxc_ingest_status( $conn_id, $d );
			}
			break;
		case 'messages.edited':
			foreach ( isset( $data[0] ) ? $data : array( $data ) as $d ) {
				if ( is_array( $d ) && isset( $d['message'] ) ) {
					flxc_ingest_message( $conn_id, $d );
				}
			}
			break;
		case 'messages.delete':
			foreach ( isset( $data[0] ) ? $data : array( $data ) as $d ) {
				$id = is_array( $d ) ? ( $d['id'] ?? ( $d['key']['id'] ?? ( $d['keyId'] ?? '' ) ) ) : '';
				flxc_mark_deleted( $conn_id, (string) $id );
			}
			break;
		case 'connection.update':
			if ( ! empty( $data['state'] ) ) {
				flxc_set_connection_state( $conn_id, (string) $data['state'] );
			}
			break;
		case 'presence.update':
			flxc_ingest_presence( $conn_id, $data );
			break;
		case 'contacts.upsert':
		case 'contacts.update':
			foreach ( isset( $data[0] ) ? $data : array( $data ) as $d ) {
				if ( is_array( $d ) ) {
					flxc_ingest_contact( $conn_id, $d );
				}
			}
			break;
	}
	do_action( 'flxc_webhook_event', $event, $data, $conn_id );
}

/** Mesaj içeriğini sadeleştirir. */
function flxc_parse_wa_message( $message ) {
	$m = is_array( $message ) ? $message : array();
	// Sarmalayıcıları aç.
	for ( $i = 0; $i < 4; $i++ ) {
		foreach ( array( 'deviceSentMessage', 'ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'documentWithCaptionMessage', 'associatedChildMessage' ) as $w ) {
			if ( isset( $m[ $w ]['message'] ) && is_array( $m[ $w ]['message'] ) ) {
				$m = $m[ $w ]['message'] + array_diff_key( $m, array( $w => 1 ) );
			}
		}
	}
	$out = array(
		'kind'    => 'message',
		'type'    => 'text',
		'body'    => '',
		'mime'    => '',
		'name'    => '',
		'quoted'  => '',
		'meta'    => array(),
		'base64'  => (string) ( $m['base64'] ?? '' ),
		'target'  => '',
	);
	$ctx = null;

	if ( isset( $m['protocolMessage'] ) ) {
		$p    = $m['protocolMessage'];
		$type = $p['type'] ?? '';
		if ( 0 === $type || 'REVOKE' === $type ) {
			$out['kind']   = 'revoke';
			$out['target'] = (string) ( $p['key']['id'] ?? '' );
			return $out;
		}
		if ( 14 === $type || 'MESSAGE_EDIT' === $type ) {
			$out['kind']   = 'edit';
			$out['target'] = (string) ( $p['key']['id'] ?? '' );
			$e             = flxc_parse_wa_message( $p['editedMessage'] ?? array() );
			$out['body']   = $e['body'];
			return $out;
		}
		// 1.86.0: "kaybolan mesajlar" ayarı değişti (süre sn, 0 = kapalı); personel sohbetinde geri alınır.
		if ( 3 === $type || 'EPHEMERAL_SETTING' === $type ) {
			$out['kind']        = 'ephemeral';
			$out['meta']['exp'] = (int) ( $p['ephemeralExpiration'] ?? 0 );
			return $out;
		}
		$out['kind'] = 'ignore';
		return $out;
	}
	if ( isset( $m['editedMessage']['message'] ) ) {
		return flxc_parse_wa_message( $m['editedMessage']['message'] );
	}
	if ( isset( $m['reactionMessage'] ) ) {
		$out['kind']   = 'reaction';
		$out['target'] = (string) ( $m['reactionMessage']['key']['id'] ?? '' );
		$out['body']   = (string) ( $m['reactionMessage']['text'] ?? '' );
		return $out;
	}
	if ( isset( $m['conversation'] ) ) {
		$out['body'] = (string) $m['conversation'];
	} elseif ( isset( $m['extendedTextMessage'] ) ) {
		$out['body'] = (string) ( $m['extendedTextMessage']['text'] ?? '' );
		$ctx         = $m['extendedTextMessage']['contextInfo'] ?? null;
		$x           = $m['extendedTextMessage'];
		$lp_url      = (string) ( $x['matchedText'] ?? ( $x['canonicalUrl'] ?? '' ) );
		if ( '' !== $lp_url && ( ! empty( $x['title'] ) || ! empty( $x['description'] ) ) ) {
			$lp = array(
				'url'   => esc_url_raw( $lp_url ),
				'title' => mb_substr( (string) ( $x['title'] ?? '' ), 0, 200 ),
				'desc'  => mb_substr( (string) ( $x['description'] ?? '' ), 0, 300 ),
			);
			if ( ! empty( $x['jpegThumbnail'] ) && is_string( $x['jpegThumbnail'] ) && strlen( $x['jpegThumbnail'] ) < 40000 ) {
				$lp['thumb'] = 'data:image/jpeg;base64,' . $x['jpegThumbnail'];
			}
			$out['meta'] = array( 'lp' => $lp );
		}
	} elseif ( isset( $m['imageMessage'] ) ) {
		$x           = $m['imageMessage'];
		$out['type'] = 'image';
		$out['body'] = (string) ( $x['caption'] ?? '' );
		$out['mime'] = (string) ( $x['mimetype'] ?? 'image/jpeg' );
		$out['meta'] = array( 'w' => (int) ( $x['width'] ?? 0 ), 'h' => (int) ( $x['height'] ?? 0 ) );
		if ( ! empty( $x['jpegThumbnail'] ) && is_string( $x['jpegThumbnail'] ) && strlen( $x['jpegThumbnail'] ) < 20000 ) {
			$out['meta']['thumb'] = 'data:image/jpeg;base64,' . $x['jpegThumbnail'];
		}
		$ctx = $x['contextInfo'] ?? null;
	} elseif ( isset( $m['videoMessage'] ) ) {
		$x           = $m['videoMessage'];
		$out['type'] = 'video';
		$out['body'] = (string) ( $x['caption'] ?? '' );
		$out['mime'] = (string) ( $x['mimetype'] ?? 'video/mp4' );
		$out['meta'] = array(
			'seconds' => (int) ( $x['seconds'] ?? 0 ),
			'w'       => (int) ( $x['width'] ?? 0 ),
			'h'       => (int) ( $x['height'] ?? 0 ),
		);
		if ( ! empty( $x['jpegThumbnail'] ) && is_string( $x['jpegThumbnail'] ) && strlen( $x['jpegThumbnail'] ) < 20000 ) {
			$out['meta']['thumb'] = 'data:image/jpeg;base64,' . $x['jpegThumbnail'];
		}
		$ctx = $x['contextInfo'] ?? null;
	} elseif ( isset( $m['audioMessage'] ) ) {
		$x           = $m['audioMessage'];
		$out['type'] = 'audio';
		$out['mime'] = (string) ( $x['mimetype'] ?? 'audio/ogg' );
		$out['meta'] = array( 'ptt' => ! empty( $x['ptt'] ), 'seconds' => (int) ( $x['seconds'] ?? 0 ) );
		$ctx         = $x['contextInfo'] ?? null;
	} elseif ( isset( $m['documentMessage'] ) ) {
		$x           = $m['documentMessage'];
		$out['type'] = 'document';
		$out['body'] = (string) ( $x['caption'] ?? '' );
		$out['mime'] = (string) ( $x['mimetype'] ?? 'application/octet-stream' );
		$out['name'] = (string) ( $x['fileName'] ?? ( $x['title'] ?? '' ) );
		// PDF'lerde WhatsApp'ın ilk sayfa küçük resmi (ön izleme kartı).
		if ( ! empty( $x['jpegThumbnail'] ) && is_string( $x['jpegThumbnail'] ) && strlen( $x['jpegThumbnail'] ) < 60000 && preg_match( '#^[A-Za-z0-9+/=]+$#', $x['jpegThumbnail'] ) ) {
			$out['meta'] = array( 'thumb' => 'data:image/jpeg;base64,' . $x['jpegThumbnail'] );
		}
		$ctx         = $x['contextInfo'] ?? null;
	} elseif ( isset( $m['stickerMessage'] ) ) {
		$out['type'] = 'sticker';
		$out['mime'] = (string) ( $m['stickerMessage']['mimetype'] ?? 'image/webp' );
	} elseif ( isset( $m['locationMessage'] ) || isset( $m['liveLocationMessage'] ) ) {
		$x           = $m['locationMessage'] ?? $m['liveLocationMessage'];
		$out['type'] = 'location';
		$out['body'] = trim( (string) ( $x['name'] ?? '' ) . ' ' . (string) ( $x['address'] ?? '' ) );
		$out['meta'] = array(
			'lat'      => (float) ( $x['degreesLatitude'] ?? 0 ),
			'lng'      => (float) ( $x['degreesLongitude'] ?? 0 ),
			'loc_name' => (string) ( $x['name'] ?? '' ),
		);
	} elseif ( isset( $m['contactMessage'] ) ) {
		$x           = $m['contactMessage'];
		$out['type'] = 'contact';
		$vc          = (string) ( $x['vcard'] ?? '' );
		$nm          = trim( (string) ( $x['displayName'] ?? '' ) );
		if ( '' === $nm && preg_match( '/^FN[^:\r\n]*:([^\r\n]+)$/mi', $vc, $fn ) ) {
			$nm = trim( $fn[1] );
		}
		$out['body'] = $nm;
		$ph          = flxc_vcard_phone( $vc );
		if ( '' !== $ph ) {
			$out['meta']['vcard_phone'] = $ph;
		}
		if ( '' !== $nm || '' !== $ph ) {
			$out['meta']['vcards'] = array( array( 'name' => $nm, 'phone' => $ph ) );
		}
	} elseif ( isset( $m['contactsArrayMessage'] ) ) {
		$out['type'] = 'contact';
		$names       = array();
		$cards       = array();
		foreach ( (array) ( $m['contactsArrayMessage']['contacts'] ?? array() ) as $c ) {
			$vc = (string) ( $c['vcard'] ?? '' );
			$n  = trim( (string) ( $c['displayName'] ?? '' ) );
			if ( '' === $n && preg_match( '/^FN[^:\r\n]*:([^\r\n]+)$/mi', $vc, $fn ) ) {
				$n = trim( $fn[1] );
			}
			$ph = flxc_vcard_phone( $vc );
			if ( '' !== $n ) {
				$names[] = $n;
			}
			if ( '' !== $n || '' !== $ph ) {
				$cards[] = array( 'name' => $n, 'phone' => $ph );
			}
		}
		$out['body'] = implode( ', ', $names );
		if ( $cards ) {
			foreach ( $cards as $c ) {
				if ( '' !== $c['phone'] ) {
					$out['meta']['vcard_phone'] = $c['phone'];
					break;
				}
			}
			$out['meta']['vcards'] = $cards;
		}
	} elseif ( isset( $m['buttonsResponseMessage'] ) ) {
		$out['body'] = (string) ( $m['buttonsResponseMessage']['selectedDisplayText'] ?? '' );
	} elseif ( isset( $m['listResponseMessage'] ) ) {
		$out['body'] = (string) ( $m['listResponseMessage']['title'] ?? '' );
	} elseif ( isset( $m['templateButtonReplyMessage'] ) ) {
		$out['body'] = (string) ( $m['templateButtonReplyMessage']['selectedDisplayText'] ?? '' );
	} elseif ( isset( $m['pollCreationMessage'] ) || isset( $m['pollCreationMessageV3'] ) ) {
		$x           = $m['pollCreationMessage'] ?? $m['pollCreationMessageV3'];
		$out['type'] = 'poll';
		$opts        = array();
		foreach ( (array) ( $x['options'] ?? array() ) as $o ) {
			$opts[] = '• ' . ( $o['optionName'] ?? '' );
		}
		$out['body'] = trim( (string) ( $x['name'] ?? '' ) . "\n" . implode( "\n", $opts ) );
	} elseif ( isset( $m['pollUpdateMessage'] ) || isset( $m['senderKeyDistributionMessage'] ) || isset( $m['messageContextInfo'] ) && 1 === count( $m ) ) {
		$out['kind'] = 'ignore';
	} else {
		$keys = array_diff( array_keys( $m ), array( 'messageContextInfo', 'base64' ) );
		if ( ! $keys ) {
			$out['kind'] = 'ignore';
		} else {
			$out['type'] = 'unknown';
		}
	}
	if ( is_array( $ctx ) && ! empty( $ctx['stanzaId'] ) ) {
		$out['quoted'] = (string) $ctx['stanzaId'];
	}
	return $out;
}

function flxc_wa_timestamp( $ts ) {
	if ( is_array( $ts ) ) {
		$ts = $ts['low'] ?? 0;
	}
	$ts = (float) $ts;
	if ( $ts <= 0 ) {
		return (int) floor( microtime( true ) * 1000 );
	}
	return $ts > 1e12 ? (int) $ts : (int) ( $ts * 1000 );
}

function flxc_map_status( $s ) {
	if ( is_numeric( $s ) ) {
		$n = array( 0 => 'failed', 1 => 'pending', 2 => 'sent', 3 => 'delivered', 4 => 'read', 5 => 'played' );
		return $n[ (int) $s ] ?? '';
	}
	$map = array(
		'ERROR'        => 'failed',
		'PENDING'      => 'pending',
		'SERVER_ACK'   => 'sent',
		'DELIVERY_ACK' => 'delivered',
		'READ'         => 'read',
		'PLAYED'       => 'played',
	);
	return $map[ strtoupper( (string) $s ) ] ?? '';
}

/** @lid adreslerinde telefon numarası ayrı alanda gelir. */
function flxc_resolve_jid( array $key, array $d = array() ) {
	$jid = (string) ( $key['remoteJid'] ?? '' );
	// 1.64.3: deviceSentMessage.destinationJid mesaj içeriğinden gelir; yalnız bizim gönderdiğimiz (fromMe)
	// mesajda güvenilir. Gelen mesajda yazılırsa başkasının numarasını sahiplenip sohbeti birleştirebilirdi.
	$dest_jid = ! empty( $key['fromMe'] ) && ! empty( $d['message']['deviceSentMessage']['destinationJid'] ) && is_string( $d['message']['deviceSentMessage']['destinationJid'] )
		? (string) $d['message']['deviceSentMessage']['destinationJid']
		: '';
	if ( '' === $jid && '' !== $dest_jid ) {
		$jid = $dest_jid;
	}
	if ( '@lid' === substr( $jid, -4 ) ) {
		$lid = flxc_lid_digits( $jid );
		// Evolution sürümüne göre gerçek numara key içinde, mesajın kökünde ya da deviceSentMessage.destinationJid alanında gelir.
		$dest = '' !== $dest_jid ? array( 'destinationJid' => $dest_jid ) : array();
		foreach ( array( $key, $d, $dest ) as $src ) {
			foreach ( array( 'remoteJidAlt', 'senderPn', 'participantAlt', 'participantPn', 'destinationJid' ) as $k ) {
				$v = isset( $src[ $k ] ) && is_string( $src[ $k ] ) ? $src[ $k ] : '';
				if ( false !== strpos( $v, '@lid' ) || false !== strpos( $v, '@g.us' ) ) {
					continue;
				}
				$num = flxc_jid_phone( $v );
				if ( strlen( $num ) >= 7 && $num !== $lid ) {
					return $num . '@s.whatsapp.net';
				}
			}
		}
	}
	return $jid;
}

/**
 * Tek mesajı kaydeder.
 * @param array $opts history (geçmiş içe aktarımı: bildirim/otomatik yanıt yok, okunmamış artmaz)
 * @return int mesaj id (0: atlandı)
 */
function flxc_ingest_message( $conn_id, array $d, $opts = array() ) {
	$history = ! empty( $opts['history'] );
	$key     = isset( $d['key'] ) && is_array( $d['key'] ) ? $d['key'] : array();
	$jid     = flxc_resolve_jid( $key, $d );
	$wa_id   = (string) ( $key['id'] ?? '' );
	$from_me = ! empty( $key['fromMe'] );
	if ( '' === $jid || '' === $wa_id ) {
		return 0;
	}
	if ( false !== strpos( $jid, '@broadcast' ) || false !== strpos( $jid, '@newsletter' ) ) {
		return 0;
	}
	if ( ! flxc_group_allowed( $jid ) ) {
		return 0;
	}
	$message = isset( $d['message'] ) && is_array( $d['message'] ) ? $d['message'] : array();
	if ( ! empty( $d['base64'] ) && empty( $message['base64'] ) ) {
		$message['base64'] = $d['base64'];
	}
	$p = flxc_parse_wa_message( $message );
	if ( $from_me && function_exists( 'flxc_notify_is_echo' ) && flxc_notify_is_echo( $wa_id, $p['body'] ) ) {
		return 0; // Ekibe giden devir bildirimi: sohbet olarak kaydedilmez.
	}

	if ( 'ignore' === $p['kind'] ) {
		return 0;
	}
	if ( 'ephemeral' === $p['kind'] ) {
		if ( ! $history ) {
			/** 1.86.0: sohbetin kaybolan mesaj süresi değişti. @param int $exp saniye (0 = kapalı) */
			do_action( 'flxc_wa_ephemeral', $conn_id, $jid, (int) $p['meta']['exp'], $from_me );
		}
		return 0;
	}
	if ( 'reaction' === $p['kind'] ) {
		// 1.81.0: kendi numarasına yazma testi açıksa, asistan mesajına kendi attığın tepki gelen tepki sayılır.
		if ( $from_me && function_exists( 'flxc_self_chat_reaction' ) && flxc_self_chat_reaction( $conn_id, $jid, $p['target'], $opts ) ) {
			flxc_apply_reaction( $conn_id, $p['target'], 'in', $p['body'] );
			if ( '' !== $p['body'] && function_exists( 'flxc_bot_reaction_in' ) ) {
				flxc_bot_reaction_in( $conn_id, $p['target'], $p['body'] );
			}
			return 0;
		}
		flxc_apply_reaction( $conn_id, $p['target'], $from_me ? 'out' : 'in', $p['body'] );
		// 1.56.0: asistanın onay bekleyen son mesajına 👍 / ✅ (onay) ya da 👎 / ❌ (vazgeç) tepkisi turu başlatır.
		if ( ! $from_me && '' !== $p['body'] && function_exists( 'flxc_bot_reaction_in' ) ) {
			flxc_bot_reaction_in( $conn_id, $p['target'], $p['body'] );
		}
		return 0;
	}
	if ( 'revoke' === $p['kind'] ) {
		flxc_mark_deleted( $conn_id, $p['target'] );
		return 0;
	}
	if ( 'edit' === $p['kind'] ) {
		$t = flxc_find_message_by_wa( $conn_id, $p['target'] );
		if ( $t && '' !== $p['body'] && 'deleted' !== $t['type'] ) {
			flxc_apply_edit( $t, $p['body'] );
		}
		return 0;
	}

	$existing = flxc_find_message_by_wa( $conn_id, $wa_id );
	if ( $existing ) {
		// Medya sonradan base64 ile geldiyse kaydet.
		if ( '' === $existing['media_path'] && '' !== $p['base64'] ) {
			$saved = flxc_save_media_base64( $p['base64'], $p['mime'], $p['name'] );
			if ( $saved ) {
				flxc_update_message( $existing['id'], array( 'media_path' => $saved['path'], 'media_size' => $saved['size'] ) );
			}
		}
		return (int) $existing['id'];
	}

	$push = $from_me ? '' : (string) ( $d['pushName'] ?? '' );
	$raw_jid = (string) ( $key['remoteJid'] ?? '' );
	if ( empty( $opts['chat'] ) && '@lid' === substr( $raw_jid, -4 ) && $raw_jid !== $jid ) {
		// Gizli numarayla açılmış sohbetin gerçek numarası geldi: yeni sohbet açma, eskisine numarayı yaz.
		$opts['chat'] = flxc_lid_chat_learn_phone( $conn_id, $raw_jid, flxc_jid_phone( $jid ) );
	}
	$chat = ! empty( $opts['chat'] ) ? $opts['chat'] : flxc_ensure_chat( $conn_id, $jid, array( 'push_name' => $push ) );
	if ( ! $chat || empty( $chat['id'] ) ) {
		return 0;
	}
	if ( $raw_jid && $raw_jid !== $chat['jid'] ) {
		flxc_remember_alias( $chat, $raw_jid );
	}
	$alt_jid = (string) ( $key['remoteJidAlt'] ?? ( $d['remoteJidAlt'] ?? '' ) );
	if ( $alt_jid && $alt_jid !== $chat['jid'] && $alt_jid !== $raw_jid ) {
		flxc_remember_alias( $chat, $alt_jid );
	}
	$ts = flxc_wa_timestamp( $d['messageTimestamp'] ?? 0 );
	if ( function_exists( 'flxc_chat_cleared_before' ) && flxc_chat_cleared_before( $chat, $ts ) ) {
		return 0; // Yönetici bu sohbetin geçmişini temizledi.
	}

	// Bu panelden gönderilen mesajın yankısı: wa_id henüz yazılmadıysa bekleyen mesajla eşle.
	if ( $from_me ) {
		$pending = flxc_match_pending_outgoing( $chat['id'], $p['body'], $p['type'] );
		if ( $pending ) {
			flxc_update_message( $pending['id'], array( 'wa_id' => $wa_id, 'status' => 'sent' ) );
			return (int) $pending['id'];
		}
		// 1.81.0: kendi numarasına yazılan mesaj (test): açıksa gelen mesaj gibi işlenir; asistanın kendi yankısı elenir.
		if ( function_exists( 'flxc_self_chat_inbound' ) ) {
			$self = flxc_self_chat_inbound( $conn_id, $chat, $jid, $p, $opts );
			if ( 'skip' === $self ) {
				return 0; // 1.87.2: yankı ya da kesici: telefondan yazılmış sayılmaz, asistan susmaz.
			}
			if ( $self ) {
				$from_me                = false;
				$p['meta']['self_chat'] = 1;
			}
		}
	} elseif ( function_exists( 'flxc_self_chat_inbound_copy' ) && flxc_self_chat_inbound_copy( $conn_id, $chat, $jid, $p, $opts ) ) {
		return 0; // 1.87.2: kendine yazma testinde asistanın kendi mesajının gelen kopyası (döngü koruması).
	}

	$status = '';
	$source = '';
	if ( $from_me ) {
		$status = flxc_map_status( $d['status'] ?? '' );
		if ( isset( $d['MessageUpdate'] ) && is_array( $d['MessageUpdate'] ) ) {
			foreach ( $d['MessageUpdate'] as $u ) {
				$s = flxc_map_status( $u['status'] ?? '' );
				if ( flxc_status_rank( $s ) > flxc_status_rank( $status ) ) {
					$status = $s;
				}
			}
		}
		$status = $status && 'pending' !== $status ? $status : 'sent';
		$source = flxc_detect_external_source( $wa_id, '' !== (string) ( $chat['phone'] ?? '' ) ? (string) $chat['phone'] : flxc_jid_phone( $jid ), (string) $p['body'] );
	}

	if ( $from_me ) {
		$waiting = get_transient( 'flxc_origin_' . md5( (string) $wa_id ) );
		if ( is_array( $waiting ) ) {
			$p['meta']['origin'] = $waiting;
			delete_transient( 'flxc_origin_' . md5( (string) $wa_id ) );
		}
	}
	$meta = $p['meta'];
	if ( $from_me && empty( $meta['origin'] ) && '' !== $source && 'phone' !== $source ) {
		// 1.48.0: toplu gönderim (kampanya / etkinlik) kaynağı balonda etiket olarak görünür.
		$origin = flxc_resolve_origin( $wa_id, '' !== (string) ( $chat['phone'] ?? '' ) ? (string) $chat['phone'] : flxc_jid_phone( $jid ), (string) $p['body'], $source, $ts );
		if ( $origin ) {
			$meta['origin'] = $origin;
		}
		$meta['origin_checked'] = 1;
	}
	if ( flxc_is_group_jid( $jid ) && ! $from_me ) {
		$meta['sender'] = (string) ( $d['pushName'] ?? flxc_jid_phone( $key['participant'] ?? '' ) );
		// 1.81.0: asistanın grubunda yazan numara ve "asistana soruldu" işareti.
		if ( ! $history ) {
			$meta = flxc_bot_group_mark( $meta, $conn_id, $chat, $key, $d, $p );
		}
	}

	$row = array(
		'chat_id'     => (int) $chat['id'],
		'conn'        => $conn_id,
		'wa_id'       => $wa_id,
		'direction'   => $from_me ? 'out' : 'in',
		'type'        => $p['type'],
		'body'        => $p['body'],
		'media_mime'  => $p['mime'],
		'media_name'  => $p['name'],
		'quoted_wa'   => $p['quoted'],
		'status'      => $status,
		'source'      => $source,
		'ts'          => $ts,
		'meta'        => $meta,
		'skip_unread' => $history,
	);
	if ( '' !== $p['base64'] ) {
		$saved = flxc_save_media_base64( $p['base64'], $p['mime'], $p['name'] );
		if ( $saved ) {
			$row['media_path'] = $saved['path'];
			$row['media_size'] = $saved['size'];
		}
	}
	$id = flxc_insert_message( $row, $chat );
	if ( $id && ! $from_me ) {
		delete_transient( 'flxc_typing_' . $chat['id'] );
		if ( ! $history ) {
			/**
			 * Yeni gelen mesaj. Otomatik yanıt, yapay zekâ botu ya da bildirim için kullanılır.
			 * @param int   $id   mesaj id
			 * @param array $chat sohbet satırı (mesajdan önceki hali)
			 */
			do_action( 'flxc_message_received', $id, $chat );
		}
	} elseif ( $id && 'phone' === $source && ! $history ) {
		/** Telefondan yazılan mesaj: asistan bu sohbette susar. Flux Certificates gönderimi (1.40.0) susturmaz. */
		do_action( 'flxc_message_from_phone', $id, $chat );
	}
	return $id;
}

/**
 * Bu mesaj Flux Certificates'dan mı gönderildi? Diğer paketler flxc_external_source ile kaynak verir.
 * 1.44.0: filtre numara ve metni de alır (Flux Mail echo kimlikten önce gelirse numara + metinle tanır).
 */
function flxc_detect_external_source( $wa_id, $phone = '', $body = null ) {
	$source = 'phone';
	if ( function_exists( 'flxs_table' ) ) {
		global $wpdb;
		$t = flxs_table( 'messages' );
		// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		if ( $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $t WHERE external_id = %s LIMIT 1", $wa_id ) ) ) {
			$source = 'certificate';
		}
	}
	return (string) apply_filters( 'flxc_external_source', $source, $wa_id, (string) $phone, $body );
}

/**
 * 1.48.0: giden mesajın toplu gönderim kaynağı (kampanya, etkinlik gönderimi…).
 * Gönderen paket flxc_message_origin filtresiyle array( label, url, kind ) döner; etiket balonun üstünde görünür,
 * tıklayınca url (gönderim detayı) açılır. Bilinmiyorsa null.
 *
 * @return array|null
 */
function flxc_resolve_origin__lazy( $wa_id, $phone, $body, $source, $ts = 0 ) {
	$o = apply_filters(
		'flxc_message_origin',
		null,
		array(
			'wa_id'  => (string) $wa_id,
			'phone'  => (string) $phone,
			'body'   => (string) $body,
			'source' => (string) $source,
			'ts'     => (int) $ts,
		)
	);
	return flxc_clean_origin( $o );
}

function flxc_clean_origin( $o ) {
	if ( ! is_array( $o ) || '' === trim( (string) ( $o['label'] ?? '' ) ) ) {
		return null;
	}
	return array(
		'label' => mb_substr( sanitize_text_field( (string) $o['label'] ), 0, 160 ),
		'url'   => esc_url_raw( (string) ( $o['url'] ?? '' ) ),
		'kind'  => sanitize_key( (string) ( $o['kind'] ?? 'campaign' ) ),
	);
}

/**
 * Gönderen paket, gönderim yanıtında WhatsApp kimliğini öğrenince kaynağı doğrudan yazabilir
 * (yankı webhook'u önce geldiyse). Mesaj henüz yoksa 10 dk bekletilir, gelince eklenir.
 */
function flxc_set_message_origin__lazy( $wa_id, array $origin ) {
	$o = flxc_clean_origin( $origin );
	if ( ! $o || '' === (string) $wa_id ) {
		return false;
	}
	global $wpdb;
	$m = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'messages' ) . ' WHERE wa_id = %s ORDER BY id DESC LIMIT 1', (string) $wa_id ), ARRAY_A ); // phpcs:ignore
	if ( ! $m ) {
		set_transient( 'flxc_origin_' . md5( (string) $wa_id ), $o, 10 * MINUTE_IN_SECONDS );
		return false;
	}
	$meta                   = flxc_decode( $m['meta'] );
	$meta['origin']         = $o;
	$meta['origin_checked'] = 1;
	flxc_update_message( $m['id'], array( 'meta' => $meta ) );
	return true;
}

function flxc_match_pending_outgoing( $chat_id, $body, $type ) {
	global $wpdb;
	$t   = flxc_table( 'messages' );
	$min = (int) floor( microtime( true ) * 1000 ) - 120000;
	// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE chat_id = %d AND direction = 'out' AND wa_id = '' AND status IN ('pending','sending') AND ts > %d ORDER BY id ASC LIMIT 5", $chat_id, $min ), ARRAY_A );
	foreach ( $rows as $r ) {
		if ( $r['type'] === $type && ( 'text' !== $type || trim( $r['body'] ) === trim( $body ) || false !== strpos( $body, trim( $r['body'] ) ) ) ) {
			return $r;
		}
	}
	return null;
}

function flxc_ingest_status( $conn_id, array $d ) {
	$wa_id   = (string) ( $d['keyId'] ?? ( $d['key']['id'] ?? ( $d['id'] ?? '' ) ) );
	$status  = flxc_map_status( $d['status'] ?? ( $d['update']['status'] ?? '' ) );
	$from_me = isset( $d['fromMe'] ) ? ! empty( $d['fromMe'] ) : ! empty( $d['key']['fromMe'] );
	if ( '' === $wa_id || '' === $status ) {
		return;
	}
	$m = flxc_find_message_by_wa( $conn_id, $wa_id );
	if ( ! $m ) {
		return;
	}
	if ( 'out' === $m['direction'] ) {
		if ( flxc_status_rank( $status ) > flxc_status_rank( $m['status'] ) || ( 'failed' === $status && 'sent' === $m['status'] ) ) {
			$upd = array( 'status' => $status );
			// 1.47.0: ulaştı / okundu zamanı (Unix sn) meta'ya yazılır; Flux Mail gönderim panosu okur.
			$rank = flxc_status_rank( $status );
			if ( $rank >= flxc_status_rank( 'delivered' ) ) {
				$meta = flxc_decode( $m['meta'] );
				if ( empty( $meta['delivered_at'] ) ) {
					$meta['delivered_at'] = time();
				}
				if ( $rank >= flxc_status_rank( 'read' ) && empty( $meta['read_at'] ) ) {
					$meta['read_at'] = time();
				}
				$upd['meta'] = $meta;
			}
			flxc_update_message( $m['id'], $upd );
		}
	} elseif ( ! $from_me && 'read' === $status ) {
		// Gelen mesaj başka bir cihazda (telefon) okundu.
		$chat = flxc_get_chat( $m['chat_id'] );
		if ( $chat && (int) $chat['unread'] > 0 ) {
			flxc_update_chat( $chat['id'], array( 'unread' => 0 ) );
		}
	}
}

function flxc_apply_reaction__lazy( $conn_id, $target_wa, $side, $emoji ) {
	$t = flxc_find_message_by_wa( $conn_id, $target_wa );
	if ( ! $t ) {
		return;
	}
	$meta = flxc_decode( $t['meta'] );
	$r    = isset( $meta['reactions'] ) ? (array) $meta['reactions'] : array();
	if ( '' === $emoji ) {
		unset( $r[ $side ] );
	} else {
		$r[ $side ] = $emoji;
	}
	$meta['reactions'] = $r;
	flxc_update_message( $t['id'], array( 'meta' => $meta ) );
}

function flxc_mark_deleted( $conn_id, $wa_id ) {
	$t = flxc_find_message_by_wa( $conn_id, $wa_id );
	if ( ! $t ) {
		return;
	}
	// Denetim için asıl içerik saklanır; arayüzde "Bu mesaj silindi" görünür, tıklayınca açılır.
	flxc_soft_delete_message( $t, 'in' === $t['direction'] ? 'contact' : 'phone' );
}

function flxc_ingest_presence( $conn_id, array $d ) {
	$pres = isset( $d['presences'] ) && is_array( $d['presences'] ) ? $d['presences'] : array();
	foreach ( $pres as $jid => $p ) {
		$chat_jid = (string) ( $d['id'] ?? $jid );
		$chat     = flxc_find_chat( $conn_id, $chat_jid );
		if ( ! $chat ) {
			$phone = flxc_jid_phone( $chat_jid );
			$chat  = $phone ? flxc_find_chat_by_phone( $conn_id, $phone ) : null;
		}
		if ( ! $chat ) {
			continue;
		}
		$state = (string) ( $p['lastKnownPresence'] ?? '' );
		$old   = (int) get_transient( 'flxc_typing_' . $chat['id'] );
		$new   = in_array( $state, array( 'composing', 'recording' ), true ) ? ( 'recording' === $state ? 2 : 1 ) : 0;
		if ( $new ) {
			set_transient( 'flxc_typing_' . $chat['id'], $new, 15 );
		} elseif ( $old ) {
			delete_transient( 'flxc_typing_' . $chat['id'] );
		}
		// 1.81.0: yalnız durum değişince sohbet satırı yenilenir (her "yazıyor" olayı tüm panelleri eşitletmesin).
		if ( $old !== $new ) {
			flxc_update_chat( $chat['id'], array() );
		}
	}
}

function flxc_ingest_contact( $conn_id, array $d ) {
	$jid = (string) ( $d['remoteJid'] ?? ( $d['id'] ?? '' ) );
	if ( '' === $jid ) {
		return;
	}
	$chat = flxc_find_chat( $conn_id, $jid );
	if ( ! $chat ) {
		return;
	}
	$upd = array();
	if ( ! empty( $d['profilePicUrl'] ) && $d['profilePicUrl'] !== $chat['avatar'] ) {
		// 1.47.0: fotoğraf sunucuya indirilir (tarayıcı WhatsApp adresini görmez).
		flxc_avatar_store( $chat, (string) $d['profilePicUrl'] );
	}
	if ( ! empty( $d['pushName'] ) && '' === $chat['push_name'] ) {
		$upd['push_name'] = mb_substr( (string) $d['pushName'], 0, 190 );
	}
	if ( $upd ) {
		flxc_update_chat( $chat['id'], $upd );
	}
}

/* ---------- Medya dosyaları ---------- */

function flxc_mime_ext__lazy( $mime, $name = '' ) {
	$ext = $name ? strtolower( pathinfo( $name, PATHINFO_EXTENSION ) ) : '';
	if ( $ext && preg_match( '/^[a-z0-9]{1,6}$/', $ext ) && ! in_array( $ext, array( 'php', 'phtml', 'phar', 'htaccess', 'js', 'html', 'htm', 'svg' ), true ) ) {
		return $ext;
	}
	$base = strtolower( trim( explode( ';', (string) $mime )[0] ) );
	$map  = array(
		'image/jpeg'      => 'jpg',
		'image/png'       => 'png',
		'image/webp'      => 'webp',
		'image/gif'       => 'gif',
		'video/mp4'       => 'mp4',
		'video/3gpp'      => '3gp',
		'audio/ogg'       => 'ogg',
		'audio/mpeg'      => 'mp3',
		'audio/mp4'       => 'm4a',
		'audio/aac'       => 'aac',
		'audio/webm'      => 'webm',
		'application/pdf' => 'pdf',
	);
	return $map[ $base ] ?? 'bin';
}

/** @return array|null path (uploads/flx-chat'ye göre), size */
function flxc_save_media_base64__lazy( $b64, $mime, $name = '' ) {
	if ( 0 === strpos( $b64, 'data:' ) ) {
		$b64 = substr( $b64, strpos( $b64, ',' ) + 1 );
	}
	$bin = base64_decode( $b64, true ); // phpcs:ignore
	if ( false === $bin || '' === $bin ) {
		return null;
	}
	return flxc_save_media_binary( $bin, $mime, $name );
}

/**
 * 1.47.0: medya içerik özetiyle (sha1) tek kopya saklanır: files/<ilk 2>/<sha1>.<uzantı>.
 * Aynı video 500 kişiye giderse diskte bir dosya olur, tüm mesajlar aynı yolu gösterir.
 */
function flxc_media_hash_path__lazy( $sha1, $mime, $name = '' ) {
	return 'files/' . substr( $sha1, 0, 2 ) . '/' . $sha1 . '.' . flxc_mime_ext( $mime, $name );
}

function flxc_save_media_binary__lazy( $bin, $mime, $name = '' ) {
	$dir  = flxc_media_dir();
	$file = flxc_media_hash_path( sha1( $bin ), $mime, $name );
	$size = strlen( $bin );
	if ( is_file( $dir . '/' . $file ) && filesize( $dir . '/' . $file ) === $size ) {
		return array( 'path' => $file, 'size' => $size, 'reused' => true );
	}
	wp_mkdir_p( dirname( $dir . '/' . $file ) );
	// phpcs:ignore WordPress.WP.AlternativeFunctions
	if ( false === file_put_contents( $dir . '/' . $file, $bin ) ) {
		return null;
	}
	return array( 'path' => $file, 'size' => $size );
}

/** Başka mesaj kullanmıyorsa medya dosyasını siler (dosyalar mesajlar arasında paylaşılır). */
function flxc_media_release__lazy( $path ) {
	global $wpdb;
	$path = (string) $path;
	if ( '' === $path || false !== strpos( $path, '..' ) ) {
		return false;
	}
	$used = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . flxc_table( 'messages' ) . ' WHERE media_path = %s', $path ) ); // phpcs:ignore
	$f    = flxc_media_dir() . '/' . $path;
	if ( $used || ! is_file( $f ) ) {
		return false;
	}
	wp_delete_file( $f );
	return true;
}

/* ---------- Geçmişi içe aktar ---------- */

/**
 * Evolution'daki son sohbetleri ve her birinin son mesajlarını içe aktarır.
 * @return array|WP_Error chats, messages
 */
function flxc_import_history__lazy( $conn_id, $max_chats = 30, $per_chat = 30 ) {
	$chats = flxc_evo_find_chats( $conn_id );
	if ( is_wp_error( $chats ) ) {
		return $chats;
	}
	usort(
		$chats,
		function ( $a, $b ) {
			return strcmp( (string) ( $b['updatedAt'] ?? '' ), (string) ( $a['updatedAt'] ?? '' ) );
		}
	);
	$n_chats = 0;
	$n_msgs  = 0;
	foreach ( $chats as $c ) {
		if ( $n_chats >= $max_chats ) {
			break;
		}
		$jid = (string) ( $c['remoteJid'] ?? ( $c['id'] ?? '' ) );
		if ( '' === $jid || false !== strpos( $jid, '@broadcast' ) || false !== strpos( $jid, '@newsletter' ) || ! flxc_group_allowed( $jid ) || false === strpos( $jid, '@' ) ) {
			continue;
		}
		$records = flxc_evo_find_messages( $conn_id, $jid, $per_chat );
		if ( is_wp_error( $records ) || ! $records ) {
			continue;
		}
		// @lid sohbeti: telefon jid'ini mesaj anahtarından bul, aynı kişiye iki sohbet açılmasın.
		$main = $jid;
		foreach ( $records as $rec ) {
			$r = flxc_resolve_jid( (array) ( $rec['key'] ?? array() ), is_array( $rec ) ? $rec : array() );
			if ( $r && '@lid' !== substr( $r, -4 ) ) {
				$main = $r;
				break;
			}
		}
		$chat = flxc_ensure_chat( $conn_id, $main, array( 'push_name' => (string) ( $c['pushName'] ?? '' ) ) );
		if ( ! $chat || empty( $chat['id'] ) ) {
			continue;
		}
		if ( $main !== $jid ) {
			flxc_remember_alias( $chat, $jid );
		}
		if ( ! empty( $c['profilePicUrl'] ) && empty( $chat['avatar'] ) ) {
			// İndirme arka plan kontrolüne kalır (avatar_at 0 = bekliyor); içe aktarma 60 sn sınırına takılmasın.
			flxc_update_chat( $chat['id'], array( 'avatar' => esc_url_raw( $c['profilePicUrl'] ), 'avatar_at' => 0 ) );
		}
		foreach ( array_reverse( $records ) as $rec ) {
			if ( is_array( $rec ) && flxc_ingest_message( $conn_id, $rec, array( 'history' => true, 'chat' => $chat ) ) ) {
				++$n_msgs;
			}
		}
		$meta         = flxc_decode( ( flxc_get_chat( $chat['id'] ) ?: $chat )['meta'] );
		$prev_hist    = (array) ( $meta['hist'] ?? array() );
		$this_done    = count( $records ) < $per_chat;
		$meta['hist'] = array(
			'page' => 1,
			'done' => isset( $prev_hist['done'] ) ? ( ! empty( $prev_hist['done'] ) && $this_done ) : $this_done,
			'per'  => $per_chat,
		);
		flxc_update_chat( $chat['id'], array( 'meta' => flxc_json( $meta ) ) );
		++$n_chats;
	}
	return array( 'chats' => $n_chats, 'messages' => $n_msgs );
}

/**
 * Sohbet açılınca / yukarı kaydırınca Evolution'dan bir sonraki geçmiş sayfasını çeker.
 * Telefon jid'i ve bilinen @lid kimliği ayrı ayrı sorgulanır (Evolution mesajı hangisiyle kaydettiyse).
 * @return int|WP_Error yeni eklenen mesaj sayısı
 */
function flxc_fetch_chat_history( $chat, $per = 50 ) {
	$meta = flxc_decode( $chat['meta'] );
	$hist = (array) ( $meta['hist'] ?? array() );
	if ( ! empty( $hist['done'] ) || ! flxc_group_allowed( $chat['jid'] ) ) {
		return 0;
	}
	if ( is_wp_error( flxc_connection_config( $chat['conn'] ) ) ) {
		return 0;
	}
	// Aynı anda iki istek aynı sayfayı çekmesin.
	$lock = 'flxc_hist_' . $chat['id'];
	if ( get_transient( $lock ) ) {
		return 0;
	}
	set_transient( $lock, 1, 30 );
	$per   = max( 10, (int) ( $hist['per'] ?? $per ) );
	$page  = (int) ( $hist['page'] ?? 0 ) + 1;
	$added = 0;
	$done  = true;
	$err   = null;
	foreach ( flxc_chat_jids( $chat ) as $jid ) {
		$pages   = 0;
		$records = flxc_evo_find_messages( $chat['conn'], $jid, $per, $page, $pages );
		if ( is_wp_error( $records ) ) {
			$err = $records;
			continue;
		}
		foreach ( array_reverse( $records ) as $rec ) {
			if ( ! is_array( $rec ) ) {
				continue;
			}
			$wa = (string) ( $rec['key']['id'] ?? '' );
			if ( $wa && flxc_find_message_by_wa( $chat['conn'], $wa ) ) {
				continue;
			}
			if ( flxc_ingest_message( $chat['conn'], $rec, array( 'history' => true, 'chat' => $chat ) ) ) {
				++$added;
			}
		}
		if ( count( $records ) >= $per && $page < max( 1, $pages ) ) {
			$done = false;
		}
	}
	delete_transient( $lock );
	if ( $err && ! $added && 1 === $page ) {
		return $err;
	}
	$fresh        = flxc_get_chat( $chat['id'] );
	$meta         = flxc_decode( $fresh ? $fresh['meta'] : $chat['meta'] );
	$meta['hist'] = array( 'page' => $page, 'done' => $done, 'per' => $per, 'at' => time() );
	flxc_update_chat( $chat['id'], array( 'meta' => flxc_json( $meta ) ) );
	return $added;
}
