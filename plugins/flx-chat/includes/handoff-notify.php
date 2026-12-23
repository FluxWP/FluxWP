<?php
/**
 * Asistan sohbeti ekibe devredince panelde girilen numaralara WhatsApp bildirimi:
 * kişinin adı (biliniyorsa), telefonu, devir nedeni, son mesajları ve panel linki.
 * Bildirimin kendi yankısı yeni sohbet açmaz; bu numaralarla asistan konuşmaz.
 *
 * @flx-lazy flxc_bot_handoff
 * @flx-lazy-order 30
 * @package FLX_Cagri
 */

defined( 'ABSPATH' ) || exit;

/** Bildirim numaraları (yalnız rakamlar, ülke koduyla). */
function flxc_notify_numbers() {
	$out = array();
	foreach ( preg_split( '/[\s,;]+/', (string) flxc_setting( 'bot_notify_numbers' ) ) as $n ) {
		$n = flxc_normalize_phone( $n );
		if ( $n ) {
			$out[] = $n;
		}
	}
	return array_values( array_unique( $out ) );
}

function flxc_is_notify_number__lazy( $phone ) {
	return '' !== (string) $phone && in_array( (string) $phone, flxc_notify_numbers(), true );
}

/** Kişinin son gelen mesajları (en çok 3, son 24 saat), eskiden yeniye. */
function flxc_notify_last_messages( $chat_id ) {
	global $wpdb;
	$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT type, body, media_name, ts FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction = 'in' AND type NOT IN ('reaction','deleted') AND ts >= %d ORDER BY ts DESC, id DESC LIMIT 3", $chat_id, ( time() - DAY_IN_SECONDS ) * 1000 ), ARRAY_A ); // phpcs:ignore
	$out  = array();
	foreach ( array_reverse( (array) $rows ) as $m ) {
		$b = trim( (string) $m['body'] );
		if ( 'text' !== $m['type'] ) {
			$b = '[' . ( '' !== (string) $m['media_name'] ? $m['media_name'] : $m['type'] ) . ']' . ( '' !== $b ? ' ' . $b : '' );
		}
		if ( '' !== $b ) {
			$out[] = mb_strlen( $b ) > 300 ? mb_substr( $b, 0, 300 ) . '…' : $b;
		}
	}
	return $out;
}

function flxc_notify_text( $chat, $reason ) {
	$state = function_exists( 'flxc_bot_state' ) ? flxc_bot_state( $chat ) : array();
	$name  = '' !== (string) ( $state['full'] ?? '' ) ? $state['full'] : ( '' !== (string) ( $state['name'] ?? '' ) ? $state['name'] : ( '' !== (string) $chat['name'] ? $chat['name'] : (string) $chat['push_name'] ) );
	$why   = 'human' === $reason ? __( 'Contact asked for an agent', 'flx-chat' ) : ( '' !== (string) $reason ? $reason : '-' );
	$lines = array( '🔔 *' . __( 'The assistant handed a chat over to the team', 'flx-chat' ) . '*' );
	if ( '' !== trim( $name ) ) {
		$lines[] = __( 'Contact', 'flx-chat' ) . ': ' . $name;
	}
	$lines[] = __( 'Phone', 'flx-chat' ) . ': ' . ( '' !== (string) $chat['phone'] ? '+' . $chat['phone'] : __( 'Hidden number (WhatsApp)', 'flx-chat' ) );
	$lines[] = __( 'Reason', 'flx-chat' ) . ': ' . $why;
	$msgs    = flxc_notify_last_messages( $chat['id'] );
	if ( $msgs ) {
		$lines[] = '';
		$lines[] = __( 'Last messages', 'flx-chat' ) . ':';
		foreach ( $msgs as $m ) {
			$lines[] = '› ' . str_replace( "\n", ' ', $m );
		}
	}
	$lines[] = '';
	$lines[] = __( 'Please take over the chat', 'flx-chat' ) . ': ' . admin_url( 'admin.php?page=flx-chat&chat=' . (int) $chat['id'] );
	return (string) apply_filters( 'flxc_notify_text', implode( "\n", $lines ), $chat, $reason );
}

/** Gönderilen bildirimler: yankısı sohbet olarak kaydedilmesin (wa id ve metin özeti, 10 dk). */
function flxc_notify_remember__lazy( $wa_id, $text ) {
	$l   = get_option( 'flxc_notify_sent', array() );
	$l   = is_array( $l ) ? $l : array();
	$now = time();
	$l   = array_values(
		array_filter(
			$l,
			function ( $x ) use ( $now ) {
				return $now - (int) $x[2] < 600;
			}
		)
	);
	$l[] = array( (string) $wa_id, md5( trim( (string) $text ) ), $now );
	update_option( 'flxc_notify_sent', array_slice( $l, -100 ), false );
}

