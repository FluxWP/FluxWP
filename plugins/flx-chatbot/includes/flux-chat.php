<?php
/**
 * Flux Chat (çağrı merkezi) köprüsü. Flux Chat kuruluysa çağrı merkezi tek gelen kutusudur: her site sohbeti ilk mesajdan
 * itibaren orada "Site sohbeti" kanalıyla (kanal ikonuyla) görünür, devirde ekip bildirilir.
 * Ziyaretçi mesajları oraya yazılır; temsilcinin cevabı, dosyası, "yazıyor…" ve okundu bilgisi Flux Chat'in sanal kanal
 * filtresiyle (`flxc_virtual_request`, Flux Chat 1.37.0+) buraya döner.
 *
 * @flx-lazy flxc_channels, flxc_virtual_conn, flxc_virtual_label, flxcb_message_added, flxcb_visitor_typing, flxcb_visitor_read, flxc_virtual_request, flxcb_contact_changed
 * @package FLX_Chatbot
 */

defined( 'ABSPATH' ) || exit;

const FLXCB_FC_CONN = 'flx-web';

/**
 * Flux Chat bu köprüyü destekliyor mu (1.37.0+).
 *
 * @return bool
 */
function flxcb_fc_ready__lazy() {
	return flxcb_flux_chat_active() && function_exists( 'flxc_is_virtual_conn' );
}

/** Tek gelen kutusu: tüm site sohbetleri Flux Chat'te (ayarda "Eklentinin gelen kutusu" seçilmediyse). */
function flxcb_fc_unified__lazy() {
	return flxcb_fc_ready() && 'inbox' !== (string) flxcb_setting( 'handoff_to' );
}

/* Flux Chat'in kanal listesinde site sohbeti. */
add_filter(
	'flxc_channels',
	function ( $list ) {
		$list['web'] = array_merge(
			(array) ( $list['web'] ?? array() ),
			array(
				'label'  => __( 'Site chat', 'flx-chatbot' ),
				'conns'  => array( FLXCB_FC_CONN ),
				'active' => flxcb_fc_unified() && (bool) flxcb_setting( 'enabled' ),
			)
		);
		return $list;
	}
);

function flxcb_fc_jid( $conv ) {
	return 'site-' . (int) $conv['id'] . '@web';
}

function flxcb_fc_conv_from_jid( $jid ) {
	if ( preg_match( '/^site-(\d+)@web$/', (string) $jid, $m ) ) {
		return flxcb_get_conversation( (int) $m[1] );
	}
	return null;
}

add_filter(
	'flxc_virtual_conn',
	function ( $is, $id ) {
		return $is || FLXCB_FC_CONN === $id;
	},
	10,
	2
);

/** Gelen kutusunda telefon yerine görünen satır. */
add_filter(
	'flxc_virtual_label',
	function ( $label, $chat ) {
		if ( FLXCB_FC_CONN !== ( $chat['conn'] ?? '' ) ) {
			return $label;
		}
		$conv = flxcb_fc_conv_from_jid( $chat['jid'] );
		if ( $conv && '' !== (string) $conv['email'] ) {
			/* translators: %s: visitor email */
			return sprintf( __( 'Site chat · %s', 'flx-chatbot' ), $conv['email'] );
		}
		return __( 'Site chat', 'flx-chatbot' );
	},
	10,
	2
);

/** Bu istek sırasında eklenen mesajlar Flux Chat'e geri yazılmaz (döngü olmasın). */
function flxcb_fc_quiet( $set = null ) {
	static $q = false;
	if ( null !== $set ) {
		$q = (bool) $set;
	}
	return $q;
}

/** Asistanın Markdown'ını WhatsApp biçimine çevirir (Flux Chat aynı biçimi gösterir). */
function flxcb_md_to_wa( $t ) {
	$t = preg_replace( '/\[([^\]]+)\]\((https?:[^\s)]+)\)/', '$1: $2', (string) $t );
	$t = preg_replace( '/\*\*([^*\n]+)\*\*/', '*$1*', $t );
	$t = preg_replace( '/^#{1,6}\s+(.+)$/m', '*$1*', $t );
	return preg_replace( '/^[ \t]*[-*][ \t]+/m', '• ', $t );
}

