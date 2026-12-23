<?php
/**
 * 1.56.0: asistanın ajan döngüsü ayarları.
 *
 * - Düşünme seviyesi rol başına (bağışçı, personel, eklentilerin eklediği roller) ve kişi başına (numara) seçilir.
 * - Bir turdaki adım sayısını sabit 5 değil süre bütçesi belirler; yalnız yüksek bir emniyet tavanı ve döngü koruması var.
 *   Süre dolarsa iş yarıda bırakılmaz: kişiye "devam ediyorum" gider, kalan iş arka planda yeni bir turla sürer.
 * - Her turun izi (düşünme özeti, araç + girdi + sonuç, süre, token) jobs kaydına yazılır; silinmez.
 * - Kişi bazında "iz mesajı" açıksa tur izi ayrı bir WhatsApp mesajıyla gider. Model bu mesajları görmez.
 * - Asistanın onay bekleyen mesajına 👍 / ✅ tepkisi onay, 👎 / ❌ vazgeç sayılır.
 *
 * @flx-lazy
 * @package FLX_Cagri
 */

defined( 'ABSPATH' ) || exit;

/* ---------- Düşünme seviyesi ---------- */

/** @return array seviye => etiket ('' = kapalı) */
function flxc_bot_think_levels__lazy() {
	return array(
		''       => __( 'Off', 'flx-chat' ),
		'low'    => __( 'Low', 'flx-chat' ),
		'medium' => __( 'Medium', 'flx-chat' ),
		'high'   => __( 'High', 'flx-chat' ),
	);
}

/**
 * Asistanın tanıdığı roller. Eklentiler kendi rollerini ekler (ör. kurban mesulü, uygulama yeri).
 *
 * @return array anahtar => etiket
 */
function flxc_bot_roles__lazy() {
	return (array) apply_filters(
		'flxc_bot_roles',
		array(
			'donor' => __( 'Donor', 'flx-chat' ),
			'staff' => __( 'Staff', 'flx-chat' ),
		)
	);
}

/** Sohbetteki kişinin rolü: personel tanınıyorsa staff, değilse donor; eklentiler değiştirebilir. */
function flxc_bot_role__lazy( $chat, array $state = array() ) {
	$roles = flxc_bot_roles();
	$role  = 'donor';
	if ( empty( $chat['id'] ) && ! empty( $state['sim_role'] ) && isset( $roles[ (string) $state['sim_role'] ] ) ) {
		$role = (string) $state['sim_role'];
	} elseif ( function_exists( 'flxc_staff_identity' ) && flxc_staff_identity( $chat, $state ) ) {
		$role = 'staff';
	}
	$role = (string) apply_filters( 'flxc_bot_role', $role, $chat, $state );
	return isset( $roles[ $role ] ) ? $role : 'donor';
}

/**
 * Kişi bazında kurallar (Ayarlar › Asistan): numara, düşünme seviyesi ('role' = rol varsayılanı), iz mesajı.
 *
 * @return array[] { phone, think, trace }
 */
function flxc_bot_person_rules() {
	$out = array();
	foreach ( (array) flxc_setting( 'bot_person_rules' ) as $r ) {
		$p = preg_replace( '/\D+/', '', (string) ( $r['phone'] ?? '' ) );
		if ( '' === $p ) {
			continue;
		}
		$t     = (string) ( $r['think'] ?? 'role' );
		$out[] = array(
			'phone' => $p,
			'think' => 'role' === $t || isset( flxc_bot_think_levels()[ $t ] ) ? $t : 'role',
			'trace' => ! empty( $r['trace'] ) ? 1 : 0,
		);
	}
	return $out;
}

/** Sohbetin kişi kuralı ya da null. Numara sondan karşılaştırılır (ülke kodu yazılmasa da eşleşsin). */
function flxc_bot_person_rule( $chat, array $state = array() ) {
	$phones = array( (string) ( $chat['phone'] ?? '' ) );
	if ( function_exists( 'flxc_jid_phone' ) ) {
		$phones[] = (string) flxc_jid_phone( (string) ( $chat['jid'] ?? '' ) );
	}
	if ( function_exists( 'flxc_staff_phone' ) ) {
		$phones[] = (string) flxc_staff_phone( $chat, $state );
	}
	$phones = array_filter( array_unique( array_map( 'flxc_bot_phone_tail', $phones ) ) );
	if ( ! $phones ) {
		return null;
	}
	foreach ( flxc_bot_person_rules() as $r ) {
		if ( in_array( flxc_bot_phone_tail( $r['phone'] ), $phones, true ) ) {
			return $r;
		}
	}
	return null;
}