function flxc_notify_is_echo__lazy( $wa_id, $body ) {
	$l = get_option( 'flxc_notify_sent', array() );
	if ( ! is_array( $l ) || ! $l ) {
		return false;
	}
	$trim = trim( (string) $body );
	$h    = '' !== $trim ? md5( $trim ) : '';
	foreach ( $l as $x ) {
		if ( ( '' !== (string) $wa_id && (string) $x[0] === (string) $wa_id ) || ( '' !== $h && $x[1] === $h ) ) {
			return true;
		}
	}
	return false;
}

/** 1.55.4: Evolution ayrıntısız "[object Object]" dönerse okunur bir sebep yazar. */
function flxc_notify_error( array $r ) {
	$e = (string) ( $r['error'] ?? '' );
	if ( '' === $e ) {
		return 'HTTP ' . (int) ( $r['code'] ?? 0 );
	}
	if ( false !== strpos( $e, '[object Object]' ) ) {
		/* translators: %d: HTTP status */
		return sprintf( __( 'WhatsApp rejected the message without details (HTTP %d). Check that the connected number is still in the group.', 'flx-chat' ), (int) ( $r['code'] ?? 0 ) );
	}
	return $e;
}

function flxc_notify_handoff( $chat, $reason ) {
	if ( empty( $chat['id'] ) ) {
		return;
	}
	// Aynı sohbet için 5 dakikada bir bildirim yeter.
	$lock = 'flxc_notify_' . (int) $chat['id'];
	if ( get_transient( $lock ) ) {
		return;
	}
	$fresh = flxc_get_chat( $chat['id'] );
	$chat  = $fresh ? $fresh : $chat;
	if ( flxc_notify_team( $chat, flxc_notify_text( $chat, $reason ) ) ) {
		set_transient( $lock, 1, 5 * MINUTE_IN_SECONDS );
	}
}

/**
 * 1.74.0: ekip bildirimini gönderir (panelde seçili grup, olmazsa bildirim numaraları); sonucu sohbete sistem satırı olarak yazar.
 * Devir bildirimi ve "ekibe not" (team_note) aynı yolu kullanır.
 *
 * @param array    $chat  Sohbet.
 * @param string   $text  Gidecek metin.
 * @param string[] $extra Bildirim numaralarına ek numaralar (ör. uygulama yeri sorumlusu); grup seçili olsa da tek tek gider.
 * @return bool En az bir alıcıya gitti mi.
 */
function flxc_notify_team( $chat, $text, array $extra = array() ) {
	$nums  = array_values( array_diff( flxc_notify_numbers(), array( (string) $chat['phone'] ) ) );
	$extra = array_values( array_diff( array_unique( array_filter( array_map( 'flxc_normalize_phone', $extra ) ) ), $nums, array( (string) $chat['phone'] ) ) );
	$group = function_exists( 'flxc_mirror_group' ) && flxc_setting( 'notify_to_group' ) ? flxc_mirror_group() : '';
	if ( ( ! $nums && ! $extra && '' === $group ) || empty( $chat['id'] ) ) {
		return false;
	}
	$sent = false;
	$ok   = array();
	$bad  = array();
	if ( '' !== $group ) {
		// Ekip grubu seçiliyse bildirim oraya gider, numaralar etiketlenir.
		$r = flxc_mirror_send_mentions( $chat['conn'], $text, $nums );
		if ( empty( $r['ok'] ) && $nums ) {
			// 1.55.4: Evolution grupta etiketli mesajı ara sıra 400 "[object Object]" ile reddediyor; etiketsiz bir kez daha dene.
			$r = flxc_mirror_send_mentions( $chat['conn'], $text, array() );
		}
		if ( ! empty( $r['ok'] ) ) {
			flxc_system_message( $chat, __( 'Notification sent to the team group.', 'flx-chat' ) );
			$sent = true;
			$nums = array(); // grupta etiketlendiler
		} else {
			/* translators: %s: error */
			flxc_system_message( $chat, sprintf( __( 'Could not send the notification to the team group: %s', 'flx-chat' ), flxc_notify_error( $r ) ) );
		}
		// Grup olmadıysa numaralara tek tek gönder.
	}
	foreach ( array_merge( $nums, $extra ) as $n ) {
		flxc_notify_remember( '', $text );
		// Site sohbeti gibi sanal kanallarda bildirim ilk WhatsApp hattından gider.
		$r = flxc_evo_send_text( flxc_is_virtual_conn( $chat['conn'] ) ? flxc_mirror_conn( '' ) : $chat['conn'], $n, $text, null, false );
		if ( empty( $r['ok'] ) ) {
			$bad[] = '+' . $n . ' (' . flxc_notify_error( $r ) . ')';
			continue;
		}
		flxc_notify_remember( (string) ( $r['json']['key']['id'] ?? '' ), $text );
		$ok[] = '+' . $n;
	}
	if ( $ok ) {
		$sent = true;
		/* translators: %s: phone numbers */
		flxc_system_message( $chat, sprintf( __( 'WhatsApp notification sent to the team: %s', 'flx-chat' ), implode( ', ', $ok ) ) );
	}
	if ( $bad ) {
		/* translators: %s: phone numbers and errors */
		flxc_system_message( $chat, sprintf( __( 'Team notification could not be sent: %s', 'flx-chat' ), implode( ', ', $bad ) ) );
	}
	return $sent;
}