/** Bir mesajı Flux Chat sohbetine yazar. */
function flxcb_fc_copy( array $chat, array $m ) {
	if ( 'system' === $m['role'] ) {
		return 0;
	}
	$type = 'text';
	$path = '';
	$size = 0;
	if ( '' !== $m['file_path'] && function_exists( 'flxc_save_media_binary' ) ) {
		$file = flxcb_upload_dir() . '/' . basename( $m['file_path'] );
		if ( is_readable( $file ) ) {
			// phpcs:ignore WordPress.WP.AlternativeFunctions
			$saved = flxc_save_media_binary( file_get_contents( $file ), $m['file_mime'], $m['file_name'] );
			if ( $saved ) {
				$path = (string) $saved['path'];
				$size = (int) $saved['size'];
				$type = 0 === strpos( (string) $m['file_mime'], 'image/' ) ? 'image' : ( 0 === strpos( (string) $m['file_mime'], 'audio/' ) ? 'audio' : 'document' );
			}
		}
	}
	$body = (string) $m['body'];
	if ( 'bot' === $m['role'] ) {
		$body = flxcb_md_to_wa( $body );
		$meta = flxcb_decode( $m['meta'] );
		foreach ( (array) ( $meta['cards'] ?? array() ) as $c ) {
			$body .= "\n• " . $c['title'] . ( '' !== (string) ( $c['price'] ?? '' ) ? ' (' . $c['price'] . ')' : '' ) . ' ' . $c['url'];
		}
	}
	if ( 'bot' === $m['role'] && function_exists( 'flxc_bot_state' ) && function_exists( 'flxc_bot_save_state' ) ) {
		$st = flxc_bot_state( $chat );
		if ( empty( $st['ai'] ) ) {
			$st['ai'] = 1; // Flux Chat "Asistan" süzgeci
			flxc_bot_save_state( (int) $chat['id'], $st );
		}
	}
	return (int) flxc_insert_message(
		array(
			'chat_id'    => (int) $chat['id'],
			'conn'       => FLXCB_FC_CONN,
			'wa_id'      => 'cb' . (int) $m['id'],
			'direction'  => 'visitor' === $m['role'] ? 'in' : 'out',
			'type'       => $type,
			'body'       => $body,
			'media_path' => $path,
			'media_mime' => $path ? (string) $m['file_mime'] : '',
			'media_name' => $path ? (string) $m['file_name'] : '',
			'media_size' => $size,
			'status'     => 'visitor' === $m['role'] ? '' : 'sent',
			'user_id'    => 'agent' === $m['role'] ? (int) $m['user_id'] : 0,
			'source'     => 'visitor' === $m['role'] ? '' : ( 'bot' === $m['role'] ? 'bot' : 'agent' ),
			'ts'         => (int) $m['ts'],
		)
	);
}

/** Site sohbetini Flux Chat'te açar (yoksa) ve ilk açılışta geçmişi kopyalar. Flux Chat sohbetini döndürür. */
function flxcb_fc_attach( $conv ) {
	if ( ! flxcb_fc_ready() || ! $conv ) {
		return null;
	}
	if ( (int) $conv['flxc_chat'] ) {
		$chat = flxc_get_chat( (int) $conv['flxc_chat'] );
		if ( $chat ) {
			return $chat;
		}
	}
	$chat = flxc_ensure_chat(
		FLXCB_FC_CONN,
		flxcb_fc_jid( $conv ),
		array(
			'name'      => '' !== (string) $conv['name'] ? $conv['name'] : '',
			'push_name' => flxcb_conv_title( $conv ),
		)
	);
	if ( ! $chat || empty( $chat['id'] ) ) {
		return null;
	}
	flxcb_update_conversation( (int) $conv['id'], array( 'flxc_chat' => (int) $chat['id'] ) );
	foreach ( flxcb_messages( (int) $conv['id'], 0, 60 ) as $m ) {
		flxcb_fc_copy( $chat, $m );
	}
	return flxc_get_chat( (int) $chat['id'] );
}

/** Devir: sohbet Flux Chat'te açılır (yoksa), not düşülür ve ekip bildirilir. */
function flxcb_fc_push__lazy( $conv, $summary = '' ) {
	$chat = flxcb_fc_attach( $conv );
	if ( ! $chat ) {
		return 0;
	}
	$lines = array( __( 'A site chat is waiting for an agent.', 'flx-chatbot' ) );
	if ( '' !== (string) $conv['page_url'] ) {
		$lines[] = __( 'Page:', 'flx-chatbot' ) . ' ' . ( '' !== (string) $conv['page_title'] ? $conv['page_title'] . ' · ' : '' ) . $conv['page_url'];
	}
	if ( '' !== (string) $conv['email'] || '' !== (string) $conv['phone'] ) {
		$lines[] = __( 'Contact:', 'flx-chatbot' ) . ' ' . trim( $conv['email'] . ' ' . $conv['phone'] );
	}
	if ( '' !== trim( (string) $summary ) ) {
		$lines[] = __( 'Assistant note:', 'flx-chatbot' ) . ' ' . $summary;
	}
	if ( function_exists( 'flxc_system_message' ) ) {
		flxc_system_message( $chat, implode( "\n", $lines ) );
	}
	flxc_update_chat( (int) $chat['id'], array( 'status' => 'open' ) );
	$chat = flxc_get_chat( (int) $chat['id'] );
	do_action( 'flxc_bot_handoff', $chat, 'human' ); // ekip bildirimi (WhatsApp / grup), Flux Chat ayarına göre
	return (int) $chat['id'];
}