/** Numaranın son 10 hanesi (eşleştirme için). */
function flxc_bot_phone_tail__lazy( $p ) {
	$p = preg_replace( '/\D+/', '', (string) $p );
	return strlen( $p ) > 10 ? substr( $p, -10 ) : $p;
}

/**
 * Bu sohbette kullanılacak düşünme seviyesi ('' = kapalı). Kişi kuralı rol varsayılanını ezer.
 * Test sohbetinde $state['think'] (kişi sekmesindeki seçim) önce gelir.
 */
function flxc_bot_think_level__lazy( $chat, array $state = array() ) {
	$levels = flxc_bot_think_levels();
	if ( isset( $state['think'] ) && 'role' !== $state['think'] && isset( $levels[ (string) $state['think'] ] ) ) {
		return (string) $state['think'];
	}
	$rule = empty( $state['sandbox'] ) ? flxc_bot_person_rule( $chat, $state ) : null;
	if ( $rule && 'role' !== $rule['think'] ) {
		return $rule['think'];
	}
	$map  = (array) flxc_setting( 'bot_think' );
	$role = flxc_bot_role( $chat, $state );
	$lvl  = (string) ( $map[ $role ] ?? 'low' );
	return isset( $levels[ $lvl ] ) ? $lvl : 'low';
}

/** İstek seçeneklerine düşünmeyi ekler; düşünme cevap sınırını yediği için sınır seviyeye göre büyür. */
function flxc_bot_think_opts__lazy( array $opts, $level ) {
	if ( '' === (string) $level ) {
		return $opts;
	}
	$opts['thinking']   = true;
	$opts['effort']     = (string) $level;
	$extra              = array( 'low' => 1500, 'medium' => 3500, 'high' => 7000 );
	$opts['max_tokens'] = (int) ( $opts['max_tokens'] ?? 1500 ) + (int) ( $extra[ $level ] ?? 1500 );
	return $opts;
}

/* ---------- Adım sınırı ve döngü koruması ---------- */

/** Bir turdaki en çok model isteği (emniyet tavanı; asıl sınır süre bütçesi). */
function flxc_bot_max_steps__lazy() {
	return max( 5, min( 100, (int) flxc_setting( 'bot_max_steps' ) ) );
}

/**
 * Aynı aracın aynı girdiyle tekrar tekrar çağrılması (döngü). Üçüncü aynı çağrıda true döner.
 */
function flxc_bot_loop_hit__lazy( array &$ctx, $name, array $args ) {
	$sig = md5( $name . '|' . wp_json_encode( $args ) );
	$ctx['loop'][ $sig ] = (int) ( $ctx['loop'][ $sig ] ?? 0 ) + 1;
	return $ctx['loop'][ $sig ] >= 3;
}

/* ---------- Süre dolunca arka planda devam ---------- */

/** Arka planda kaç kez üst üste devam edilebilir (sonsuz döngü olmasın). */
function flxc_bot_cont_max() {
	return (int) apply_filters( 'flxc_bot_cont_max', 3 );
}

/**
 * Süre doldu ama araçlar çalıştı: yapılanların özeti duruma yazılır, kişiye kısa not gider, iş sıraya girer.
 * Sonraki tur bu özeti sistem notu olarak görür ve kaldığı yerden sürer.
 *
 * @return bool devam planlandı mı
 */
function flxc_bot_cont_plan__lazy( $chat, array &$ctx ) {
	if ( ! empty( $ctx['sandbox'] ) || empty( $ctx['log'] ) || empty( $chat['id'] ) ) {
		return false;
	}
	$state = flxc_bot_state( flxc_get_chat( (int) $chat['id'] ) );
	$n     = (int) ( $state['cont']['n'] ?? 0 );
	if ( $n >= flxc_bot_cont_max() ) {
		return false;
	}
	$done = array();
	foreach ( array_slice( (array) $ctx['log'], -12 ) as $l ) {
		$done[] = $l['tool'] . ' ' . flxc_bot_trace_clip( wp_json_encode( $l['args'], JSON_UNESCAPED_UNICODE ), 160 ) . ' → ' . flxc_bot_trace_clip( wp_json_encode( $l['result'], JSON_UNESCAPED_UNICODE ), 400 );
	}
	$state['cont'] = array(
		'n'    => $n + 1,
		'at'   => time(),
		'done' => mb_substr( implode( "\n", $done ), 0, 4000 ),
	);
	flxc_bot_save_state( (int) $chat['id'], $state );
	$ctx['cont']    = 1;
	$ctx['after'][] = flxc_bot_cont_text();
	return true;
}