/**
 * 1.74.0 (Ahmet): "ekibe not". Asistan sohbeti devretmeden ekibe bilgi verir (ör. "kurbanlarım bugün yapılsın mı?",
 * "videolar ne zaman gelir?"). Kişiye güven veren cevabı asistan kendisi yazar, sohbet asistanda kalır.
 * Eklentiler `flxc_team_note_numbers` ile ilgili kişiyi (ör. kaydın uygulama yeri sorumlusu) ekler.
 */
function flxc_notify_team_note__lazy( $chat, array $state, $note ) {
	if ( empty( $chat['id'] ) ) {
		return array( 'sent' => false, 'to' => array() );
	}
	$fresh = flxc_get_chat( $chat['id'] );
	$chat  = $fresh ? $fresh : $chat;
	$name  = '' !== (string) ( $state['full'] ?? '' ) ? $state['full'] : ( '' !== (string) ( $state['name'] ?? '' ) ? $state['name'] : ( '' !== (string) $chat['name'] ? $chat['name'] : (string) $chat['push_name'] ) );
	/**
	 * Ek alıcılar: [ [ 'phone' => '90…', 'label' => 'Afrika Uygulama Merkezi' ], … ].
	 *
	 * @param array  $to    Ek alıcılar.
	 * @param array  $chat  Sohbet.
	 * @param array  $state Asistan durumu.
	 * @param string $note  Not.
	 */
	$to     = (array) apply_filters( 'flxc_team_note_numbers', array(), $chat, $state, $note );
	$extra  = array();
	$labels = array();
	foreach ( $to as $t ) {
		$p = is_array( $t ) ? flxc_normalize_phone( (string) ( $t['phone'] ?? '' ) ) : '';
		if ( $p ) {
			$extra[]  = $p;
			$labels[] = trim( (string) ( $t['label'] ?? '' ) );
		}
	}
	$lines = array( 'ℹ️ *' . __( 'Note from the assistant', 'flx-chat' ) . '*' );
	if ( '' !== trim( $name ) ) {
		$lines[] = __( 'Contact', 'flx-chat' ) . ': ' . $name;
	}
	$lines[] = __( 'Phone', 'flx-chat' ) . ': ' . ( '' !== (string) $chat['phone'] ? '+' . $chat['phone'] : __( 'Hidden number (WhatsApp)', 'flx-chat' ) );
	$lines[] = __( 'Note', 'flx-chat' ) . ': ' . $note;
	$extra_t = (string) apply_filters( 'flxc_team_note_extra', '', $chat, $state, $note );
	if ( '' !== trim( $extra_t ) ) {
		$lines[] = trim( $extra_t );
	}
	$msgs = flxc_notify_last_messages( $chat['id'] );
	if ( $msgs ) {
		$lines[] = '';
		$lines[] = __( 'Last messages', 'flx-chat' ) . ':';
		foreach ( $msgs as $m ) {
			$lines[] = '› ' . str_replace( "\n", ' ', $m );
		}
	}
	$lines[] = '';
	$lines[] = __( 'The assistant keeps the chat. Reply here if needed', 'flx-chat' ) . ': ' . admin_url( 'admin.php?page=flx-chat&chat=' . (int) $chat['id'] );
	$text    = (string) apply_filters( 'flxc_team_note_text', implode( "\n", $lines ), $chat, $state, $note );
	/* translators: %s: note */
	flxc_system_message( $chat, sprintf( __( 'The assistant left a note for the team: %s', 'flx-chat' ), $note ) );
	$sent = flxc_notify_team( $chat, $text, $extra );
	do_action( 'flxc_bot_team_note', $chat, $note, $state, $sent );
	return array( 'sent' => $sent, 'to' => array_values( array_filter( $labels ) ) );
}
add_action( 'flxc_bot_handoff', 'flxc_notify_handoff', 20, 2 );