/* Yeni mesajlar Flux Chat'e de yazılır: tek gelen kutusunda ilk mesajdan, değilse devirden sonra. */
add_action(
	'flxcb_message_added',
	function ( $m ) {
		if ( ! $m || flxcb_fc_quiet() || (int) $m['ext_id'] || ! flxcb_fc_ready() ) {
			return;
		}
		$conv = flxcb_get_conversation( (int) $m['conv_id'] );
		if ( ! $conv ) {
			return;
		}
		if ( ! (int) $conv['flxc_chat'] ) {
			if ( flxcb_fc_unified() && 'visitor' === $m['role'] ) {
				flxcb_fc_attach( $conv ); // geçmişle birlikte bu mesaj da kopyalanır
			}
			return;
		}
		$chat = flxc_get_chat( (int) $conv['flxc_chat'] );
		if ( $chat ) {
			flxcb_fc_copy( $chat, $m );
		}
	}
);

/* Ziyaretçi yazarken Flux Chat'te "yazıyor…". */
add_action(
	'flxcb_visitor_typing',
	function ( $conv ) {
		if ( ! (int) $conv['flxc_chat'] || ! flxcb_fc_ready() ) {
			return;
		}
		if ( ! get_transient( 'flxc_typing_' . (int) $conv['flxc_chat'] ) ) {
			set_transient( 'flxc_typing_' . (int) $conv['flxc_chat'], 1, 12 );
			flxc_update_chat( (int) $conv['flxc_chat'], array() );
		}
	}
);