function flxc_bot_cont_text() {
	return __( 'This is taking a little longer, I\'m continuing and will write as soon as it\'s done.', 'flx-chat' );
}

/** Devam turu için modele giden not ('' = devam yok). */
function flxc_bot_cont_note__lazy( array $state ) {
	if ( empty( $state['cont']['done'] ) ) {
		return '';
	}
	return '[Sistem notu, kişi yazmadı: önceki tur süre dolduğu için yarıda kaldı. O turda çalışan araçlar ve sonuçları:' . "\n" . $state['cont']['done'] . "\n" . 'Aynı araçları gereksiz yere tekrar çağırma; kalan işi tamamla ve kişiye sonucu yaz. Kişiye "devam ediyorum" zaten yazıldı.]';
}

/** Devam işini sıraya koyar; sıradaki iş yeni bir istekte başlar. */
function flxc_bot_cont_queue( $chat_id ) {
	global $wpdb;
	$t = flxc_table( 'jobs' );
	if ( ! $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $t WHERE kind = 'reply' AND chat_id = %d AND status = 'queued' LIMIT 1", $chat_id ) ) ) { // phpcs:ignore
		$wpdb->insert(
			$t,
			array(
				'kind'       => 'reply',
				'chat_id'    => (int) $chat_id,
				'status'     => 'queued',
				'created_at' => time(),
				'note'       => 'cont',
			)
		);
	}
	// Başlatma, bu turun kilidi kalktıktan sonra flxc_bot_run'ın sonunda olur (sırada cevap var → pompa).
}

/* ---------- Tur izi ---------- */

function flxc_bot_trace_clip( $s, $n ) {
	$s = trim( preg_replace( '/\s+/u', ' ', (string) $s ) );
	return mb_strlen( $s ) > $n ? mb_substr( $s, 0, $n - 1 ) . '…' : $s;
}

/** Kart numarası, IBAN, şifre/kod gibi alanlar izde görünmez. */
function flxc_bot_trace_mask( $s ) {
	$s = (string) $s;
	if ( function_exists( 'flxai_mask_text' ) ) {
		return flxai_mask_text( $s );
	}
	$s = preg_replace( '/\b(?:\d[ -]?){13,19}\b/', '•••• ••••', $s );
	$s = preg_replace( '/\bTR\d{2}[\d ]{10,30}\b/i', 'TR•• ••••', $s );
	return preg_replace( '/("(?:password|pass|sifre|şifre|code|kod|otp|token|secret)"\s*:\s*)"[^"]*"/iu', '$1"•••"', $s );
}

/** Bir model isteğini ve çağırdığı araçları ize ekler. */
function flxc_bot_trace_step__lazy( array &$ctx, array $r, $ms, array $calls ) {
	$u      = (array) ( $r['_usage'] ?? array() );
	$step   = array(
		'ms'    => (int) $ms,
		'model' => (string) ( $u['model'] ?? '' ),
		'in'    => (int) ( $u['in'] ?? 0 ),
		'out'   => (int) ( $u['out'] ?? 0 ),
		'cost'  => (float) ( $u['cost'] ?? 0 ),
		'think' => flxc_bot_trace_mask( mb_substr( trim( (string) ( $r['_thinking'] ?? '' ) ), 0, 3000 ) ),
		'text'  => flxc_bot_trace_mask( mb_substr( trim( (string) ( $r['content'] ?? '' ) ), 0, 2000 ) ),
		'tools' => array(),
	);
	foreach ( $calls as $c ) {
		$step['tools'][] = array(
			'name' => (string) ( $c['function']['name'] ?? '' ),
			'args' => flxc_bot_trace_mask( mb_substr( (string) ( $c['function']['arguments'] ?? '' ), 0, 2000 ) ),
		);
	}
	$ctx['trace'][] = $step;
}

/** Son adımdaki aracın sonucunu ve süresini izine yazar. */
function flxc_bot_trace_result__lazy( array &$ctx, $name, $res, $ms ) {
	$k = count( (array) ( $ctx['trace'] ?? array() ) ) - 1;
	if ( $k < 0 ) {
		return;
	}
	foreach ( $ctx['trace'][ $k ]['tools'] as $i => $t ) {
		if ( $t['name'] === $name && ! isset( $t['res'] ) ) {
			$ctx['trace'][ $k ]['tools'][ $i ]['res'] = flxc_bot_trace_mask( mb_substr( wp_json_encode( $res, JSON_UNESCAPED_UNICODE ), 0, 3000 ) );
			$ctx['trace'][ $k ]['tools'][ $i ]['ms']  = (int) $ms;
			return;
		}
	}
}

/** İzi jobs kaydına yazar (sıkıştırılmış JSON). */
function flxc_bot_trace_save( $job_id, array $trace, array $extra = array() ) {
	if ( ! $job_id || ! $trace ) {
		return;
	}
	global $wpdb;
	$json = wp_json_encode( array( 'v' => 1, 'steps' => $trace ) + $extra, JSON_UNESCAPED_UNICODE );
	$data = function_exists( 'gzcompress' ) ? 'z:' . base64_encode( gzcompress( $json, 6 ) ) : $json; // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions
	$wpdb->update( flxc_table( 'jobs' ), array( 'trace' => $data ), array( 'id' => (int) $job_id ) );
}