/* Ziyaretçi temsilci mesajını görünce Flux Chat'te çift mavi tik. */
add_action(
	'flxcb_visitor_read',
	function ( $conv, $from, $to ) {
		if ( ! (int) $conv['flxc_chat'] || ! flxcb_fc_ready() || ! function_exists( 'flxc_find_message_by_wa' ) ) {
			return;
		}
		global $wpdb;
		$ids = $wpdb->get_col( $wpdb->prepare( 'SELECT id FROM ' . flxcb_table( 'messages' ) . " WHERE conv_id = %d AND role IN ('agent','bot') AND id > %d AND id <= %d ORDER BY id DESC LIMIT 20", (int) $conv['id'], (int) $from, (int) $to ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		foreach ( $ids as $id ) {
			$fm = flxc_find_message_by_wa( FLXCB_FC_CONN, 'cb' . (int) $id );
			if ( $fm && 'read' !== $fm['status'] && 'out' === $fm['direction'] ) {
				flxc_update_message( (int) $fm['id'], array( 'status' => 'read' ) );
			}
		}
	},
	10,
	3
);

/** Temsilci Flux Chat'te sohbeti kapattıysa site sohbeti de kapanır. */
function flxcb_fc_sync_status( $conv ) {
	if ( ! $conv || ! (int) $conv['flxc_chat'] || ! flxcb_fc_ready() || ! in_array( $conv['status'], array( 'agent', 'queued', 'offline' ), true ) ) {
		return $conv;
	}
	$chat = flxc_get_chat( (int) $conv['flxc_chat'] );
	if ( $chat && 'closed' === $chat['status'] ) {
		flxcb_close( $conv, 'agent' );
		return flxcb_get_conversation( (int) $conv['id'] );
	}
	return $conv;
}

/**
 * Flux Chat'in Evolution v2 isteklerini site sohbetine çevirir.
 */
add_filter(
	'flxc_virtual_request',
	function ( $pre, $conn, $method, $path, $body ) {
		if ( FLXCB_FC_CONN !== $conn ) {
			return $pre;
		}
		$body = is_array( $body ) ? $body : array();
		$ok   = function ( $json = array() ) {
			return array( 'ok' => true, 'code' => 200, 'json' => $json, 'body' => '', 'error' => '' );
		};
		$fail = function ( $msg ) {
			return array( 'ok' => false, 'code' => 400, 'json' => null, 'body' => '', 'error' => $msg );
		};
		$route = preg_replace( '#/\{instance\}.*$#', '', (string) $path );

		if ( '/chat/markMessageAsRead' === $route ) {
			$max  = 0;
			$conv = null;
			foreach ( (array) ( $body['readMessages'] ?? array() ) as $r ) {
				$conv = $conv ? $conv : flxcb_fc_conv_from_jid( $r['remoteJid'] ?? '' );
				if ( preg_match( '/^cb(\d+)$/', (string) ( $r['id'] ?? '' ), $mm ) ) {
					$max = max( $max, (int) $mm[1] );
				}
			}
			if ( $conv && $max > (int) $conv['agent_read'] ) {
				flxcb_update_conversation( (int) $conv['id'], array( 'agent_read' => $max, 'unread' => 0 ) );
			}
			return $ok();
		}
		if ( '/chat/fetchProfilePictureUrl' === $route ) {
			return $ok( array( 'profilePictureUrl' => '' ) );
		}
		if ( '/message/sendReaction' === $route ) {
			return $ok( array( 'key' => array( 'id' => '' ) ) );
		}

		$conv = flxcb_fc_conv_from_jid( (string) ( $body['number'] ?? '' ) );
		if ( ! $conv ) {
			// Ekip numarasına giden bildirim vb. bu kanaldan gönderilemez.
			return $fail( __( 'Site chat not found.', 'flx-chatbot' ) );
		}
		if ( '/chat/sendPresence' === $route ) {
			if ( in_array( (string) ( $body['presence'] ?? '' ), array( 'composing', 'recording' ), true ) ) {
				set_transient( 'flxcb_typing_a_' . (int) $conv['id'], 1, 8 );
			} else {
				delete_transient( 'flxcb_typing_a_' . (int) $conv['id'] );
			}
			return $ok();
		}
		if ( 'closed' === $conv['status'] ) {
			flxcb_update_conversation( (int) $conv['id'], array( 'status' => 'agent' ) );
			$conv['status'] = 'agent';
		}
		$user = get_current_user_id();
		$id   = 0;
		flxcb_fc_quiet( true );
		if ( '/message/sendText' === $route ) {
			$text = (string) ( $body['text'] ?? '' );
			$text = preg_replace( '/^\*[^*\n]{1,80}:\*\n/u', '', $text ); // Flux Chat temsilci imzası; pencerede ad zaten görünür.
			$id   = flxcb_agent_reply( $conv, $user, $text );
		} elseif ( '/message/sendMedia' === $route || '/message/sendWhatsAppAudio' === $route ) {
			$audio = '/message/sendWhatsAppAudio' === $route;
			$data  = (string) ( $audio ? ( $body['audio'] ?? '' ) : ( $body['media'] ?? '' ) );
			$mime  = $audio ? 'audio/ogg' : (string) ( $body['mimetype'] ?? 'application/octet-stream' );
			$name  = $audio ? 'audio.ogg' : (string) ( $body['fileName'] ?? '' );
			$bin   = preg_match( '#^https?://#', $data ) ? '' : base64_decode( preg_replace( '#^data:[^,]*,#', '', $data ), true );
			if ( ! $bin ) {
				flxcb_fc_quiet( false );
				return $fail( __( 'Could not read the file.', 'flx-chatbot' ) );
			}
			if ( '' === $name ) {
				$name = 'file.' . ( wp_get_default_extension_for_mime_type( $mime ) ?: 'bin' );
			}
			$file = flxcb_store_bytes( $bin, $mime, sanitize_file_name( $name ) );
			if ( is_wp_error( $file ) ) {
				flxcb_fc_quiet( false );
				return $fail( $file->get_error_message() );
			}
			$id = flxcb_agent_reply( $conv, $user, (string) ( $body['caption'] ?? '' ), $file );
		} else {
			flxcb_fc_quiet( false );
			return $fail( __( 'This action isn\'t available in site chats.', 'flx-chatbot' ) );
		}
		flxcb_fc_quiet( false );
		return $id ? $ok( array( 'key' => array( 'id' => 'cb' . (int) $id ) ) ) : $fail( __( 'Could not save the message.', 'flx-chatbot' ) );
	},
	10,
	5
);

/* Ziyaretçi adını/e-postasını verince Flux Chat'teki sohbet adı da güncellenir. */
add_action(
	'flxcb_contact_changed',
	function ( $id ) {
		$conv = flxcb_get_conversation( (int) $id );
		if ( ! $conv || ! (int) $conv['flxc_chat'] || ! flxcb_fc_ready() || ! function_exists( 'flxc_update_chat' ) ) {
			return;
		}
		$upd = array( 'push_name' => flxcb_conv_title( $conv ) );
		if ( '' !== (string) $conv['name'] ) {
			$upd['name'] = (string) $conv['name'];
		}
		flxc_update_chat( (int) $conv['flxc_chat'], $upd );
	}
);