/** @return array|null { v, steps[] } */
function flxc_bot_trace_get__lazy( $job_id ) {
	global $wpdb;
	$raw = (string) $wpdb->get_var( $wpdb->prepare( 'SELECT trace FROM ' . flxc_table( 'jobs' ) . ' WHERE id = %d', (int) $job_id ) ); // phpcs:ignore
	if ( '' === $raw ) {
		return null;
	}
	if ( 0 === strpos( $raw, 'z:' ) && function_exists( 'gzuncompress' ) ) {
		$raw = (string) gzuncompress( base64_decode( substr( $raw, 2 ) ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions
	}
	$d = json_decode( $raw, true );
	return is_array( $d ) ? $d : null;
}

/** İzin WhatsApp'a giden kısa metni (tek bakışta okunur). */
function flxc_bot_trace_text__lazy( array $trace, $job_id = 0, array $extra = array() ) {
	$ms    = 0;
	$cost  = 0.0;
	$in    = 0;
	$out   = 0;
	$tools = 0;
	foreach ( $trace as $s ) {
		$ms   += (int) $s['ms'];
		$cost += (float) $s['cost'];
		$in   += (int) $s['in'];
		$out  += (int) $s['out'];
		foreach ( (array) $s['tools'] as $t ) {
			$ms += (int) ( $t['ms'] ?? 0 );
			$tools++;
		}
	}
	$head = '🔍 *' . __( 'TRACE', 'flx-chat' ) . '*'
		. ( $job_id ? ' · #' . (int) $job_id : '' )
		/* translators: %d: number of model requests */
		. ' · ' . sprintf( __( 'Steps: %d', 'flx-chat' ), count( $trace ) )
		. ' · ' . number_format_i18n( $ms / 1000, 1 ) . ' ' . __( 's', 'flx-chat' )
		. ( $cost > 0 ? ' · $' . number_format( $cost, 4 ) : '' );
	$lines = array( $head );
	if ( ! empty( $extra['think_level'] ) ) {
		/* translators: %s: thinking level */
		$lines[] = sprintf( __( 'Thinking: %s', 'flx-chat' ), flxc_bot_think_levels()[ $extra['think_level'] ] ?? $extra['think_level'] );
	}
	$k = 0;
	foreach ( $trace as $s ) {
		if ( '' !== $s['think'] ) {
			$lines[] = '💭 ' . flxc_bot_trace_clip( $s['think'], 500 );
		}
		foreach ( (array) $s['tools'] as $t ) {
			$k++;
			$lines[] = $k . ') ' . $t['name'] . ' ' . flxc_bot_trace_clip( $t['args'], 180 )
				. ( isset( $t['res'] ) ? ' → ' . flxc_bot_trace_clip( $t['res'], 220 ) : '' )
				. ( isset( $t['ms'] ) ? ' · ' . number_format_i18n( $t['ms'] / 1000, 1 ) . ' ' . __( 's', 'flx-chat' ) : '' );
		}
	}
	if ( ! $tools && 1 === count( $trace ) && '' === $trace[0]['think'] ) {
		$lines[] = __( 'No tools called.', 'flx-chat' );
	}
	$lines[] = '↑ ' . number_format_i18n( $in ) . ' · ↓ ' . number_format_i18n( $out ) . ' token';
	// 1.89.2: girişin dağılımı (talimat, araç tanımları, geçmiş, araç sonuçları…).
	if ( ! empty( $extra['ctx'] ) && function_exists( 'flxc_bot_ctx_line' ) ) {
		$lines[] = '📊 ' . __( 'Context', 'flx-chat' ) . ': ' . flxc_bot_ctx_line( $extra['ctx'] );
	}
	if ( ! empty( $extra['loop'] ) ) {
		$lines[] = '⚠ ' . __( 'A repeated tool call was stopped.', 'flx-chat' );
	}
	if ( ! empty( $extra['cont'] ) ) {
		$lines[] = '⏩ ' . __( 'Time ran out; continuing in the background.', 'flx-chat' );
	}
	return mb_substr( implode( "\n", $lines ), 0, 3800 );
}

/** Kişi kuralında iz açıksa izi ayrı mesaj olarak gönderir (source = trace; model bu mesajları görmez). */
function flxc_bot_trace_send( $chat, array $trace, $job_id = 0, array $extra = array() ) {
	if ( ! $trace || ! $chat ) {
		return;
	}
	$rule = flxc_bot_person_rule( $chat, flxc_bot_state( $chat ) );
	if ( ! $rule || empty( $rule['trace'] ) ) {
		return;
	}
	flxc_send(
		$chat,
		array(
			'type'    => 'text',
			'body'    => flxc_bot_trace_text( $trace, $job_id, $extra ),
			'source'  => 'trace',
			'user_id' => 0,
			'preview' => false,
		)
	);
}

/** Asistan geçmişine ve kapanış kontrollerine girmeyen kaynaklar. */
function flxc_bot_hidden_sources__lazy() {
	return (array) apply_filters( 'flxc_bot_hidden_sources', array( 'trace' ) );
}

/* ---------- Tepkiyle onay ---------- */

/** @return string 'yes' | 'no' | '' */
function flxc_bot_reaction_kind( $emoji ) {
	$e = preg_replace( '/[\x{1F3FB}-\x{1F3FF}\x{FE0F}]/u', '', (string) $emoji ); // ten rengi ve varyasyon seçicisi
	if ( in_array( $e, (array) apply_filters( 'flxc_bot_reaction_yes', array( '👍', '✅', '❤', '👌', '🤲' ) ), true ) ) {
		return 'yes';
	}
	if ( in_array( $e, (array) apply_filters( 'flxc_bot_reaction_no', array( '👎', '❌' ) ), true ) ) {
		return 'no';
	}
	return '';
}

/** Mesaj onay bekliyor mu (soru, onay isteği, numaralı seçenek). */
function flxc_bot_awaits_answer( $body ) {
	$b = mb_strtolower( (string) $body );
	return false !== strpos( $b, '?' ) || false !== strpos( $b, '👍' ) || (bool) preg_match( '/onay|evet|kaydet|confirm|approve|\b1\)/u', $b );
}

/**
 * Kişi asistanın SON mesajına (onay bekleyen) tepki bıraktı: tepki gelen mesaj gibi kaydedilir (tip reaction,
 * sohbet listesinde görünmez) ve asistan turu başlar. Eski ya da onay beklemeyen mesaja tepki yok sayılır.
 *
 * @return bool tur başlatıldı mı
 */
function flxc_bot_reaction_in__lazy( $conn_id, $target_wa, $emoji ) {
	if ( ! flxc_setting( 'bot_reaction_confirm' ) || '' === flxc_bot_reaction_kind( $emoji ) ) {
		return false;
	}
	$t = flxc_find_message_by_wa( $conn_id, $target_wa );
	if ( ! $t || 'out' !== $t['direction'] || 'bot' !== $t['source'] ) {
		return false;
	}
	if ( (int) $t['ts'] < ( time() - HOUR_IN_SECONDS * max( 1, (int) apply_filters( 'flxc_bot_reaction_hours', 24 ) ) ) * 1000 ) {
		return false;
	}
	$chat = flxc_get_chat( (int) $t['chat_id'] );
	if ( ! $chat || 'on' !== flxc_bot_chat_status( $chat ) || ! flxc_bot_awaits_answer( $t['body'] ) ) {
		return false;
	}
	global $wpdb;
	$mt = flxc_table( 'messages' );
	// Son asistan mesajı bu olmalı ve kişi ondan sonra yazmamış olmalı (yazdıysa cevap zaten o mesajla gelir).
	$last_bot = (int) $wpdb->get_var( $wpdb->prepare( "SELECT MAX(id) FROM $mt WHERE chat_id = %d AND direction = 'out' AND source = 'bot'", (int) $chat['id'] ) ); // phpcs:ignore
	$after_in = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $mt WHERE chat_id = %d AND direction = 'in' AND id > %d", (int) $chat['id'], (int) $t['id'] ) ); // phpcs:ignore
	if ( $last_bot !== (int) $t['id'] || $after_in ) {
		return false;
	}
	flxc_insert_message(
		array(
			'chat_id'     => (int) $chat['id'],
			'conn'        => $chat['conn'],
			'direction'   => 'in',
			'type'        => 'reaction',
			'body'        => (string) $emoji,
			'source'      => 'reaction',
			'meta'        => array( 'target' => (int) $t['id'] ),
			'skip_unread' => true,
		),
		$chat
	);
	flxc_bot_queue( (int) $chat['id'] );
	return true;
}

/**
 * Son kişi mesajından sonra gelen tepki için modele giden not ('' = yok).
 */
function flxc_bot_reaction_note__lazy( $chat_id ) {
	global $wpdb;
	$mt = flxc_table( 'messages' );
	$r  = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $mt WHERE chat_id = %d AND direction = 'in' AND type = 'reaction' ORDER BY id DESC LIMIT 1", (int) $chat_id ), ARRAY_A ); // phpcs:ignore
	if ( ! $r ) {
		return '';
	}
	$newer = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $mt WHERE chat_id = %d AND id > %d AND ( ( direction = 'in' AND type <> 'reaction' ) OR ( direction = 'out' AND source = 'bot' ) )", (int) $chat_id, (int) $r['id'] ) ); // phpcs:ignore
	if ( $newer ) {
		return '';
	}
	$meta = flxc_decode( $r['meta'] );
	$tm   = ! empty( $meta['target'] ) ? flxc_get_message( (int) $meta['target'] ) : null;
	$kind = flxc_bot_reaction_kind( $r['body'] );
	$what = 'yes' === $kind ? 'ONAY / EVET' : 'HAYIR / VAZGEÇ';
	return '[Sistem notu: kişi asistanın son mesajına ' . $r['body'] . ' tepkisi bıraktı, bunu ' . $what . ' olarak say ve ona göre devam et. Tepki bırakılan mesaj: «' . flxc_bot_trace_clip( $tm ? (string) $tm['body'] : '', 300 ) . '»]';
}

/**
 * Tur bittikten sonra (cevaplar gitti): iz jobs kaydına yazılır, kişi kuralında iz açıksa iz mesajı gider,
 * süre dolduysa devam işi sıraya girer, devam bittiyse işaret kalkar.
 */
function flxc_bot_after_turn__lazy( $chat_id, $job ) {
	$trace = (array) ( $GLOBALS['flxc_bot_turn_trace'] ?? array() );
	$extra = (array) ( $GLOBALS['flxc_bot_turn_extra'] ?? array() );
	try {
		flxc_bot_trace_save( $job, $trace, $extra );
		$chat = flxc_get_chat( (int) $chat_id );
		if ( ! $chat ) {
			return;
		}
		flxc_bot_trace_send( $chat, $trace, $job, $extra );
		if ( ! empty( $extra['cont'] ) ) {
			flxc_bot_cont_queue( (int) $chat_id );
			return;
		}
		$st = flxc_bot_state( flxc_get_chat( (int) $chat_id ) );
		if ( ! empty( $st['cont'] ) ) {
			unset( $st['cont'] );
			flxc_bot_save_state( (int) $chat_id, $st );
		}
	} catch ( Throwable $e ) {
		// İz yazılamadı diye tur bozulmasın.
		unset( $e );
	} finally {
		$GLOBALS['flxc_bot_turn_trace'] = array();
		$GLOBALS['flxc_bot_turn_extra'] = array();
	}
}

/**
 * "905321234567, medium, trace" satırlarını kurallara çevirir.
 *
 * @return array[]
 */
function flxc_bot_person_rules_parse( $text ) {
	$out    = array();
	$levels = flxc_bot_think_levels();
	foreach ( preg_split( '/\r\n|\r|\n/', (string) $text ) as $line ) {
		$parts = array_values(
			array_filter(
				array_map( 'trim', (array) preg_split( '/[,;|\t]+/', $line ) ),
				function ( $x ) {
					return '' !== $x;
				}
			)
		);
		if ( ! $parts ) {
			continue;
		}
		$phone = preg_replace( '/\D+/', '', $parts[0] );
		if ( strlen( $phone ) < 7 ) {
			continue;
		}
		$think = 'role';
		$trace = 0;
		foreach ( array_slice( $parts, 1 ) as $p ) {
			$p = mb_strtolower( $p );
			if ( in_array( $p, array( 'trace', 'iz', 'debug' ), true ) ) {
				$trace = 1;
			} elseif ( in_array( $p, array( 'off', 'kapalı', 'kapali', 'none' ), true ) ) {
				$think = '';
			} elseif ( in_array( $p, array( 'role', 'rol', 'default' ), true ) ) {
				$think = 'role';
			} else {
				$map = array( 'düşük' => 'low', 'dusuk' => 'low', 'orta' => 'medium', 'yüksek' => 'high', 'yuksek' => 'high' );
				$p   = $map[ $p ] ?? $p;
				if ( isset( $levels[ $p ] ) ) {
					$think = $p;
				}
			}
		}
		$out[ $phone ] = array( 'phone' => $phone, 'think' => $think, 'trace' => $trace );
	}
	return array_values( array_slice( $out, 0, 50 ) );
}

/** Kuralların ayar kutusundaki metni. */
function flxc_bot_person_rules_text() {
	$lines = array();
	foreach ( flxc_bot_person_rules() as $r ) {
		$lines[] = $r['phone'] . ', ' . ( '' === $r['think'] ? 'off' : $r['think'] ) . ( $r['trace'] ? ', trace' : '' );
	}
	return implode( "\n", $lines );
}

/* ---------- 1.57.0: Test sohbeti kişi sekmeleri (ortak sandbox) ---------- */

/**
 * Test sohbetinde başka birine (bağışçı, personel, uygulama yeri…) giden mesaj. Gönderilmez; tur cevabında
 * "outbox" olarak döner, test ekranı alıcının numarasıyla eşleşen sekmeye koyar (yoksa yeni sekme açar).
 * Diğer eklentiler sandbox dalında flxc_send yerine bunu çağırır.
 *
 * @param array        $state sandbox durumu (referans)
 * @param string       $to    alıcı numarası
 * @param string       $name  alıcının adı (yeni sekme etiketi)
 * @param string|array $texts mesaj(lar)
 * @param string       $kind  kaynak (araç adı ya da otomasyon anahtarı)
 */
function flxc_bot_sandbox_out__lazy( array &$state, $to, $name, $texts, $kind = '', $role = '' ) {
	$box = (array) ( $state['outbox'] ?? array() );
	foreach ( (array) $texts as $t ) {
		$t = trim( (string) $t );
		if ( '' === $t ) {
			continue;
		}
		$item = array(
			'to'   => flxc_bot_phone_tail( (string) $to ),
			'name' => mb_substr( sanitize_text_field( (string) $name ), 0, 80 ),
			'text' => mb_substr( $t, 0, 4000 ),
			'kind' => sanitize_key( (string) $kind ),
		);
		if ( '' !== (string) $role ) {
			$item['role'] = sanitize_key( (string) $role );
		}
		$box[] = $item;
	}
	$state['outbox'] = array_slice( $box, -50 );
}

/** Sekmeler arasında ortak tutulan sandbox anahtarları (kayıtlar herkesin gördüğü "veritabanı"). */
function flxc_bot_sandbox_shared_keys__lazy() {
	return array_values( array_unique( array_map( 'sanitize_key', (array) apply_filters( 'flxc_bot_sandbox_shared_keys', array( 'tdons', 'rc_seen', 'clock' ) ) ) ) );
}

/** Sandbox saati: gerçek saat + ileri sarılan süre (state['clock'], saniye). Gerçek hatta time(). */
function flxc_bot_sandbox_now( array $state = array() ) {
	return time() + max( 0, (int) ( $state['clock'] ?? 0 ) );
}
