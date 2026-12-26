<?php
/**
 * Bağış asistanı: gelen WhatsApp mesajlarına yapay zekâ ile cevap verir, bağış talebini toplar,
 * özet + onaydan sonra Flux Donate'ta bekleyen kayıt açar ve ödeme bilgisini ayrı mesajlarla gönderir.
 *
 * Akış kuralları sistem metninde; fiyat listesi, kayıt ve ödeme mesajları sunucuda üretilir
 * (model fiyat veya IBAN uydurmasın diye).
 *
 * @flx-lazy flxc_message_received, flxc_auto_reply_text, flxc_message_sent, flxc_message_from_phone, rest_api_init
 * @flx-lazy-order 23
 * @package FLX_Cagri
 */

defined( 'ABSPATH' ) || exit;

function flxc_bot_enabled__lazy( $reset = false ) {
	static $on = null;
	if ( null === $on || $reset ) {
		// Sunacak açık ve fiyatlı bağış türü yoksa asistan hiç konuşmaya başlamaz.
		$on = (bool) flxc_setting( 'bot_enabled' ) && flxc_ai_ready() && '' === flxc_ai_types_problem();
	}
	return $on;
}

/** Test modunda asistanın konuştuğu numaralar (yalnız rakamlar, ülke koduyla). */
function flxc_bot_test_numbers() {
	$out = array();
	foreach ( preg_split( '/[\s,;]+/', (string) flxc_setting( 'bot_test_numbers' ) ) as $n ) {
		$n = flxc_normalize_phone( $n );
		if ( $n ) {
			$out[] = $n;
		}
	}
	return array_values( array_unique( $out ) );
}

function flxc_bot_state__lazy( $chat ) {
	$meta = flxc_decode( $chat['meta'] ?? '' );
	$b    = isset( $meta['bot'] ) && is_array( $meta['bot'] ) ? $meta['bot'] : array();
	return wp_parse_args(
		$b,
		array(
			'off'      => 0,     // temsilci bu sohbette kapattı
			'until'    => 0,     // temsilci yazdı, bu zamana kadar sus
			'day'      => '',
			'n'        => 0,     // bugünkü cevap sayısı
			'name'     => '',    // hitap (ör. Ahmet Bey, Patron)
			'full'     => '',    // ad soyad (bağış kaydı ve sertifika için)
			'no_name'  => 0,
			'email'    => '',
			'order'    => null,  // {type, option, qty, amount, benef:[{name,phone,email}]}
			'donation' => 0,
			'last_in'  => 0,     // en son işlenen gelen mesaj id
			'ai'       => 0,     // asistan bu sohbette en az bir kez yazdı (AI filtresi)
			'closed'   => 0,     // 1.42.0: sohbet tamamlandı işareti (zaman); kişi yeni bir şey yazınca silinir
			'cur'      => '',    // 1.55.0: kişinin seçtiği para birimi (TRY/USD/EUR); boşsa dile göre
		)
	);
}

function flxc_bot_save_state__lazy( $chat_id, array $state ) {
	$fresh = flxc_get_chat( $chat_id );
	if ( ! $fresh ) {
		return;
	}
	$meta = flxc_decode( $fresh['meta'] );
	$cur  = isset( $meta['bot'] ) && is_array( $meta['bot'] ) ? $meta['bot'] : array();
	// 1.81.0: asistan turu durumu bellekte tutar ve sonunda yazar. Tur sürerken temsilci yazdıysa (sustur) ya da
	// panelden asistan açılıp kapatıldıysa, turun eski kopyası bu kontrol alanlarını geri yazmasın (lost update).
	if ( (float) ( $cur['ctl_at'] ?? 0 ) > (float) ( $state['ctl_at'] ?? 0 ) ) {
		foreach ( flxc_bot_ctl_keys() as $k ) {
			if ( array_key_exists( $k, $cur ) ) {
				$state[ $k ] = $cur[ $k ];
			} else {
				unset( $state[ $k ] );
			}
		}
	}
	$meta['bot'] = $state;
	flxc_update_chat( $chat_id, array( 'meta' => flxc_json( $meta ) ) );
}

/** 1.81.0: insan / panel kararıyla değişen alanlar; tur kaydı bunları ezmez (flxc_bot_save_state). */
function flxc_bot_ctl_keys() {
	return array( 'off', 'until', 'ctl_at', 'pause_by' );
}

/**
 * Kontrol alanını değiştiren yer çağırır: bu yazım, öncesinde okunmuş tüm kopyalardan yeni sayılır.
 *
 * @param array<mixed> $state
 * @return array<mixed>
 */
function flxc_bot_ctl__lazy( array $state ): array {
	$state['ctl_at'] = microtime( true );
	return $state;
}

/** 1.81.0: temsilci yazınca asistanın susacağı süre (dk). Her temsilci mesajı süreyi yeniden başlatır. */
function flxc_bot_pause_minutes() {
	return max( 1, min( 43200, (int) flxc_setting( 'bot_pause_minutes' ) ) );
}

/** Sohbet için asistan durumu: on | paused | off | '' (asistan kapalı ya da kapsam dışı). */
function flxc_bot_chat_status__lazy( $chat ) {
	$group = flxc_is_group_jid( $chat['jid'] );
	if ( ! flxc_bot_enabled() || flxc_is_virtual_conn( $chat['conn'] ) || ( $group && ! flxc_bot_group( $chat['jid'] ) ) ) {
		return ''; // 1.37.0: site sohbetinde kanalın kendi asistanı var. 1.81.0: grupta yalnız ayarlı gruplar.
	}
	$b = flxc_bot_state( $chat );
	if ( $b['off'] ) {
		return 'off';
	}
	if ( $b['until'] > time() ) {
		return 'paused';
	}
	return $group || flxc_bot_in_scope( $chat ) ? 'on' : '';
}

function flxc_bot_in_scope( $chat ) {
	if ( function_exists( 'flxc_is_notify_number' ) && flxc_is_notify_number( $chat['phone'] ?? '' ) ) {
		return false; // Devir bildirimi alan ekip numaraları.
	}
	if ( function_exists( 'flxc_chat_blocked' ) && flxc_chat_blocked( $chat ) ) {
		return false; // Kara liste: asistan bu kişiyle hiç konuşmaz.
	}
	if ( flxc_setting( 'bot_test_only' ) ) {
		$num = (string) ( $chat['phone'] ?? '' );
		if ( '' === $num && function_exists( 'flxc_staff_linked_identity' ) ) {
			$linked = flxc_staff_linked_identity( $chat );
			if ( is_array( $linked ) && ! empty( $linked['phone'] ) ) {
				$num = flxc_normalize_phone( (string) $linked['phone'] );
			}
		}
		return '' !== $num && in_array( $num, flxc_bot_test_numbers(), true );
	}
	switch ( (string) flxc_setting( 'bot_scope' ) ) {
		case 'all':
			return true;
		case 'away':
			return ! flxc_is_open_hours();
		default: // unassigned
			return 0 === (int) $chat['assigned_to'];
	}
}

/* ---------- Tetik: gelen mesaj → istek bittikten sonra cevap ---------- */

add_action( 'flxc_message_received', 'flxc_bot_on_message', 15, 2 );
function flxc_bot_on_message__lazy( $message_id, $chat ) {
	if ( 'on' !== flxc_bot_chat_status( $chat ) ) {
		return;
	}
	// 1.81.0: grupta yalnız asistana sorulan personel mesajı (g_ask) cevap turu başlatır.
	if ( flxc_is_group_jid( $chat['jid'] ) ) {
		$m = flxc_get_message( (int) $message_id );
		if ( ! $m || empty( flxc_decode( $m['meta'] )['g_ask'] ) ) {
			return;
		}
	}
	flxc_bot_queue( (int) $chat['id'] );
}

/* Asistan cevap verecekse karşılama / mesai dışı otomatik yanıtı gönderilmez. */
add_filter(
	'flxc_auto_reply_text',
	function ( $text, $chat ) {
		return 'on' === flxc_bot_chat_status( $chat ) ? '' : $text;
	},
	10,
	2
);

/* Temsilci yazınca (panelden ya da telefondan) asistan bu sohbette bir süre susar. */
add_action(
	'flxc_message_sent',
	function ( $id, $chat ) {
		$m = flxc_get_message( $id );
		if ( $m && 'out' === $m['direction'] && flxc_bot_is_human_source( (string) $m['source'] ) ) {
			flxc_bot_pause( (int) $chat['id'] );
		}
	},
	10,
	2
);
add_action(
	'flxc_message_from_phone',
	function ( $id, $chat ) {
		// 1.44.0: Flux Mail'in IPTAL / BAŞLA onayı telefondan görünse de temsilci mesajı değildir.
		if ( function_exists( 'flxc_optout_is_confirmation' ) && flxc_optout_is_confirmation( $id, $chat ) ) {
			return;
		}
		flxc_bot_pause( (int) $chat['id'] );
	},
	10,
	2
);

/**
 * 1.40.0: asistanı yalnız temsilcinin kendi yazdığı mesaj susturur (yazılan, hazır cevap, AI önerisi, kayıt mesajı).
 * Sertifika, bağış onayı, dosya, kod gibi sistem/eklenti gönderimleri asistanı kapatmaz; yeni kişiler asistan açık başlar.
 * Eski filtre flxc_bot_auto_sources hâlâ çalışır: oraya eklenen kaynak hiç susturmaz.
 */
function flxc_bot_is_human_source( $source ) {
	if ( in_array( $source, (array) apply_filters( 'flxc_bot_auto_sources', array( 'bot', 'auto', 'system', 'api' ) ), true ) ) {
		return false;
	}
	return in_array( $source, (array) apply_filters( 'flxc_bot_pause_sources', array( 'agent', 'quick', 'ai', 'record' ) ), true );
}

function flxc_bot_pause( $chat_id ) {
	if ( ! flxc_bot_enabled() ) {
		return;
	}
	$chat = flxc_get_chat( $chat_id );
	if ( ! $chat || flxc_is_group_jid( $chat['jid'] ) ) {
		return; // 1.81.0: grupta ekipten birinin yazması asistanı susturmaz (personel grubu, müşteri sohbeti değil).
	}
	$b          = flxc_bot_state( $chat );
	$until      = time() + flxc_bot_pause_minutes() * MINUTE_IN_SECONDS;
	// Devir / limit gibi daha uzun bir susma varsa kısaltılmaz.
	if ( (int) $b['until'] > $until && 'agent' !== ( $b['pause_by'] ?? '' ) ) {
		return;
	}
	$b['until']    = $until;
	$b['pause_by'] = 'agent';
	// Temsilcinin gördüğü (cevapladığı) mesajlar susma bitince asistan tarafından yeniden cevaplanmaz.
	$b['last_in'] = max( (int) $b['last_in'], flxc_bot_last_in_id( $chat_id ) );
	flxc_bot_save_state( $chat_id, flxc_bot_ctl( $b ) );
	flxc_bot_resume_watch( $chat_id, $until );
}

/**
 * 1.81.0 (Ahmet): temsilci sustuktan sonra asistan yeniden yazar. Susma bitince kişinin cevapsız kalan mesajı
 * varsa (temsilci cevaplamadıysa) asistan kendiliğinden cevaplar; izlenen sohbetler küçük bir listede tutulur.
 */
function flxc_bot_resume_watch( $chat_id, $until ) {
	$w = (array) get_option( 'flxc_bot_resume', array() );
	$w[ (int) $chat_id ] = (int) $until;
	if ( count( $w ) > 500 ) {
		asort( $w );
		$w = array_slice( $w, -500, null, true );
	}
	update_option( 'flxc_bot_resume', $w, false );
}

/** Süresi dolan susmalar: cevapsız gelen mesaj varsa cevap işi kuyruğa girer (jobs pump çağırır). */
function flxc_bot_resume_due__lazy() {
	$w = (array) get_option( 'flxc_bot_resume', array() );
	if ( ! $w ) {
		return 0;
	}
	$now = time();
	$n   = 0;
	$chg = false;
	foreach ( $w as $id => $until ) {
		if ( (int) $until > $now ) {
			continue;
		}
		unset( $w[ $id ] );
		$chg = true;
		if ( (int) $until < $now - DAY_IN_SECONDS ) {
			continue;
		}
		$chat = flxc_get_chat( (int) $id );
		if ( ! $chat || 'on' !== flxc_bot_chat_status( $chat ) ) {
			continue;
		}
		global $wpdb;
		$last = $wpdb->get_row( $wpdb->prepare( 'SELECT id, direction FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction IN ('in','out') ORDER BY id DESC LIMIT 1", (int) $id ), ARRAY_A ); // phpcs:ignore
		$st   = flxc_bot_state( $chat );
		if ( $last && 'in' === $last['direction'] && (int) $last['id'] > (int) $st['last_in'] && function_exists( 'flxc_jobs_reply_enqueue' ) ) {
			$n += flxc_jobs_reply_enqueue( (int) $id, 'resume' ) ? 1 : 0;
		}
	}
	if ( $chg ) {
		update_option( 'flxc_bot_resume', $w, false );
	}
	return $n;
}

/**
 * Webhook'a hemen cevap verilir; asistan isteğin geri kalanında (yanıt gönderildikten sonra) çalışır.
 * Böylece Evolution beklemez ve yeni bir PHP süreci açılmaz.
 */
function flxc_bot_queue__lazy( $chat_id ) {
	static $queue = array();
	if ( isset( $queue[ $chat_id ] ) ) {
		return;
	}
	$queue[ $chat_id ] = true;
	if ( 1 === count( $queue ) ) {
		register_shutdown_function(
			function () use ( &$queue ) {
				if ( function_exists( 'fastcgi_finish_request' ) ) {
					fastcgi_finish_request();
				} elseif ( function_exists( 'litespeed_finish_request' ) ) {
					litespeed_finish_request();
				}
				ignore_user_abort( true );
				if ( function_exists( 'set_time_limit' ) ) {
					@set_time_limit( 120 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
				}
				foreach ( array_keys( $queue ) as $id ) {
					// Yoğunlukta sıraya: aynı anda en fazla "workers_max" cevap yazılır, kalanı boşalan işçi alır.
					if ( function_exists( 'flxc_jobs_reply_queue' ) && flxc_jobs_reply_queue( $id ) ) {
						continue;
					}
					flxc_bot_run( $id );
				}
			}
		);
	}
}

/** Bir sohbet için asistanı çalıştırır (kilitli; yeni mesaj geldiyse bir tur daha). */
function flxc_bot_run__lazy( $chat_id ) {
	// 1.81.0: atomik kilit; aynı anda gelen webhook'lar (albüm, toplu iletme) aynı sohbete iki tur başlatamaz.
	$lock = 'bot_' . (int) $chat_id;
	if ( ! flxc_lock_acquire( $lock, flxc_bot_budget() + 20 ) ) {
		// Diğer tur bitince yeni mesajı da görür (last_in kontrolü). O tur öldüyse bekçi (jobs) yedek mesajı gönderir.
		if ( function_exists( 'flxc_jobs_maybe_pump' ) ) {
			flxc_jobs_maybe_pump();
		}
		return;
	}
	// Önceki tur bu sohbette yarıda öldüyse kaydı kapatılır; bu tur cevaplanmamış soruyu da görür ve cevaplar
	// (artık süre sınırı ve yedek mesaj var, aynı yerde takılmaz).
	global $wpdb;
	$wpdb->query( $wpdb->prepare( 'UPDATE ' . flxc_table( 'jobs' ) . " SET status = 'error', locked_until = 0, finished_at = %d, note = %s WHERE kind = 'reply' AND chat_id = %d AND status = 'running' AND locked_until < %d", time(), __( 'The job was interrupted.', 'flx-chat' ), $chat_id, time() ) ); // phpcs:ignore
	flxc_bot_guard();
	try {
		// 1.54.2: bu çalıştırmada işlenen en büyük gelen mesaj id'si. Sohbet kaydındaki durum turun içinde bir yerden eski
		// haliyle yeniden yazılırsa (last_in geri sarılırsa) aynı mesaj ikinci kez cevaplanmasın.
		$handled  = 0;
		$did_cont = false;
		// 1.72.0: kesilen turlar için ek tur hakkı; son turda kesme yok, kişi mutlaka cevap alır.
		$rounds = 3 + flxc_bot_interrupt_max();
		for ( $round = 0; $round < $rounds; $round++ ) {
			$GLOBALS['flxc_bot_no_interrupt'] = $round >= $rounds - 1;
			if ( $round ) {
				flxc_lock_refresh( $lock, flxc_bot_budget() + 20 );
				if ( function_exists( 'set_time_limit' ) ) {
					@set_time_limit( flxc_bot_budget() + 40 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
				}
			}
			$chat = flxc_get_chat( $chat_id );
			if ( ! $chat || 'on' !== flxc_bot_chat_status( $chat ) ) {
				break;
			}
			$last_in = flxc_bot_last_in_id( $chat_id );
			$state   = flxc_bot_state( $chat );
			if ( ! $last_in || $last_in <= max( $handled, (int) $state['last_in'] ) ) {
				// 1.56.0: önceki tur süre dolduğu için yarıda kaldıysa yeni mesaj olmadan bir kez devam edilir.
				if ( empty( $state['cont'] ) || $did_cont ) {
					break;
				}
				$did_cont = true;
				$last_in  = max( $last_in, (int) $state['last_in'] );
			}
			$handled = $last_in;
			$day = wp_date( 'Y-m-d' );
			if ( $state['day'] !== $day ) {
				$state['day'] = $day;
				$state['n']   = 0;
			}
			if ( $state['n'] >= flxc_bot_daily_limit( $chat, $state ) ) {
				// 1.12.0 (Ahmet): kişi sessiz kalmasın; "mesajınızı aldık" günde bir kez gider, sonra ekibe devredilir.
				$state['last_in'] = $last_in;
				if ( ( $state['lim'] ?? '' ) !== $day ) {
					$state['lim'] = $day;
					flxc_send(
						$chat,
						array(
							'type'    => 'text',
							'body'    => flxc_bot_tr_text( flxc_bot_limit_text(), $state ),
							'source'  => 'bot',
							'user_id' => 0,
						)
					);
				}
				flxc_bot_handoff( $chat, $state, __( 'Daily assistant reply limit reached.', 'flx-chat' ) );
				break;
			}
			// 1.84.0 (denetim B6): AI bütçesi bittiyse model çağrılmaz; "mesajınızı ilettik" gider, ekibe devredilir.
			if ( function_exists( 'flxc_ai_budget_exhausted' ) && flxc_ai_budget_exhausted() ) {
				$state['last_in'] = $last_in;
				if ( ( $state['lim'] ?? '' ) !== $day ) {
					$state['lim'] = $day;
					flxc_send( $chat, array( 'type' => 'text', 'body' => flxc_bot_tr_text( flxc_bot_limit_text(), $state ), 'source' => 'bot', 'user_id' => 0 ) );
				}
				flxc_bot_handoff( $chat, $state, __( 'AI spending limit reached.', 'flx-chat' ) );
				break;
			}
			$prev_in          = (int) $state['last_in'];
			$state['last_in'] = $last_in;
			flxc_bot_save_state( $chat_id, $state );
			$is_group = flxc_is_group_jid( $chat['jid'] ); // 1.81.0: grupta bağışçı kısa yolları yok.
			// 1.44.0: yalnız IPTAL / BAŞLA yazıldıysa asistan cevap yazmaz; onayı Flux Mail gönderir.
			if ( ! $is_group && function_exists( 'flxc_optout_only_commands' ) && flxc_optout_only_commands( $chat_id, $prev_in ) ) {
				continue;
			}
			// "Beni temsilciye bağla" diyene model beklemeden hemen cevap verilir, asistan bu sohbette kapanır.
			if ( ! $is_group && flxc_bot_wants_human( $chat_id, $prev_in ) ) {
				flxc_bot_human_now( $chat );
				break;
			}
			// 1.42.0: tamamlanmış sohbette yalnız teşekkür / veda geldiyse model çağrılmaz, mesaja tepki bırakılır.
			if ( ! $is_group && flxc_bot_close_fast( $chat, $prev_in ) ) {
				continue;
			}
			flxc_bot_busy( $chat_id, true );
			$GLOBALS['flxc_bot_turn_usage'] = array();
			$GLOBALS['flxc_bot_turn_error'] = '';
			$GLOBALS['flxc_bot_turn_trace'] = array();
			$GLOBALS['flxc_bot_turn_extra'] = array();
			$job = function_exists( 'flxc_job_start' ) ? flxc_job_start( 'reply', $chat_id, flxc_bot_budget() + 25 ) : 0;
			$GLOBALS['flxc_bot_inflight'] = (int) $chat_id;
			$GLOBALS['flxc_bot_turn_seen'] = 0;
			try {
				flxc_bot_turn( $chat );
			} catch ( Throwable $e ) {
				$GLOBALS['flxc_bot_turn_error'] = $e->getMessage();
				flxc_bot_fallback( flxc_get_chat( $chat_id ), $e->getMessage() );
			} finally {
				$GLOBALS['flxc_bot_inflight'] = 0;
				if ( $job ) {
					$err = (string) $GLOBALS['flxc_bot_turn_error'];
					flxc_job_finish( $job, '' === $err ? 'done' : 'error', $err, (array) $GLOBALS['flxc_bot_turn_usage'] );
				}
				flxc_bot_after_turn( $chat_id, $job );
			}
			// 1.89.2: tur, başladıktan sonra gelen mesajları da gördüyse (kart beklemesi: "1 kurban" → kart → "nafile")
			// onlar cevaplanmış sayılır. Eskiden bir tur daha açılıyor, aynı soru "sizi anlayamadım" diye ikinci kez gidiyordu.
			// Tur kesildiyse ya da cevap gitmeden yeni mesaj geldiyse o mesajın id'si daha büyüktür, yeni tur yine açılır.
			$tseen = (int) ( $GLOBALS['flxc_bot_turn_seen'] ?? 0 );
			if ( $tseen > $handled ) {
				$handled = $tseen;
				$fs      = flxc_get_chat( $chat_id );
				if ( $fs ) {
					$fst = flxc_bot_state( $fs );
					if ( (int) $fst['last_in'] < $tseen ) {
						$fst['last_in'] = $tseen;
						flxc_bot_save_state( $chat_id, $fst );
					}
				}
			}
		}
	} finally {
		flxc_bot_busy( $chat_id, false );
		flxc_lock_release( $lock );
	}
	// 1.81.0: tur "yeni mesaj yok" deyip kilidi bırakırken araya giren mesajın webhook'u kilidi dolu bulup dönmüş
	// olabilir; kilit bırakıldıktan sonra bir kez daha bakılır, kimse cevapsız kalmaz.
	static $again = 0;
	if ( $again < 2 ) {
		$fresh = flxc_get_chat( $chat_id );
		if ( $fresh && 'on' === flxc_bot_chat_status( $fresh ) && flxc_bot_last_in_id( $chat_id ) > (int) flxc_bot_state( $fresh )['last_in'] ) {
			++$again;
			flxc_bot_run( $chat_id );
			--$again;
			return;
		}
	}
	flxc_prepaid_match_number( (int) $chat_id ); // 3.4.0: numarası gizli kişi, WhatsApp doğrularsa numarasıyla eşleşir
	// Cevap bitti: sırada bekleyen kişi varsa hemen, yoksa bekleyen özetler başlar.
	if ( function_exists( 'flxc_jobs_has_queued_reply' ) && flxc_jobs_has_queued_reply() ) {
		flxc_jobs_pump( false );
	} elseif ( function_exists( 'flxc_jobs_maybe_pump' ) ) {
		flxc_jobs_maybe_pump();
	}
}

/** Bir cevap turunun en uzun süresi (sn). Paylaşımlı hostingde istek ~60 sn'de kesilebilir. */
function flxc_bot_budget() {
	$b   = max( 20, min( 110, (int) flxc_setting( 'bot_time_budget' ) ) );
	$lim = (int) ini_get( 'max_execution_time' );
	return $lim > 0 ? max( 15, min( $b, $lim - 10 ) ) : $b;
}

/** Bekleme mesajından önce kişinin mesajından itibaren en az beklenen süre (sn). */
function flxc_bot_fallback_wait() {
	return max( 0, min( 45, (int) flxc_setting( 'bot_fallback_wait' ) ) );
}

function flxc_bot_fallback_text() {
	$t = trim( (string) flxc_setting( 'bot_fallback_text' ) );
	return '' !== $t ? $t : __( 'We are sorry to keep you waiting. We will get back to you as soon as possible. Thank you for your understanding.', 'flx-chat' );
}

/**
 * Asistan cevap veremedi (yapay zekâ hatası, süre, beklenmeyen hata): kişi sessiz kalmasın.
 * Sistemden bağımsız yedek mesaj gider, ekibe haber verilir (30 dk'da bir). Asistan kapanmaz: kişi yeniden
 * yazınca asistan yine dener. Kişinin son mesajından sonra zaten bir cevap gittiyse yedek mesaj gitmez.
 */
function flxc_bot_fallback__lazy( $chat, $reason = '' ) {
	global $wpdb;
	if ( ! $chat || ( function_exists( 'flxc_chat_blocked' ) && flxc_chat_blocked( $chat ) ) ) {
		return false;
	}
	$mt   = flxc_table( 'messages' );
	$q    = $wpdb->prepare( "SELECT direction, ts FROM $mt WHERE chat_id = %d AND direction IN ('in','out') ORDER BY id DESC LIMIT 1", (int) $chat['id'] ); // phpcs:ignore
	$last = $wpdb->get_row( $q, ARRAY_A ); // phpcs:ignore
	if ( ! $last || 'in' !== $last['direction'] ) {
		return false;
	}
	// 1.9.0: kişinin mesajından bu kadar saniye geçmeden bekleme mesajı gitmez (anlık hata da olsa önce beklenir).
	$wait = flxc_bot_fallback_wait();
	$at   = min( time(), (int) floor( (int) $last['ts'] / 1000 ) );
	$left = $at + $wait - time();
	if ( $left > 0 ) {
		$cap = (int) ini_get( 'max_execution_time' );
		if ( $cap > 0 && function_exists( 'set_time_limit' ) ) {
			@set_time_limit( $left + 20 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		}
		$number = flxc_chat_number( $chat );
		while ( $left > 0 ) {
			if ( $number && function_exists( 'flxc_evo_typing' ) ) {
				flxc_evo_typing( $chat['conn'], $number, 20000 );
			}
			sleep( (int) min( 10, $left ) );
			$left = $at + $wait - time();
		}
		// Beklerken cevap gittiyse (temsilci ya da başka tur) yedek mesaj gitmez.
		$last = $wpdb->get_row( $q, ARRAY_A ); // phpcs:ignore
		if ( ! $last || 'in' !== $last['direction'] ) {
			return false;
		}
	}
	$state  = flxc_bot_state( $chat );
	$notify = (int) ( $state['fb_at'] ?? 0 ) < time() - 30 * MINUTE_IN_SECONDS;
	$state['fb_at'] = time();
	flxc_bot_save_state( $chat['id'], $state );
	if ( function_exists( 'flxc_evo_typing' ) ) {
		flxc_evo_typing( null, 'stop' );
	}
	flxc_send(
		$chat,
		array(
			'type'    => 'text',
			'body'    => flxc_bot_tr_text( flxc_bot_fallback_text(), $state, false ), // 1.52.0: AI hatasından sonra yalnız saklanan çeviri
			'source'  => 'bot',
			'user_id' => 0,
		)
	);
	flxc_bot_stat_add( array( 'fallbacks' => 1 ) );
	/* translators: %s: reason */
	$why   = sprintf( __( 'The assistant could not answer; a waiting message was sent to the person (%s).', 'flx-chat' ), '' !== $reason ? mb_substr( $reason, 0, 160 ) : '-' );
	$fresh = flxc_get_chat( $chat['id'] );
	flxc_system_message( $fresh, $why );
	flxc_update_chat( $chat['id'], array( 'unread' => max( 1, (int) $fresh['unread'] ), 'status' => 'open' ) );
	if ( $notify ) {
		do_action( 'flxc_bot_handoff', $fresh, $why );
	}
	return true;
}

/** İşlem ölümcül hatayla ya da süre aşımıyla biterse yarım kalan sohbete yedek mesaj. */
function flxc_bot_guard() {
	static $on = false;
	if ( $on ) {
		return;
	}
	$on = true;
	register_shutdown_function(
		function () {
			$id = (int) ( $GLOBALS['flxc_bot_inflight'] ?? 0 );
			$e  = error_get_last();
			if ( ! $id || ! $e || ! in_array( $e['type'], array( E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR ), true ) ) {
				return;
			}
			$GLOBALS['flxc_bot_inflight'] = 0;
			if ( function_exists( 'set_time_limit' ) ) {
				@set_time_limit( 20 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
			}
			flxc_lock_release( 'bot_' . $id );
			flxc_bot_busy( $id, false );
			flxc_bot_fallback( flxc_get_chat( $id ), $e['message'] );
		}
	);
}

/** Panelde "Asistan yazıyor…" göstergesi; sohbet satırı değişsin diye rev de artar. */
function flxc_bot_busy__lazy( $chat_id, $on ) {
	$key = 'flxc_bot_busy_' . $chat_id;
	if ( $on ) {
		set_transient( $key, time(), 150 );
	} elseif ( get_transient( $key ) ) {
		delete_transient( $key );
	} else {
		return;
	}
	flxc_update_chat( $chat_id, array() );
}

/** Temsilci isteğini anlatan ifadeler (ayardan değiştirilebilir). */
function flxc_bot_handoff_words_default() {
	return array_map( 'trim', explode( ',', __( 'agent, representative, live support, customer service, real person, a human, talk to a person, speak to a person, operator, turn off the ai, turn off the bot, stop the bot, call me, temsilci, yetkili, canlı destek, gerçek kişi, operatör', 'flx-chat' ) ) );
}

function flxc_bot_handoff_words__lazy() {
	$raw = trim( (string) flxc_setting( 'bot_handoff_words' ) );
	$out = array();
	if ( '' === $raw ) {
		$raw = implode( ',', flxc_bot_handoff_words_default() );
	}
	foreach ( preg_split( '/[,\n]+/', $raw ) as $w ) {
		$w = flxc_bot_lower( trim( $w ) );
		if ( '' !== $w ) {
			$out[] = $w;
		}
	}
	return $out;
}

function flxc_bot_lower__lazy( $s ) {
	return mb_strtolower( strtr( (string) $s, array( 'İ' => 'i', 'I' => 'ı' ) ), 'UTF-8' );
}

/**
 * Metinde temsilci isteği var mı? Çok kelimeli ifade ("bir insanla", "canlı destek") geçmesi yeter.
 * Tek kelime ("temsilci", "yetkili") ise yalnız kısa bir cümlede ya da istek bildiren bir sözle aynı cümlede
 * sayılır; "temsilciniz çok ilgiliydi" gibi övgüde devretmez, karar modele kalır.
 * @return string eşleşen ifade ya da ''
 */
function flxc_bot_keyword_hit__lazy( $text ) {
	$text = flxc_bot_lower( $text );
	$cue  = '/(bağla|bagla|görüş|gorus|konuş|konus|iste|ist[iı]yor|aktar|lazım|lazim|var m[ıi]|yok mu|ver[iı]r m|ulaş|ulas|arayın|arasın|bakabil|connect|talk|speak|want|need|please|lütfen|\?)/u';
	$sent = preg_split( '/[.!\n]+/u', $text );
	foreach ( flxc_bot_handoff_words() as $w ) {
		if ( false === mb_strpos( $text, $w ) ) {
			continue;
		}
		if ( false !== mb_strpos( $w, ' ' ) ) {
			return $w;
		}
		foreach ( $sent as $s ) {
			if ( false === mb_strpos( $s, $w ) ) {
				continue;
			}
			$words = preg_split( '/\s+/u', trim( $s ), -1, PREG_SPLIT_NO_EMPTY );
			if ( count( $words ) <= 4 || preg_match( $cue, $s ) ) {
				return $w;
			}
		}
	}
	return '';
}

/** Kişinin son yazdıkları temsilci istiyor mu? */
function flxc_bot_wants_human( $chat_id, $after_id ) {
	global $wpdb;
	$rows = $wpdb->get_col( $wpdb->prepare( 'SELECT body FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction = 'in' AND id > %d ORDER BY id DESC LIMIT 5", $chat_id, $after_id ) ); // phpcs:ignore
	$text = flxc_bot_lower( implode( "\n", $rows ) );
	if ( '' === trim( $text ) ) {
		return false;
	}
	return '' !== flxc_bot_keyword_hit( $text );
	return false;
}

function flxc_bot_human_now( $chat ) {
	flxc_bot_lang_turn( $chat );
	flxc_send(
		$chat,
		array(
			'type'    => 'text',
			'body'    => flxc_bot_tr_text( flxc_bot_handoff_text(), flxc_bot_state( $chat ) ),
			'source'  => 'bot',
			'user_id' => 0,
		)
	);
	$fresh        = flxc_get_chat( $chat['id'] );
	$state        = flxc_bot_state( $fresh );
	$state['off'] = 1;
	$state['ai']  = 1;
	flxc_bot_save_state( $chat['id'], flxc_bot_ctl( $state ) );
	flxc_update_chat( $chat['id'], array( 'unread' => max( 1, (int) $fresh['unread'] ), 'status' => 'open' ) );
	flxc_system_message( $fresh, __( 'The contact asked for an agent; the assistant was turned off in this chat.', 'flx-chat' ) );
	do_action( 'flxc_bot_handoff', $fresh, 'human' );
}

function flxc_bot_last_in_id__lazy( $chat_id ) {
	global $wpdb;
	if ( function_exists( 'flxc_bot_is_group_chat' ) && flxc_bot_is_group_chat( $chat_id ) ) {
		// 1.81.0: grupta yalnız asistana sorulan mesajlar "yeni girdi" sayılır; grup sohbeti turu tetiklemez/kesmez.
		return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT MAX(id) FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction = 'in' AND meta LIKE %s", $chat_id, '%"g_ask":1%' ) ); // phpcs:ignore
	}
	return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT MAX(id) FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction = 'in'", $chat_id ) );
}

/**
 * 1.72.0 (Ahmet): asistan cevap hazırlarken kişiden yeni mesaj / kart / dosya gelirse tur durur, hazırlanan
 * taslak gitmez ve yeni girdiyle birlikte baştan düşünülür (ajanlardaki gibi kesme). Yalnız geri alınabilir
 * araçlar (bilgi okuma, özet hazırlama) çalıştıysa kesilir; kayıt açan, mesaj gönderen bir araç çalıştıysa tur
 * biter ve yeni mesaj bir sonraki turda cevaplanır.
 *
 * @param string $name Araç adı.
 * @param array  $args Araç girdisi.
 */
function flxc_bot_tool_soft( $name, array $args = array() ) {
	$soft = array( 'donation_options', 'set_order', 'send_price_list', 'set_currency', 'my_records', 'payment_info', 'search_site', 'current_time', 'read_doc', 'read_chat', 'find_chats', 'memory', 'remember', 'search_history', 'save_details', 'reminder_list', 'staff_query', 'staff_file_read', 'staff_bulk', 'staff_my_donations', 'staff_report', 'edit_dua', 'staff_installments', 'staff_tools_open' );
	// Onay isteyen araçların onaysız (önizleme) çağrısı da geri alınabilir: yalnız özet / soru hazırlar.
	$ask  = array( 'staff_create_donation', 'cancel_donation', 'give_proxy', 'staff_proxy_taken', 'staff_send_certificate' );
	$ok   = in_array( $name, $soft, true ) || ( in_array( $name, $ask, true ) && empty( $args['confirmed'] ) );
	return (bool) apply_filters( 'flxc_bot_tool_soft', $ok, $name, $args );
}

/** Kesme beklemeden en çok kaç kez yeniden başlanır (bir çalıştırmada). */
function flxc_bot_interrupt_max() {
	return max( 0, (int) apply_filters( 'flxc_bot_interrupt_max', 3 ) );
}

/** Tur sürerken kişiden yeni girdi geldi ve tur güvenle kesilebilir mi. */
function flxc_bot_should_interrupt( $chat, array $ctx ) {
	if ( ! empty( $ctx['sandbox'] ) || empty( $ctx['seen'] ) || ! empty( $ctx['hard'] ) || ! empty( $ctx['handoff'] ) || ! empty( $ctx['optout'] ) || ! empty( $GLOBALS['flxc_bot_no_interrupt'] ) ) {
		return false;
	}
	return flxc_bot_last_in_id( (int) $chat['id'] ) > (int) $ctx['seen'];
}

/**
 * 1.72.0: kişi kartı tek başına geldiyse kişi genelde hemen ardından ne için olduğunu yazar ("ödeyecek kişi bu",
 * "bu da referans"). Asistan kısa bir süre bekler; o arada mesaj gelirse ikisini birlikte okur.
 */
function flxc_bot_card_wait( $chat ) {
	global $wpdb;
	$wait = max( 0, min( 20, (int) apply_filters( 'flxc_bot_card_wait', 8, $chat ) ) );
	if ( ! $wait ) {
		return;
	}
	$m = $wpdb->get_row( $wpdb->prepare( 'SELECT type, ts FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction = 'in' ORDER BY id DESC LIMIT 1", (int) $chat['id'] ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
	if ( ! $m || 'contact' !== $m['type'] ) {
		return;
	}
	$left = (int) floor( (int) $m['ts'] / 1000 ) + $wait - time();
	if ( $left > 0 ) {
		sleep( min( $wait, $left ) );
	}
}

/**
 * 1.89.2 (Ahmet): kişi tek başına (açıklamasız) bir kişi kartı gönderdi; kartın ne için olduğu sorulmaz.
 * a) Seçili bağışta "kimin adına" yazan ad kartın adıyla uyuşuyor ("Ömer Bey" ↔ "Ömer Ali Bellikli"): kart o kişinindir,
 *    set_order kartın adı ve numarasıyla yeniden çağrılır.
 * b) Henüz kimin adına yazılmadı ("1 kurban" → kart → "nafile"): kartın sahibi hem ödeyecek kişi (kayıtta ad yoksa)
 *    hem "kimin adına"dır; bilgi tamamsa set_order hemen çağrılır, özet ve onay gider.
 * Birden çok kart geldiyse, kartın yanında rol anlatan açıklama varsa ("bu da referans", "ödeyecek kişi bu") ya da
 * seçili bağışta başka bir ad yazıyorsa not eklenmez (model kurala göre karar verir). Personel sohbetinde yok.
 */
function flxc_bot_card_hint( array &$messages, array $state, $chat = null ) {
	if ( ! $messages || ( function_exists( 'flxc_bot_role' ) && 'staff' === flxc_bot_role( $chat, $state ) ) ) {
		return;
	}
	$i = count( $messages ) - 1;
	if ( 'user' !== ( $messages[ $i ]['role'] ?? '' ) || ! is_string( $messages[ $i ]['content'] ?? null ) ) {
		return;
	}
	$text = (string) $messages[ $i ]['content'];
	$re   = '/\[(?:Kişi kartı|Contact card|' . preg_quote( __( 'Contact card', 'flx-chat' ), '/' ) . ')\]\s*([^\n·,]+?)\s*(?:·\s*Tel:\s*([+\d][\d\s()-]{6,}))?(?=$|\n|,)/u';
	if ( 1 !== preg_match_all( $re, $text, $mm, PREG_SET_ORDER ) ) {
		return;
	}
	$rest = trim( preg_replace( $re, '', $text ) );
	// Kartın yanında rolünü anlatan söz varsa model okur ("bu da referans", "ödeyecek kişi bu", "annem adına").
	if ( preg_match( '/referans|ödeyecek|ödeyen|öder|iletişim|adına|için|benim|kendim|reference|pay|contact|behalf|\bfor\b/iu', $rest ) || mb_strlen( $rest, 'UTF-8' ) > 40 ) {
		return;
	}
	$card  = trim( $mm[0][1] );
	$phone = trim( (string) ( $mm[0][2] ?? '' ) );
	$first = static function ( $n ) {
		$w = preg_split( '/\s+/u', mb_strtolower( trim( (string) $n ), 'UTF-8' ) );
		return (string) ( $w[0] ?? '' );
	};
	$cf    = $first( $card );
	$o     = (array) ( $state['order'] ?? array() );
	$benef = array_filter( (array) ( $o['benef'] ?? array() ), static function ( $b ) {
		return '' !== trim( (string) ( $b['name'] ?? '' ) );
	} );
	$who   = 'name="' . $card . '"' . ( '' !== $phone ? ' ve phone="' . $phone . '"' : '' );
	if ( $benef ) {
		$hit = '';
		foreach ( $benef as $b ) {
			$bn = trim( (string) $b['name'] );
			// Aynı ilk ad ve bu kişinin numarası henüz yok.
			if ( '' !== $cf && $first( $bn ) === $cf && empty( $b['phone'] ) ) {
				$hit = $bn;
				break;
			}
		}
		if ( '' === $hit ) {
			return; // seçili bağışta başka biri yazıyor: belirsiz, model tek kısa soruyla sorar
		}
		$note = 'Bu kişi kartı seçili bağışta "' . $hit . '" adına yazılan kişinin kartıdır. Ödeyen mi referans mı diye SORMA: set_order\'ı aynı tür ve adetle, beneficiaries içinde ' . $who . ' olacak şekilde yeniden çağır; yeni özet ve onay mesajı gider.';
	} else {
		$payer = '' === trim( (string) ( $state['full'] ?? '' ) )
			? ' Kayıtta kişinin ad soyadı yok: önce save_details(full_name="' . $card . '") çağır, ödeyecek kişi de bu kişidir.'
			: '';
		$note = 'Bu kişi kartı açıklamasız geldi: kartın sahibi ' . $card . ' bu bağışın "kimin adına" kişisidir.' . $payer . ' "Kimin adına?", "Bu kişi adına mı?" gibi SORU SORMA. Tür, adet ve (kurbanda) niyet konuşmada belliyse hemen set_order\'ı beneficiaries içinde ' . $who . ' ile çağır; özet ve onay mesajı sistemden gider. Yalnız tür ya da adet hiç belli değilse onu tek kısa soruyla sor.';
	}
	$messages[ $i ]['content'] = $text . "\n\n(Sistem notu, kişi yazmadı: " . $note . ')';
}

/* ---------- Bir konuşma turu ---------- */

function flxc_bot_turn( $chat ) {
	$number  = flxc_chat_number( $chat );
	$typing  = 0.0;
	$keep_up = function () use ( $chat, $number, &$typing ) {
		// "Yazıyor…" göstergesi cevap gidene kadar açık kalsın (her istek ~20 sn sürer, 15 sn'de bir tazelenir).
		if ( $number && microtime( true ) - $typing > 15 ) {
			flxc_evo_typing( $chat['conn'], $number, 20000 );
			$typing = microtime( true );
		}
	};
	flxc_bot_card_wait( $chat ); // 1.72.0: yalnız kişi kartı geldiyse ardından gelecek açıklamayı kısa süre bekle
	$keep_up();
	flxc_bot_lang_turn( $chat ); // 1.52.0: kişinin dili (son gelen mesajlardan)
	$seen  = flxc_bot_last_in_id( $chat['id'] );
	// 1.89.2: kart beklemesinde gelen mesaj da bu turda okundu; flxc_bot_run onu ikinci kez cevaplamasın (çift mesaj).
	$GLOBALS['flxc_bot_turn_seen'] = (int) $seen;
	$ctx   = array(
		'after'    => array(), // asistan cevabından sonra gönderilecek sunucu mesajları
		'deadline' => time() + flxc_bot_budget(),
		'seen'     => $seen, // 1.72.0: bu turun gördüğü son gelen mesaj (sonra gelen girdi turu keser)
	);
	if ( flxc_bot_staff_voice_guard( $chat ) ) { // 1.87.0: personelin uzun sesi dinlenmez, AI çağrılmaz
		flxc_evo_typing( null, 'stop' );
		return;
	}
	flxc_bot_voice_turn( $chat ); // 1.26.0: sesli mesajlar metne çevrilir (uzunsa dinlenmedi diye işaretlenir)
	$rc    = flxc_bot_receipt_turn( $chat );
	if ( $rc ) {
		// Dekont geldi: model yerine ön kontrol sonucu söylenir. Asistan açık kalır (1.9.1), son onay için ekibe haber gider.
		$reply        = '';
		$ctx['after'] = $rc['texts'];
		$ctx['hard']  = 1; // dekont işlendi: kesilmez
		if ( ! empty( $rc['notify'] ) ) {
			$fresh = flxc_get_chat( $chat['id'] );
			flxc_update_chat( $chat['id'], array( 'unread' => max( 1, (int) $fresh['unread'] ), 'status' => 'open' ) );
			do_action( 'flxc_bot_handoff', $fresh, $rc['reason'] );
		}
	} else {
		$reply = flxc_bot_complete( flxc_bot_messages( $chat ), $chat, $ctx, $keep_up );
		// 1.9.0: geçici hata (ağ, 429, 5xx, boş cevap) hemen bekleme mesajına dönmez; araç çalışmadıysa ve süre varsa bir kez daha denenir.
		for ( $try = 0; $try < 2 && empty( $ctx['interrupted'] ) && ( is_wp_error( $reply ) || '' === trim( (string) $reply ) ) && empty( $ctx['stop'] ) && ! $ctx['after'] && ! $ctx['log'] && (int) $ctx['deadline'] - time() > 18; $try++ ) {
			if ( is_wp_error( $reply ) ) {
				$http = (int) ( $reply->get_error_data()['http'] ?? 0 );
				// Anahtar, model, bütçe (402/403) ya da istek hatası yeniden denemeyle düzelmez.
				if ( in_array( $reply->get_error_code(), array( 'flxc_bot_deadline', 'flxc_ai_key', 'flxc_ai_model' ), true ) || ( $http >= 400 && $http < 429 ) ) {
					break;
				}
			}
			sleep( 2 );
			$reply = flxc_bot_complete( flxc_bot_messages( $chat ), $chat, $ctx, $keep_up );
		}
		$GLOBALS['flxc_bot_turn_usage'] = (array) ( $ctx['usage'] ?? array() );
		$GLOBALS['flxc_bot_turn_error'] = is_wp_error( $reply ) ? $reply->get_error_message() : '';
		$GLOBALS['flxc_bot_turn_trace'] = (array) ( $ctx['trace'] ?? array() );
		$GLOBALS['flxc_bot_turn_extra'] = array_filter(
			array(
				'think_level' => (string) ( $ctx['think_level'] ?? '' ),
				'loop'        => ! empty( $ctx['loop_stop'] ) ? 1 : 0,
				'cont'        => ! empty( $ctx['cont'] ) ? 1 : 0,
				'interrupted' => ! empty( $ctx['interrupted'] ) ? 1 : 0,
				'error'       => is_wp_error( $reply ) ? $reply->get_error_message() : '',
				'ctx'         => function_exists( 'flxc_bot_ctx_breakdown' ) ? flxc_bot_ctx_breakdown( (array) ( $ctx['ctx_marks'] ?? array() ), (array) ( $ctx['usage'] ?? array() ) ) : null,
			)
		);
		flxc_bot_stat_add( is_wp_error( $reply ) ? array( 'errors' => 1 ) : array(), (array) ( $ctx['usage'] ?? array() ), (int) $chat['id'] );
		if ( ! empty( $ctx['interrupted'] ) ) {
			// 1.72.0: kişi yazmaya devam etti; taslak gitmez, flxc_bot_run yeni girdiyle birlikte turu baştan başlatır.
			return;
		}
	}
	if ( is_wp_error( $reply ) ) {
		flxc_evo_typing( null, 'stop' );
		flxc_system_message( $chat, __( 'The assistant could not reply: ', 'flx-chat' ) . $reply->get_error_message() );
		// Araç zaten mesaj hazırladıysa (ör. ödeme bilgileri) onlar gider; yoksa yedek mesaj.
		if ( ! $ctx['after'] ) {
			flxc_bot_fallback( flxc_get_chat( $chat['id'] ), $reply->get_error_message() );
			return;
		}
		$reply = '';
	}
	$reply = flxc_bot_final_reply( $reply, $ctx ); // devir / kara liste cümlesi sunucudan (ayardaki metin) gider, modelinki değil

	$fresh = flxc_get_chat( $chat['id'] );
	// Model düşünürken temsilci yazdıysa ya da asistanı kapattıysa hazırlanan cevap gitmez.
	if ( ! $fresh || ( empty( $ctx['handoff'] ) && empty( $ctx['optout'] ) && 'on' !== flxc_bot_chat_status( $fresh ) ) ) {
		flxc_evo_typing( null, 'stop' );
		if ( $fresh ) {
			flxc_system_message( $fresh, __( 'The assistant\'s prepared reply was not sent: an agent wrote in the chat.', 'flx-chat' ) );
		}
		return;
	}
	// Bu arada kişi yeni mesaj yazdıysa yeni mesajla birlikte baştan cevaplanır. 1.72.0: sunucu mesajları (özet, fiyat
	// listesi) yalnız geri alınabilir araçlardan geldiyse onlar da gitmez; kayıt açıldıysa (hard) gönderilir.
	if ( ( ! $ctx['after'] || empty( $ctx['hard'] ) ) && empty( $ctx['handoff'] ) && empty( $ctx['optout'] ) && empty( $GLOBALS['flxc_bot_no_interrupt'] ) && flxc_bot_last_in_id( $chat['id'] ) > $seen ) {
		return;
	}

	$sent = 0;
	// 1.24.0: ```widget görselleri metinden ayrılır, model metninden sonra resim olarak gider.
	$wg    = function_exists( 'flxc_widgets_split' ) ? flxc_widgets_split( $reply ) : array( 'text' => $reply, 'codes' => array() );
	$reply = $wg['text'];
	// Model "---" satırıyla birden fazla mesaj isteyebilir.
	$parts = '' === $reply ? array() : preg_split( '/\n\s*-{3,}\s*\n/', $reply );
	$imgs  = $wg['codes'] && flxc_widgets_on() ? array_fill( 0, count( $wg['codes'] ), null ) : array();
	// 1.52.0: sistemin hazır mesajları (fiyat listesi, ödeme, devir…) kişinin dilinde; modelin metni zaten öyle.
	$fst           = flxc_bot_state( $fresh );
	$ctx['before'] = flxc_bot_tr_out( (array) ( $ctx['before'] ?? array() ), $fst );
	$ctx['after']  = flxc_bot_tr_out( (array) $ctx['after'], $fst );
	$aft0 = count( (array) ( $ctx['before'] ?? array() ) ) + count( $parts ) + count( $imgs );
	foreach ( array_merge( (array) ( $ctx['before'] ?? array() ), $parts, $imgs, $ctx['after'] ) as $i => $text ) {
		// 1.74.0: özetin tablo görseli, özet metninden hemen önce.
		if ( ! empty( $ctx['summary_svg'] ) && isset( $ctx['summary_idx'] ) && $i - $aft0 === (int) $ctx['summary_idx'] ) {
			foreach ( (array) $ctx['summary_svg'] as $pi => $svg ) {
				if ( flxc_widget_send( $fresh, (string) $svg, $sent ? 1200 : 0, array( 'width' => 1200, 'name' => 'ozet-' . ( $pi + 1 ) . '.png' ) ) ) {
					$sent++;
				}
			}
		}
		if ( null === $text ) {
			$k = $i - count( (array) ( $ctx['before'] ?? array() ) ) - count( $parts );
			if ( flxc_widget_send( $fresh, $wg['codes'][ $k ], $sent ? 1200 : 0 ) ) {
				$sent++;
			}
			continue;
		}
		$text = trim( (string) $text );
		if ( '' === $text ) {
			continue;
		}
		flxc_send(
			$fresh,
			array(
				'type'    => 'text',
				'body'    => $text,
				'source'  => 'bot',
				'user_id' => 0,
				'allow_blocked' => ! empty( $ctx['optout'] ),
				'preview' => false === strpos( $text, '://' ) ? true : ! empty( $ctx['preview'] ),
				// İlk mesaj hemen gider (gösterge zaten açık); sonrakiler kısa bir "yazıyor…" ile, insan gibi.
				'delay'   => $sent ? (int) min( 2500, 700 + mb_strlen( $text ) * 12 ) : 0,
			)
		);
		$sent++;
	}
	foreach ( (array) ( $ctx['files'] ?? array() ) as $f ) {
		if ( ! is_array( $f ) || empty( $f['name'] ) ) {
			continue;
		}
		$tmp  = '';
		$path = ! empty( $f['path'] ) ? flxc_bot_file_path_ok( (string) $f['path'] ) : '';
		if ( '' === $path && ! empty( $f['data'] ) && preg_match( '/^data:[^;,]+(?:;[^;,]+)*;base64,(.+)$/s', (string) $f['data'], $dm ) ) {
			$bin = base64_decode( $dm[1], true );
			if ( false !== $bin && strlen( $bin ) <= 16 * MB_IN_BYTES ) {
				require_once ABSPATH . 'wp-admin/includes/file.php'; // wp_tempnam(): only the panel's own pages load it.
				$tmp = wp_tempnam( sanitize_file_name( (string) $f['name'] ) );
				if ( $tmp && false !== file_put_contents( $tmp, $bin ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions
					$path = $tmp;
				}
			}
		}
		if ( '' === $path ) {
			continue;
		}
		flxc_send(
			$fresh,
			array(
				'type'    => 'document',
				'body'    => (string) ( $f['caption'] ?? '' ),
				'file'    => $path,
				'mime'    => (string) ( $f['mime'] ?? 'application/octet-stream' ),
				'name'    => (string) $f['name'],
				'source'  => 'bot',
				'user_id' => 0,
				'delay'   => $sent ? 900 : 0,
			)
		);
		if ( '' !== $tmp && file_exists( $tmp ) ) {
			wp_delete_file( $tmp );
		}
		$sent++;
	}
	flxc_evo_typing( null, 'stop' );
	if ( ! $sent && empty( $ctx['stop'] ) && empty( $ctx['quiet_ok'] ) ) {
		// Model boş döndü: kişi "yazıyor…" görüp sessiz kalmasın. (1.42.0: tepki bırakıldıysa ya da sohbet
		// tamamlandı işaretlendiyse metinsiz tur bilinçlidir, bekleme mesajı gitmez.)
		flxc_bot_fallback( $fresh, __( 'the AI returned an empty answer', 'flx-chat' ) );
		return;
	}
	if ( $sent ) {
		flxc_bot_stat_add( array( 'turns' => 1 ) );
		$st       = flxc_bot_state( flxc_get_chat( $chat['id'] ) );
		$st['n']  = (int) $st['n'] + 1;
		$st['ai'] = 1;
		// 1.42.0: bu turda sohbet kapatılmadıysa (asistan yeni bir konuya cevap verdi) tamamlandı işareti kalkar.
		if ( empty( $ctx['closed'] ) ) {
			$st['closed'] = 0;
			unset( $st['closed_n'] );
		}
		flxc_bot_save_state( $chat['id'], $st );
	}
}

/**
 * Model + araç döngüsü. Gerçek sohbette ve Asistan › Test ekranında ($ctx['sandbox']) aynı çalışır.
 *
 * @return string|WP_Error son cevap metni
 */
function flxc_bot_complete__lazy( array $messages, $chat, array &$ctx, $tick = null ) {
	$st_now = ! empty( $ctx['sandbox'] ) ? (array) $ctx['sandbox']['state'] : flxc_bot_state( $chat );
	flxc_bot_card_hint( $messages, $st_now, $chat ); // 1.89.2: açıklamasız kişi kartı için soru sorulmaz
	// 1.84.0: personelin mesajı bir araç grubunun işine giriyorsa grup bu turdan önce açılır.
	if ( function_exists( 'flxc_staff_tg_auto' ) && empty( $ctx['only_tools'] ) ) {
		flxc_staff_tg_auto( $messages, $chat, $st_now, $ctx );
	}
	$tools  = flxc_bot_tools();
	if ( function_exists( 'flxc_staff_on' ) && flxc_staff_on() ) {
		// Personel numarası: yetkisine göre ek araçlar (staff.php).
		$tools = array_merge( $tools, flxc_staff_tools_for( $chat, $st_now ) );
	}
	$role  = function_exists( 'flxc_bot_role' ) ? flxc_bot_role( $chat, $st_now ) : 'donor';
	$tools = array_values( (array) apply_filters( 'flxc_bot_role_tools', $tools, $role, $chat, $st_now, 'flxc_bot_tool_def' ) );
	// 1.89.2: hatırlatıcı araçları ve bölümü yalnız gerektiğinde (reminders.php flxc_rem_needed).
	if ( function_exists( 'flxc_rem_needed' ) && flxc_rem_on() && empty( $ctx['only_tools'] ) && ! flxc_rem_needed( $messages, $chat, $st_now ) ) {
		$tools = array_values(
			array_filter(
				$tools,
				static function ( $t ) {
					return 0 !== strpos( (string) ( $t['function']['name'] ?? '' ), 'reminder_' );
				}
			)
		);
		if ( 'system' === ( $messages[0]['role'] ?? '' ) && is_string( $messages[0]['content'] ?? null ) ) {
			$messages[0]['content'] = preg_replace( '/## Hatırlatıcılar\n.*?(?=\n\n## |$)/su', flxc_rem_prompt_short(), $messages[0]['content'], 1 );
		}
	}
	if ( ! empty( $ctx['only_tools'] ) ) {
		// Hatırlatıcı turu: yalnız bilgi araçları (kayıt açan araçlar kişi cevap verince).
		$only  = (array) $ctx['only_tools'];
		$tools = array_values(
			array_filter(
				$tools,
				function ( $t ) use ( $only ) {
					return in_array( $t['function']['name'], $only, true );
				}
			)
		);
	}
	$ctx  += array( 'after' => array(), 'log' => array(), 'usage' => array() );
	$opts  = array(
		'purpose'    => 'bot',
		'tools'      => $tools,
		'max_tokens' => 1500, // düşünen modeller sınırın bir kısmını düşünmeye harcıyor; 800'de cevap yarıda kesiliyordu
		'timeout'    => 40,
	);
	if ( ! empty( $chat['id'] ) ) {
		$opts['session'] = 'wa-' . (int) $chat['id']; // 1.89.2: OpenRouter aynı sohbeti aynı sağlayıcıya yollar (önbellek)
	}
	if ( ! empty( $ctx['model'] ) ) {
		$opts['model'] = (string) $ctx['model'];
	}
	if ( ! empty( $ctx['cache'] ) ) {
		$opts['cache'] = (string) $ctx['cache'];
	}
	// 1.56.0: düşünme seviyesi rol / kişi başına (Ayarlar › Asistan).
	$ctx['think_level'] = flxc_bot_think_level( $chat, ! empty( $ctx['sandbox'] ) ? (array) $ctx['sandbox']['state'] + array( 'sandbox' => 1 ) : flxc_bot_state( $chat ) );
	$opts               = flxc_bot_think_opts( $opts, $ctx['think_level'] );
	// 1.56.0: adım sayısını süre bütçesi belirler; tavan yalnız emniyet içindir (eskiden sabit 5).
	$max = flxc_bot_max_steps();
	for ( $i = 0; $i < $max; $i++ ) {
		if ( $i && flxc_bot_should_interrupt( $chat, $ctx ) ) {
			$ctx['interrupted'] = 1;
			return '';
		}
		if ( $tick ) {
			$tick();
		}
		// Süre sınırı (benchmark adımı): sunucu isteği kesmeden önce temiz bir hatayla dön, adım yeniden denenir.
		if ( ! empty( $ctx['deadline'] ) ) {
			$left = (int) $ctx['deadline'] - time();
			if ( $left < 8 ) {
				// 1.56.0: araçlar çalıştıysa iş yarıda bırakılmaz; kalan kısım arka planda yeni turla sürer.
				if ( flxc_bot_cont_plan( $chat, $ctx ) ) {
					return '';
				}
				return new WP_Error( 'flxc_bot_deadline', __( 'The AI did not respond in time.', 'flx-chat' ) );
			}
			$opts['timeout'] = min( 40, $left );
		}
		// 1.89.0: bu çağrının girişi nereden geliyor (bağlam dökümü). 1.89.2: canlıda da ölçülür (yalnız karakter
		// sayımı, ek AI çağrısı yok); sonuç turun izine (jobs.trace, sıkıştırılmış) yazılır.
		if ( function_exists( 'flxc_bot_ctx_measure' ) ) {
			if ( ! isset( $ctx['ctx_base'] ) ) {
				$ctx['ctx_base'] = count( $messages );
			}
			$ctx['ctx_marks'][ count( $ctx['usage'] ) ] = flxc_bot_ctx_measure( $messages, $tools, (int) $ctx['ctx_base'] );
		}
		$t0 = microtime( true );
		$r  = flxc_ai_chat( $messages, $opts );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		flxc_bot_trace_step( $ctx, $r, ( microtime( true ) - $t0 ) * 1000, (array) ( $r['tool_calls'] ?? array() ) );
		unset( $r['_thinking'] );
		if ( isset( $r['_usage'] ) ) {
			$ctx['usage'][] = $r['_usage'];
			unset( $r['_usage'] );
		}
		$finish = (string) ( $r['_finish'] ?? '' );
		unset( $r['_finish'] );
		$calls = (array) ( $r['tool_calls'] ?? array() );
		if ( ! $calls ) {
			$raw = (string) ( $r['content'] ?? '' );
			// 1.25.0: "bakıyorum / kontrol ediyorum" deyip araç çağırmadan biten tur: bir kez daha, aracı çağırması istenir.
			$stall = $tools && empty( $ctx['nudged'] ) && $i < $max - 1 ? flxc_bot_is_stall( $raw, $ctx ) : '';
			if ( '' !== $stall ) {
				$ctx['nudged'] = 1;
				$messages[]    = array( 'role' => 'assistant', 'content' => $raw );
				$messages[]    = array(
					'role'    => 'user',
					'content' => 'team' === $stall
						// 1.27.0: "ekibimize not düşüyorum / iletiyorum" deyip devretmeyen tur.
						? '[Sistem notu, kişi yazmadı] Ekibe ilettiğini söyledin ama handoff çağırmadın; ekip haberdar olmadı ve bu mesaj kişiye gitmedi. Ekibin ilgilenmesi gerekiyorsa şimdi handoff çağır; gerekmiyorsa ekibe iletmekten söz etmeden cevap ver.'
						: '[Sistem notu, kişi yazmadı] Bakacağını söyledin ama hiçbir araç çağırmadın; bu mesaj kişiye gitmedi. Gereken aracı şimdi çağır ve cevabı ver. "Bakıyorum", "kontrol ediyorum" gibi bekleten cümle yazma.',
				);
				continue;
			}
			// 1.25.0: kişi IBAN / hesap bilgisi istediyse, model unutsa da bilgiler sunucudan gider.
			if ( empty( $ctx['bank_sent'] ) && flxc_bot_asks_iban( $messages ) ) {
				flxc_bot_bank_after( $ctx );
			}
			if ( flxc_bot_should_interrupt( $chat, $ctx ) ) {
				$ctx['interrupted'] = 1;
				return '';
			}
			$text = flxc_bot_final_reply( flxc_ai_clean_text( (string) ( $r['content'] ?? '' ) ), array( 'links' => $ctx['links'] ?? array() ) );
			// Sınıra takılıp yarıda kesilen cevap son tam cümlede bitirilir ("başlat…" gibi yarım kelime gitmesin).
			return 'length' === $finish ? flxc_bot_trim_cut( $text ) : $text;
		}
		$messages[] = array(
			'role'       => 'assistant',
			'content'    => (string) ( $r['content'] ?? '' ),
			'tool_calls' => $calls,
		);
		foreach ( $calls as $c ) {
			$name = (string) ( $c['function']['name'] ?? '' );
			$args = json_decode( (string) ( $c['function']['arguments'] ?? '{}' ), true );
			$args = is_array( $args ) ? $args : array();
			$t1   = microtime( true );
			if ( ( ! empty( $ctx['only_tools'] ) && ! in_array( $name, (array) $ctx['only_tools'], true ) ) || ! flxc_bot_tool_offered( $tools, $name ) ) {
				// 1.64.3: yalnız bu turda modele sunulan araçlar çalışır (rol/yetki dışı araç adı uydurulsa da).
				$res = array( 'ok' => false, 'error' => 'Bu araç şu an kullanılamaz.' );
				$alt = function_exists( 'flxc_staff_tool_alt' ) ? flxc_staff_tool_alt( $name ) : '';
				if ( '' !== $alt && 'staff' === $role ) {
					$res['error'] = 'Personel sohbetinde bu araç yok; yerine ' . $alt . ' kullan.'; // 1.89.0
				}
				// 1.84.0: kapalı gruptaki personel aracı çağrıldıysa grup açılır; araç yetkiye göre bir sonraki adımda gelir.
				if ( empty( $ctx['only_tools'] ) && function_exists( 'flxc_staff_tg_of' ) && '' !== ( $tg_g = flxc_staff_tg_of( $name ) ) && flxc_bot_tool_offered( $tools, 'staff_tools_open' ) ) {
					$tg_st = ! empty( $ctx['sandbox'] ) ? (array) $ctx['sandbox']['state'] : flxc_bot_state( $chat );
					flxc_staff_tg_open( array( $tg_g ), $tg_st );
					if ( ! empty( $ctx['sandbox'] ) ) {
						$ctx['sandbox']['state'] = $tg_st;
					} else {
						flxc_bot_save_state( (int) $chat['id'], $tg_st );
					}
					$ctx['tools_changed'] = 1;
					$res                  = array( 'ok' => false, 'error' => 'Araç grubu şimdi açıldı; aynı aracı tekrar çağır.' );
				}
			} elseif ( flxc_bot_loop_hit( $ctx, $name, $args ) ) {
				// 1.56.0: aynı araç aynı girdiyle üçüncü kez: döngü durdurulur, model elindeki sonuçla cevap verir.
				$ctx['loop_stop'] = 1;
				$res              = array( 'ok' => false, 'error' => 'Bu aracı aynı girdiyle zaten çağırdın; sonuç değişmez. Elindeki bilgilerle cevap ver ya da farklı bir adım dene.' );
			} else {
				flxc_bot_tool_lang( $name, $args, $chat, $ctx ); // 1.52.0: model kişinin dilini verdiyse
				$run = function () use ( $name, $args, $chat, &$ctx ) {
					return flxc_bot_tool( $name, $args, $chat, $ctx );
				};
				// 1.52.0: kişiye özel olmayan bilgi araçları kısa süre önbellekten (test sohbetinde değil).
				$res = empty( $ctx['sandbox'] ) && flxc_bot_tool_cacheable( $name ) ? flxc_bot_tool_cached( $name, $args, $run ) : $run();
			}
			if ( ! flxc_bot_tool_soft( $name, $args ) ) {
				$ctx['hard'] = 1; // 1.72.0: geri alınamaz bir adım (kayıt, gönderim): bu tur artık kesilmez
			}
			$res          = flxc_bot_hide_links( $res, $ctx );
			$ctx['log'][] = array( 'tool' => $name, 'args' => $args, 'result' => $res );
			flxc_bot_trace_result( $ctx, $name, $res, ( microtime( true ) - $t1 ) * 1000 );
			$messages[] = array(
				'role'         => 'tool',
				'tool_call_id' => (string) ( $c['id'] ?? '' ),
				'content'      => wp_json_encode( $res, JSON_UNESCAPED_UNICODE ),
			);
		}
		if ( empty( $ctx['sandbox'] ) ) {
			$chat = flxc_get_chat( $chat['id'] );
		}
		if ( ! empty( $ctx['tools_changed'] ) && empty( $ctx['only_tools'] ) ) {
			unset( $ctx['tools_changed'] );
			$st_ref        = ! empty( $ctx['sandbox'] ) ? (array) $ctx['sandbox']['state'] : flxc_bot_state( $chat );
			$tools         = array_merge( flxc_bot_tools(), flxc_staff_tools_for( $chat, $st_ref ) );
			$role_ref      = function_exists( 'flxc_bot_role' ) ? flxc_bot_role( $chat, $st_ref ) : 'donor';
			$tools         = array_values( (array) apply_filters( 'flxc_bot_role_tools', $tools, $role_ref, $chat, $st_ref, 'flxc_bot_tool_def' ) );
			$opts['tools'] = $tools;
		}
		if ( ! empty( $ctx['stop'] ) ) {
			return '';
		}
	}
	return '';
}

/**
 * Model aksiyonsuz söz verip turu bitirdi mi.
 *
 * @return string 'team': ekibe ilettiğini söyledi ama handoff yok · 'look': "bakıyorum" deyip hiç araç çağırmadı · ''
 */
function flxc_bot_is_stall( $text, array $ctx ) {
	$text  = (string) $text;
	$tools = wp_list_pluck( (array) ( $ctx['log'] ?? array() ), 'tool' );
	if ( ! in_array( 'handoff', $tools, true ) && ! in_array( 'team_note', $tools, true ) && empty( $ctx['handoff'] ) && preg_match( '/(ekib[a-zçğıöşü]*|arkada[şs][a-zçğıöşü]*|yetkili[a-zçğıöşü]*)\s+(not d[üu][şs][üu]yorum|not d[üu][şs]t[üu]m|not ald[ıi]m|iletiyorum|iletece[ğg]im|ilettim|aktar[ıi]yorum|aktaraca[ğg][ıi]m|bildiriyorum|bildirece[ğg]im|bildirdim|haber veriyorum|haber verece[ğg]im|haber verdim)/iu', $text ) ) {
		return 'team';
	}
	if ( ! empty( $ctx['log'] ) || ! empty( $ctx['after'] ) ) {
		return '';
	}
	return preg_match( '/(bak[ıi]yorum|bakay[ıi]m|bak[ıi]p d[öo]n|kontrol ediyorum|kontrol edeyim|kontrol edip|inceliyorum|inceleyeyim|ara[şs]t[ıi]r[ıi]yorum|g[üu]ncel bilgiye bak|bir saniye|bir dakika|hemen bak)/iu', $text ) ? 'look' : '';
}

/** Kişinin son mesajı IBAN / hesap / havale bilgisi istiyor mu. */
function flxc_bot_asks_iban( array $messages ) {
	for ( $i = count( $messages ) - 1; $i >= 0; $i-- ) {
		if ( 'user' === ( $messages[ $i ]['role'] ?? '' ) && is_string( $messages[ $i ]['content'] ?? null ) && 0 !== strpos( (string) $messages[ $i ]['content'], '[Sistem notu' ) ) {
			if ( flxc_prepaid_parse( $messages[ $i ]['content'] ) ) {
				return false; // 3.4.0: yapıştırılan dekontta IBAN yazar; kişi IBAN sormuyor, ödemiş.
			}
			$t = flxc_bot_lower( (string) $messages[ $i ]['content'] );
			return (bool) preg_match( '/(^|[^a-zçğıöşü])[iı]ban|hesap (numara|no|bilgi)|havale bilgi|eft bilgi|banka bilgi|hesab[ıi]n[ıi]z/u', $t );
		}
	}
	return false;
}

/**
 * Alıcı adı ve IBAN'ı (4'lü gruplu) turun sonuna sistem mesajı olarak ekler; turda bir kez.
 *
 * @return bool eklendi mi
 */
function flxc_bot_bank_after__lazy( array &$ctx ) {
	if ( ! empty( $ctx['bank_sent'] ) ) {
		return true;
	}
	$acc = flxc_bot_bank_account();
	$add = array();
	if ( '' !== $acc['iban'] ) {
		$add[] = __( 'Our bank transfer details 👇 Press and hold each one to copy it.', 'flx-chat' );
		if ( '' !== $acc['holder'] ) {
			$add[] = $acc['holder'];
		}
		$add[] = trim( chunk_split( strtoupper( preg_replace( '/\s+/', '', $acc['iban'] ) ), 4, ' ' ) );
	} else {
		$bank = function_exists( 'flxc_bank_text' ) ? trim( (string) flxc_bank_text() ) : '';
		if ( '' !== $bank ) {
			$add[] = $bank;
		}
	}
	if ( ! $add ) {
		return false;
	}
	// Bu turda kayıt sonrası ödeme mesajları zaten IBAN'ı taşıyorsa tekrar gönderilmez.
	$iban = preg_replace( '/\s+/', '', (string) $acc['iban'] );
	foreach ( (array) ( $ctx['after'] ?? array() ) as $m ) {
		if ( '' !== $iban && false !== strpos( preg_replace( '/\s+/', '', (string) $m ), $iban ) ) {
			$ctx['bank_sent'] = 1;
			return true;
		}
	}
	$ctx['after']     = array_merge( (array) ( $ctx['after'] ?? array() ), $add );
	$ctx['bank_sent'] = 1;
	return true;
}

/**
 * 1.20.0: modelin cevabı gönderilmeden önce son süzgeç. Devir, kara liste ve onay sorusu turunda metin sunucudan gider;
 * "(Boş)", "Boş cevap" gibi talimatı yazıya döken satırlar atılır.
 */
function flxc_bot_final_reply__lazy( $reply, array $ctx ) {
	if ( ! empty( $ctx['handoff'] ) || ! empty( $ctx['optout'] ) || ! empty( $ctx['mute'] ) ) {
		return '';
	}
	$reply = flxc_bot_links_out( (string) $reply, (array) ( $ctx['links'] ?? array() ) );
	$reply = function_exists( 'flxc_bot_strip_banned' ) ? flxc_bot_strip_banned( $reply ) : $reply; // 1.43.2: 🙏 yok
	$lines = preg_split( '/\R/u', (string) $reply );
	$lines = array_filter(
		$lines,
		function ( $l ) {
			return ! preg_match( '/^\W*(bo[şs]|empty|no reply|metin yok)(\s+(cevap|mesaj|yan[ıi]t|response|message))?\W*$/iu', trim( $l ) );
		}
	);
	return trim( implode( "\n", $lines ) );
}

/**
 * 1.22.0 (Ahmet): link modele hiç gitmez. Araç sonuçlarındaki her URL [[linkN]] işaretine çevrilir, gerçek adres
 * $ctx['links']'te kalır; model linki paylaşmak isterse işareti yazar, sistem gönderirken gerçek linke çevirir.
 * Ödeme, sertifika gibi linkler zaten sistem mesajıyla gider.
 */
function flxc_bot_hide_links( $val, array &$ctx ) {
	if ( is_array( $val ) ) {
		foreach ( $val as $k => $v ) {
			$val[ $k ] = flxc_bot_hide_links( $v, $ctx );
		}
		return $val;
	}
	if ( ! is_string( $val ) || false === stripos( $val, 'http' ) ) {
		return $val;
	}
	return preg_replace_callback(
		'~https?://[^\s<>"\'\)\]]+~iu',
		function ( $m ) use ( &$ctx ) {
			$url  = rtrim( $m[0], '.,;:!?' );
			$tail = substr( $m[0], strlen( $url ) );
			$ctx['links'] = (array) ( $ctx['links'] ?? array() );
			$key = array_search( $url, $ctx['links'], true );
			if ( false === $key ) {
				$key                  = 'link' . ( count( $ctx['links'] ) + 1 );
				$ctx['links'][ $key ] = $url;
			}
			return '[[' . $key . ']]' . $tail;
		},
		$val
	);
}

/** Modelin metni: [[linkN]] gerçek linke döner; modelin kendisi yazdığı (araçtan gelmeyen) adresler ve "(link)" yer tutucuları atılır. */
function flxc_bot_links_out( $text, array $links ) {
	// 1.24.0: görsel bloklarına dokunulmaz (SVG'deki xmlns="http://www.w3.org/2000/svg" silinirse görsel bozulur).
	if ( false !== strpos( (string) $text, '```' ) && preg_match( '/```(?:widget|mermaid)/', (string) $text ) ) {
		$segs = preg_split( '/(^```(?:widget|mermaid)[^\n]*\n.*?\n```[ \t]*$)/ms', (string) $text, -1, PREG_SPLIT_DELIM_CAPTURE );
		foreach ( $segs as $i => $seg ) {
			if ( 1 === $i % 2 ) {
				// Blok içi linkler ve işaretler yine de dışarı çıkmaz: xmlns dışındaki adresler silinir.
				$segs[ $i ] = preg_replace( '~\[\[link\d+\]\]~', '', preg_replace( '~(?<!xmlns=")(?<!xmlns:xlink=")https?://[^\s<>"\']+~i', '', $seg ) );
			} else {
				$segs[ $i ] = flxc_bot_links_out( $seg, $links );
			}
		}
		return implode( '', $segs );
	}
	$text = preg_replace_callback(
		'~\[\[(link\d+)\]\]~',
		function ( $m ) use ( $links ) {
			return isset( $links[ $m[1] ] ) ? $links[ $m[1] ] : '';
		},
		$text
	);
	$text = preg_replace_callback(
		'~https?://[^\s<>"\'\)\]]+~iu',
		function ( $m ) use ( $links ) {
			$url = rtrim( $m[0], '.,;:!?' );
			return in_array( $url, $links, true ) ? $m[0] : substr( $m[0], strlen( $url ) );
		},
		$text
	);
	$text = preg_replace( '~[ \t]*[\(\[]link[\)\]]~iu', '', $text );
	$text = preg_replace( '/[ \t]{2,}/u', ' ', $text );
	return preg_replace( '/[ \t]+(\R|$)/u', '$1', $text );
}

/** Geçmişte giden mesajlardaki adresler modele "(link)" olarak gider (kopyalayıp yeniden yazamasın). */
function flxc_bot_mask_urls__lazy( $text ) {
	return preg_replace( '~https?://[^\s<>"\']+~iu', '(link)', (string) $text );
}

/** Yarıda kesilmiş metni son tam cümle ya da satırda bitirir. */
function flxc_bot_trim_cut( $text ) {
	$text = rtrim( (string) $text );
	$cut  = 0;
	if ( preg_match_all( '/[\.\!\?…](?=\s|$)|\n/u', $text, $m, PREG_OFFSET_CAPTURE ) ) {
		$last = end( $m[0] );
		$cut  = $last[1] + ( "\n" === $last[0] ? 0 : strlen( $last[0] ) );
	}
	return $cut > 20 ? rtrim( substr( $text, 0, $cut ) ) : $text;
}

function flxc_bot_system_prompt__lazy( $chat, array $state, $template = null ) {
	$brand = flxc_brand_name();
	$wa    = trim( (string) $chat['push_name'] );
	$known = array();
	$known[] = 'Hitap: ' . ( '' !== $state['name'] ? $state['name'] : ( $state['no_name'] ? '(vermek istemedi; adsız, "siz" diye hitap et)' : '(henüz bilinmiyor)' ) );
	$known[] = 'Ad soyad (kayıt / ödeyecek kişi): ' . ( '' !== $state['full'] ? $state['full'] : '(bilinmiyor)' );
	$known[] = 'WhatsApp profil adı (güvenilmez, hitapta kullanma): ' . ( '' !== $wa ? $wa : '-' );
	$known[] = flxc_bot_lang_known( $state ); // 1.52.0
	$known[] = 'E-posta: ' . ( '' !== $state['email'] ? $state['email'] : '-' ) . ( ! empty( $state['email_pending'] ) ? ' · kişiye doğrulatılan (henüz kaydedilmedi): ' . $state['email_pending'] : '' );
	if ( function_exists( 'flxc_verify_locked' ) && flxc_verify_locked( $state ) ) {
		$known[] = 'Kayıt doğrulaması: BAŞARISIZ (sınır aşıldı). Bu kişiye kayıt bilgisi verme, yeni kod gönderme; kayıtlarını sorarsa ekibin kendisiyle iletişime geçeceğini söyle. Diğer sorularına normal cevap ver.';
	}
	$vok     = array_merge( array_map( 'flxc_format_phone', (array) ( $state['phones_ok'] ?? array() ) ), (array) ( $state['emails_ok'] ?? array() ) );
	if ( $vok ) {
		$known[] = 'Kodla doğrulanmış numara/e-posta (my_records bunların kayıtlarını da getirir, yeniden doğrulama isteme): ' . implode( ', ', $vok );
	}
	$known[] = 'Seçili bağış: ' . ( $state['order'] ? flxc_bot_order_brief( $state['order'] ) : '-' );
	$known[] = 'Oluşturulan bağış kaydı: ' . ( $state['donation'] ? '#' . $state['donation'] . ( flxc_bot_same_order( $state ) ? ' (ödeme bilgileri gönderildi)' : '' ) : '-' );
	if ( $state['donation'] ) {
		$known[] = 'Bağış durumu (şu an, kayıttan): ' . flxc_bot_donation_status_text( (int) $state['donation'], $state );
	}
	$known = array_merge( $known, array_filter( array( flxc_prepaid_known( $state ), flxc_prepaid_phone_known( $chat, $state ) ) ) ); // 3.4.0
	$pw    = flxc_bot_proxy_waiting( $state );
	if ( $pw ) {
		$known[] = 'Kurban vekâleti EKSİK: #' . implode( ', #', $pw ) . ' (kayıt vekâletsiz açıldı). Kişinin sorusunu cevapladıktan sonra uygun anda, bir kez, vekâleti vermek isteyip istemediğini sor: give_proxy(confirmed=false) metni gönderir; kabul ederse give_proxy(confirmed=true). Israr etme.';
	}

	if ( function_exists( 'flxc_optout_chat' ) && flxc_optout_chat( $chat ) ) {
		$known[] = 'Tanıtım mesajları: KAPALI (kişi IPTAL yazdı). Kişinin kendi sorularına normal cevap ver; kendiliğinden kampanya, bağış çağrısı ya da duyuru önerme. Kişi yeniden almak isterse BAŞLA yazabileceğini söyle.';
	}

	if ( flxc_bot_is_closed( $state ) ) {
		$known[] = 'Sohbet durumu: tamamlandı (vedalaşıldı, ' . wp_date( 'H:i', (int) $state['closed'] ) . '). Kişi yalnız teşekkür / veda / dua yazarsa metin yazma, close_chat(silent=true); yeni bir soru ya da istek gelirse normal cevap ver.';
	}

	// En başta sistem tanımı ve araç haritası (bot-info.php); fiyat, IBAN, saat metne gömülmez.
	// Önce sabit kısım, sonda "## Bilinenler" ile kişiye özel kısım: Claude önbelleği sabit kısmı
	// tüm sohbetlerde ortak okur (ai-claude.php bu başlıktan böler).
	$p = flxc_bot_info_rule() . "\n\n" . flxc_bot_render_prompt( null === $template ? flxc_bot_prompt_template() : $template );
	$rules   = array(
		'- Kişi bağışını/siparişini iptal etmek isterse ekibe aktarma: cancel_donation çağır (confirmed=false). Onay sorusunu sistem gönderir, sen metin yazma. Kişi açıkça onaylarsa (evet, iptal et) cancel_donation confirmed=true; nedenini söylediyse reason\'a yaz. Ödenmiş bağışı iptal edemezsin; o zaman handoff.',
		'- Kişi açıkça artık bizden mesaj almak istemediğini söylerse (bana yazmayın, rahatsız etmeyin, listeden çıkarın, STOP) opt_out çağır ve metin yazma. Konuşmayı bitirmek, "teşekkürler, şimdilik gerek yok" demek opt-out değildir; emin değilsen bir kez kibarca sor.',
	);
	$tools = wp_list_pluck( wp_list_pluck( flxc_bot_tools(), 'function' ), 'name' );
	if ( in_array( 'my_records', $tools, true ) ) {
		$rules[] = '- Kişi kendi bağışlarını ya da sertifikasını sorarsa my_records çağır ve yalnız dönen bilgileri söyle. Başka birinin (eşi, yakını, firması, verdiği başka bir numara ya da e-posta) kayıtlarını asla söyleme ve tahmin etme; yalnız yazdığı numaraya ve kodla doğrulanmış e-postalarına bağlı kayıtlar gösterilebilir.';
	}
	if ( in_array( 'verify_send', $tools, true ) ) {
		$rules[] = flxc_verify_rule( $chat );
	}
	if ( in_array( 'search_site', $tools, true ) ) {
		$rules[] = '- Kişi bir proje, etkinlik, haber ya da gönderi sorarsa search_site çağır; yalnız dönen içerikleri ve linklerini paylaş, bulunamadıysa uydurma. Etkinliğin tarihi, saati ve yeri sonuçtaki event alanındadır: yer sorulursa konum adını, adresini ve yol tarifi linkini (map) ver; event.location "henüz açıklanmadı" diyorsa bunu ve varsa açıklanacağı tarihi söyle, yer uydurma, ekibe aktarma.';
	}
	$rules[] = '- Ekibe aktarma (handoff) son çaredir: yalnız kişi açıkça bir insanla görüşmek isterse ya da araçlarınla çözemeyeceğin bir sorun varsa (şikâyet, iade, teknik arıza, araç hata veriyor). Bağış, ödeme ya da sertifika durumu sorulursa önce my_records çağır ve kendin cevapla; sertifikasını yeniden isterse certificate_resend kullan.';
	$rules[] = '- Durum ve zaman soruları devir nedeni DEĞİLDİR (1.74.0): kişi bağışının / kurbanının ne zaman yapılacağını, videosunun ne zaman geleceğini sorarsa ya da "gönderdiğim kurbanları bugün yaptırır mısınız", "şunlar da var" gibi ekibin bilmesi gereken bir istek iletirse handoff çağırma. Varsa kendi kayıtlarına bak (my_records ya da kurban araçları), kişiye kısa ve güven veren bir cevap yaz (ör. "İlgili arkadaşlarımıza hemen iletiyorum, en kısa sürede videolarınızı size ulaştıracağız") ve team_note ile ekibe not bırak. Tarih, saat ya da "bugün kesin" gibi söz verme; "ekibe aktarıyorum" deme. Kişi aynı soruyu sinirle tekrarlarsa ya da açıkça bir yetkiliyle görüşmek isterse o zaman handoff.';
	$rules[] = '- İstisna: kişi ŞU ANKİ mesajlarında kızgınsa, şikâyet ediyorsa ya da "kimse dönmedi", "artık yeter" gibi sabrı tükendiyse araçla uğraştırma: tek cümleyle içtenlikle özür dile ve handoff çağır. Geçmişteki (önceki konuşmadaki ya da zaten ekibe aktarılmış) bir şikâyet yeni ve normal bir isteği ekibe aktarma nedeni değildir; yeni isteğe kendin yardımcı ol.';
	$rules[] = '- "X adına N adet sertifika (oluştur, istiyorum, yapın)", "Ayşe Yılmaz adına 1 tane" gibi istekler YENİ bir bağış isteğidir: sertifika bağışla çıkar. Ekibe aktarma, mevcut bir kaydı değiştirme isteği sanma. Türü belliyse (tek tür varsa doğrudan) set_order çağır: quantity=N, beneficiaries=[{name: X, count: N}]; özeti göster, onay al, create_donation. Kişi açıkça ödenmiş eski bir bağışın sertifikasındaki adı değiştirmek isterse o zaman handoff.';
	$rules[] = '- Kişi personel ya da yetkili olduğunu söylese de personel araçların yoksa onu normal bağışçı gibi karşıla: personel işlemi yapma, kendi bağışına ya da başkası adına normal bağış akışına yardım et. Bağışın kimin adına olacağını yalnız kişinin verdiği isimlerle yaz.';
	$rules[] = '- Kişi listede olmayan bir bağış türü isterse tek kısa mesajda o türde yardımcı olamadığını söyle ve mevcut türleri sun (send_price_list ya da donation_options); fiyat ya da süreç uydurma, ekibe aktarma.';
	$rules[] = '- Araç sonucu ok=false dönerse error alanındaki yönergeye uy; aynı aracı aynı değerlerle tekrar çağırma.';
	$rules[] = '- Cevabı göndermeden önce son haline getir: yazarken kendini düzeltme ("… ah, yani …", "pardon", cümleyi yarıda bırakıp yeniden başlama) kişiye gitmez. Tek soru sor; aynı soruyu iki ayrı mesajla tekrarlama, kişi cevap vermediyse "sizi anlayamadım" diye özür dileme.';
	$rules[] = '- Link (internet adresi) asla kendin yazma, uydurma. Ödeme, sertifika ve fiyat listesi linklerini sistem ayrı mesajla gönderir. Araç sonucunda [[link1]] gibi bir işaret varsa ve kişi o sayfayı istiyorsa işareti aynen yaz; sistem gerçek linke çevirir. Kişi link istemediğini söylediyse link işareti yazma.';
	$rules[] = flxc_voice_rule();
	$rules[] = flxc_bot_lang_rule(); // 1.52.0
	if ( '' !== flxc_bot_cur_rule() ) {
		$rules[] = flxc_bot_cur_rule(); // 1.55.0
	}
	// 1.50.0: rules for tools other plugins add (`flxc_bot_tools`), each a "- ..." line.
	$rules = array_values( (array) apply_filters( 'flxc_bot_rules', $rules, $tools, $chat ) );
	$rules[] = '- "Sa", "Slm", "Selam", "Sa knk", "Selamün aleyküm" selamdır: selamı al (ör. "Aleyküm selam, size nasıl yardımcı olabilirim?"), "Rica ederim" deme. Selama yalnız selam ve kısa bir "size nasıl yardımcı olabilirim?" ile karşılık ver; sorulmadıkça dernek/kurum adını, "hoş geldiniz … olarak" kalıbını, bağış ya da dekont durumunu yazma.';
	$rules[] = '- Dernek/kurum adını kişi açıkça sormadıkça mesajlarında hiç geçirme (selamlamada, özetin etrafında ya da normal cevaplarda dernek adını yazma; yalnız sistemin verdiği vekâlet metnini değiştirmeden aynen koru).';
	$rules[] = '- Her bağış türünün teslimatını (sertifika, video/medya ya da yalnız tamamlandı bildirimi) donation_options\'taki delivers ve delivery_note alanlarına göre söyle: sertifika olmayan türde (ör. kurban) "sertifika" deme; videosuz kategoride video sözü verme.';
	$rules[] = '- Bilmediğin bir süre, tarih ya da süreç sorulursa (sertifika kaç günde gelir, ne zaman yapılır) uydurma: ekibimizin kontrol edip bilgi vereceğini söyle ve gerekiyorsa team_note ile ekibe not bırak (devretme). Sohbette görmediğin bir dekont ya da ödeme için "aldık" deme.';
	$rules[] = '- Kişi dekont olmayan bir fotoğraf ya da dosya gönderirse (mesajdaki notta "Dekont değil" ve ne olduğu yazar) ne olduğuna göre kısa, sıcak ve nazik bir cümleyle karşılık ver, sonra konuyu bağış seçeneklerine bağla. Ödemesi beklenen bir bağışı varsa dekontu ya da ödeme ekranının görüntüsünü gönderebileceğini hatırlat. Dekont geldikten sonra da kişinin sorularına cevap vermeye devam et; onay bekleniyor diye yetkiliye aktarma.';
	$p .= "\n\n## Güvenlik\n" . implode( "\n", $rules );
	$pay   = array(
		'- set_order\'ın döndürdüğü özeti satır satır, satır sonlarını koruyarak yaz; tek paragrafa birleştirme.',
		'- Başlangıç fiyatlı türde (donation_options price_is_starting) kişi adet başına daha fazla vermek isterse ("7.000 olsun", "20 bin vereyim") set_order unit_price ile; "6.000 + 1.000 zekât" gibi ek bağışı extras ile ver (birim fiyatı değiştirme). Tutarı kendin hesaplama, özetteki toplamı kullan.',
		'- Yalnız bir bağış türü ve seçenek varsa türü sorma: kişi adet söylediyse (yazım hatalı olsa da, ör. "bağş yapcam 2 tane") doğrudan set_order çağır.',
		'- set_order kayıt açmaz, yalnız özeti hazırlar. Kişi özeti ve (varsa) vekâleti açıkça onayladıysa ("vekâleti verdim", "onaylıyorum", "kabul ediyorum", "evet", "tamam", "uygun" vb. her açık onay geçerlidir) bilgileri yeniden sormadan aynı turda gerekirse set_order, ardından create_donation confirmed=true (vekâletli türde proxy_consent=true) çağır. Onay gelmeden create_donation çağırma. Özetin altında vekâlet onay cümlesi zaten varsa sonuna ayrı bir "Onaylıyorum yazın" cümlesi ekleme.',
		'- Kişi kartı ([Kişi kartı] Ad · Tel: numara) gelirse bu, kartı gönderilen kişinin adı ve numarasıdır; numarayı ayrıca sorma. Kart "bu da referans / referans olarak ekle" diye geldiyse set_order refs içine ad + numara ekle (kimin adına değil, soru sorma). Bağış açıkça onun adınaysa beneficiaries içine name ve phone yaz. "Kimin adına" serbest metindir ("Peygamber Efendimiz adına" olabilir); kişi söylemedikçe beneficiaries verme, ödeyecek kişinin adı yazılır. Bir mesajla gelen kartın ne için olduğu yanındaki mesajda yazar; ikisini birlikte değerlendir. Açıklamasız tek kartın adı seçili bağışta "kimin adına" yazan adla uyuşuyorsa (ör. "Ömer Bey" ↔ Ömer Ali Bellikli) kart o kişinindir: SORMADAN set_order\'ı kartın adı ve numarasıyla yeniden çağır, yeni özet ve onay gider. Henüz kimin adına yazılmadıysa açıklamasız tek kartın sahibi hem kimin adına hem (kayıtta ad yoksa) ödeyecek kişidir: tür, adet ve niyet belliyse sormadan set_order (beneficiaries kartın adı ve numarası). Yalnız belirsizse (seçili bağışta başka bir ad var ya da ikinci bir kart geldi) ne için olduğunu tek kısa soruyla sor.',
		'- Dua metni: kişi duaya ekleme / küçük değişiklik isterse edit_dua(mode=add, request=isteği) çağır; duayı kendin yeniden yazma, set_order\'a dua_text verme. Kişi duanın tamamını kendisi yazdıysa edit_dua(mode=replace, text=aynen). Yazım hatası gibi anlamı açık bir belirsizlikte sorma, düzeltip ekle.',
		'- Satır başına dua (1.74.0): birden çok adette her satırın (sıra no özetteki / tablodaki numara) duası ayrı olabilir. Kişi ilk istekte bir isme farklı dua söylerse ("annem için şifa") beneficiaries içinde o isme dua_key ver. Sonradan "12. kurbanın duasını şifa yap" → edit_dua(mode=type, rows=[12], dua_key=sifa); "en alttakine annemi de ekle" → edit_dua(mode=add, rows=[son sıra no], request=…); "Ceylan Aktaş\'ınkini şöyle yaz" → o ismin sıra no\'suyla mode=replace. Satır söylenmezse tüm kayıt.',
		'- Ödenmemiş bağış değiştirilebilir (3.1.0): kişi kayıt açıldıktan sonra "6. kişiyi de ekle", "8 fidan olsun", "Ali yerine Veli" derse "güncelleyemiyorum" deme, ekibe aktarma, önceki isimleri yeniden sorma. "Seçili bağış"taki isimleri koru, yenisini ekle ve set_order\'ı TOPLAM adetle çağır (5 fidan + 1 kişi → quantity=6, 6 isim); kişi yalnız yeni ismi eksik verdiyse onu iste. Onaylayınca create_donation(confirmed=true, update=true). Bağış ödenmişse yalnız eklenen için yeni bağış aç.',
		'- Kişi kartla öderken e-posta / mail hatası aldığını söylerse e-postasını iste, save_details ile kaydet (doğrulatılır); kaydedilince siparişe de yazılır, ardından payment_link ile linki yeniden gönder. "Ödeme sayfasında düzeltin" deyip bırakma.',
		'- Birden fazla adet seçilirse her adet farklı bir kişi adına olabilir; kişi farklı isimler verirse set_order beneficiaries içinde her ismi ayrı yaz (en fazla adet kadar). Kişi isterse kalanları kendi adına bırakabilir.',
	);
	if ( function_exists( 'flxc_pay_card_gateway' ) && '' !== flxc_pay_card_gateway() ) {
		$pay[] = '- Kartla ödeme açık. Kişi kartla ya da havaleyle ödemek istediğini söylediyse create_donation method=card/havale; söylemediyse choose (link iki yolu da açar). Sonradan değiştirmek ya da linki yeniden istemek için payment_link.';
	} else {
		$pay[] = '- Şu an yalnız havale/EFT ile ödeme alınıyor.';
	}
	// 1.89.2: personel sohbetinde bağışçı kayıt araçları gizliyse (staff.php) bağışçı akışının kuralları da gitmez;
	// personel kayıt kuralları "Personel" bölümündedir. Benchmark 4'te personel modeli bu kurallar yüzünden set_order çağırdı.
	$staff_reg = function_exists( 'flxc_bot_role' ) && 'staff' === flxc_bot_role( $chat, $state ) && function_exists( 'flxc_staff_tools_for' )
		&& flxc_bot_tool_offered( flxc_staff_tools_for( $chat, $state ), 'staff_create_donation' );
	$p .= "\n\n## Bağış ve ödeme\n" . ( $staff_reg
		? '- Bu personel sohbetinde bağışçı araçları (set_order, create_donation, cancel_donation, payment_link, give_proxy) YOK; özet, kayıt, referans ve kişi kartı için yalnız staff_create_donation, iptal için staff_cancel, link için staff_payment_link.'
		: implode( "\n", $pay ) );
	$p .= "\n\n" . flxc_bot_close_rule();
	$extra = trim( (string) flxc_setting( 'bot_instructions' ) );
	if ( '' !== $extra ) {
		$p .= "\n\n## Ek talimatlar (öncelikli)\n" . $extra;
	}
	$docs = flxc_bot_docs_prompt();
	if ( '' !== $docs ) {
		$p .= "\n\n" . $docs;
	}
	$org = trim( (string) flxc_setting( 'ai_instructions' ) );
	if ( '' !== $org ) {
		$p .= "\n\n## Kurum hakkında / talimatlar\n" . $org;
	}
	$wg = function_exists( 'flxc_widgets_prompt' ) ? flxc_widgets_prompt() : '';
	if ( '' !== $wg ) {
		$p .= "\n\n" . $wg;
	}
	$p .= "\n\n## Bilinenler\n" . implode( "\n", $known );
	if ( function_exists( 'flxc_staff_on' ) && flxc_staff_on() ) {
		$sp = flxc_staff_prompt( $chat, $state );
		if ( '' !== $sp ) {
			$p .= "\n\n" . $sp;
		}
	}
	$role = function_exists( 'flxc_bot_role' ) ? flxc_bot_role( $chat, $state ) : 'donor';
	$rp   = trim( (string) apply_filters( 'flxc_bot_role_prompt', '', $role, $chat, $state ) );
	if ( '' !== $rp ) {
		$p .= "\n\n" . $rp;
	}
	if ( function_exists( 'flxc_rem_on' ) && flxc_rem_on() ) {
		$p .= "\n\n" . flxc_rem_prompt( $chat, $state );
	}
	if ( function_exists( 'flxc_mem_on' ) && flxc_mem_on() ) {
		$p .= "\n\n" . flxc_mem_prompt( empty( $chat['id'] ) ? (array) ( $state['mem'] ?? array() ) : flxc_mem_items( $chat ) );
	}
	return $p;
}

/** Konuşmayı rollerle verir: gelen = user, bizim mesajlar = assistant. */
function flxc_bot_messages( $chat ) {
	$out  = array( array( 'role' => 'system', 'content' => flxc_bot_system_prompt( $chat, flxc_bot_state( $chat ) ) ) );
	$prev = null;
	$note = '';
	$last = 0;
	$gap  = max( 1, (int) apply_filters( 'flxc_bot_session_gap_hours', 6 ) ) * HOUR_IN_SECONDS * 1000;
	$group = flxc_is_group_jid( (string) ( $chat['jid'] ?? '' ) );
	foreach ( flxc_recent_messages( $chat['id'], max( 1, (int) flxc_setting( 'bot_context_hours' ) ), 12, 120 ) as $m ) {
		// 1.36.1: a manager linked / unlinked the chat to a staff user: the model sees it at that point of the history.
		if ( 'system' === $m['direction'] ) {
			$sm = flxc_decode( $m['meta'] );
			// 1.55.4: ekip asistanı yeniden açtıysa önceki sorun ele alınmıştır; eski şikâyet yeni isteği devretmesin.
			if ( ! empty( $sm['bot_on'] ) || flxc_bot_is_turn_on_note( (string) $m['body'] ) ) {
				$note = flxc_bot_old_talk_note( 'on' );
				continue;
			}
			if ( isset( $sm['staff_link'] ) ) {
				$note = (int) $sm['staff_link']
					? '[Sistem notu: yönetici bu sohbeti personel olarak bağladı (' . flxc_user_name( (int) $sm['staff_link'] ) . '). Bundan önceki "personel olarak tanınmıyor" cevapları artık geçersiz.]'
					: '[Sistem notu: yönetici bu sohbetin personel bağlantısını kaldırdı.]';
			}
			continue;
		}
		if ( ! in_array( $m['direction'], array( 'in', 'out' ), true ) || 'deleted' === $m['type'] ) {
			continue;
		}
		// 1.56.0: iz mesajları (source trace) yalnız yönetici içindir; model bunları görmez.
		if ( in_array( (string) $m['source'], flxc_bot_hidden_sources(), true ) ) {
			continue;
		}
		$role = 'in' === $m['direction'] ? 'user' : 'assistant';
		// 1.81.0: grupta yalnız asistana sorulan mesajlar okunur; her mesajın başında yazanın adı.
		$gm = $group ? flxc_decode( $m['meta'] ) : array();
		if ( $group && 'user' === $role && empty( $gm['g_ask'] ) ) {
			continue;
		}
		// 1.55.4: uzun aradan sonra gelen mesaj yeni bir konuşmadır; öncesi yalnız bağlam.
		if ( 'user' === $role && $last && (int) $m['ts'] - $last >= $gap && '' === $note ) {
			$note = flxc_bot_old_talk_note( 'gap' );
		}
		$last = (int) $m['ts'];
		$text = flxc_preview_text( $m );
		if ( 'text' !== $m['type'] ) {
			$text = '[' . $text . ']' . ( '' !== trim( (string) $m['body'] ) && $m['body'] !== flxc_preview_text( $m ) ? ' ' . $m['body'] : '' );
			$rcm  = flxc_decode( $m['meta'] );
			if ( 'audio' === $m['type'] ) {
				$text = flxc_voice_model_text( $m, $rcm );
			}
			if ( 'contact' === $m['type'] ) {
				$text = '[' . __( 'Contact card', 'flx-chat' ) . '] ' . flxc_contact_card_text( $m['body'], $rcm );
			}
			if ( ! empty( $rcm['rcheck']['verdict'] ) && 'skipped' !== $rcm['rcheck']['verdict'] ) {
				$text .= ' (' . __( 'automatic receipt check', 'flx-chat' ) . ': ' . flxc_rcheck_summary( $rcm['rcheck'] ) . ')';
			}
		} elseif ( 'user' === $role && false !== strpos( (string) $m['meta'], '"rcheck"' ) ) {
			$text .= ' (' . __( 'automatic receipt check', 'flx-chat' ) . ': ' . flxc_rcheck_summary( flxc_decode( $m['meta'] )['rcheck'] ) . ')';
		}
		if ( 'out' === $m['direction'] ) {
			$text = flxc_bot_mask_urls( $text );
		}
		if ( 'out' === $m['direction'] && 'bot' !== $m['source'] && (int) $m['user_id'] ) {
			$text = '(' . __( 'agent', 'flx-chat' ) . ') ' . $text;
		}
		if ( $group && 'user' === $role ) {
			$text = '[' . ( '' !== (string) ( $gm['sender'] ?? '' ) ? (string) $gm['sender'] : (string) ( $gm['sender_phone'] ?? '' ) ) . '] ' . $text;
		}
		if ( '' !== $note && 'user' === $role ) {
			$text = $note . "\n" . $text;
			$note = '';
		}
		if ( $prev === $role ) {
			$out[ count( $out ) - 1 ]['content'] .= "\n\n" . $text;
		} else {
			$out[] = array( 'role' => $role, 'content' => $text );
		}
		$prev = $role;
	}
	// 1.56.0: asistanın son mesajına bırakılan 👍 / 👎 tepkisi ve süre dolup yarıda kalan turun özeti.
	$extra = array_filter( array( flxc_bot_reaction_note( (int) $chat['id'] ), flxc_bot_cont_note( flxc_bot_state( $chat ) ) ) );
	if ( $extra ) {
		$note = trim( $note . "\n" . implode( "\n", $extra ) );
	}
	if ( 'user' !== $prev ) {
		$out[] = array( 'role' => 'user', 'content' => '' !== $note ? $note : '…' );
	} elseif ( '' !== $note ) {
		$out[ count( $out ) - 1 ]['content'] .= "\n\n" . $note;
	}
	return $out;
}

/** 1.55.4: eski kayıtlarda "Asistan açıldı (X)" sistem notunun meta'sı yok; metninden tanınır. */
function flxc_bot_is_turn_on_note( $body ) {
	$pre = trim( (string) strstr( __( 'Assistant turned on (%s)', 'flx-chat' ), '(%s)', true ) );
	return '' !== $pre && 0 === strpos( $body, $pre . ' (' );
}

/** 1.55.4: eski konuşma ile yeni mesajı ayıran not; eski şikâyet/devir yeni normal isteği ekibe aktarma nedeni değildir. */
function flxc_bot_old_talk_note( $why ) {
	$head = 'on' === $why
		? '[Sistem notu, kişi yazmadı: ekibimiz asistanı yeniden açtı. Buradan önceki şikâyet, devir ve sorunlar ekip tarafından ele alındı, kapandı sayılır.'
		: '[Sistem notu, kişi yazmadı: bu mesaj uzun bir aradan sonra geldi; yeni bir konuşma başladı.';
	return $head . ' Önceki mesajlar yalnız bağlam içindir: oradaki şikâyet, kızgınlık ya da devir yüzünden ekibe aktarma. Kişinin bundan sonraki mesajlarını kendi başına değerlendir; normal bir istekse (bağış, sertifika, fiyat, dekont) kendin yardımcı ol.]';
}

/* ---------- Araçlar ---------- */

/** Araç tanımı yardımcısı (OpenAI biçimi); personel araçları da kullanır. */
function flxc_bot_tool_def_fn__lazy() {
	return function ( $name, $desc, $props = array(), $req = array() ) {
		return array(
			'type'     => 'function',
			'function' => array(
				'name'        => $name,
				'description' => $desc,
				'parameters'  => array(
					'type'       => 'object',
					'properties' => (object) $props,
					'required'   => $req,
				),
			),
		);
	};
}

/** 1.64.3: araç bu turda modele sunulan listede mi? */
function flxc_bot_tool_offered__lazy( array $tools, $name ) {
	foreach ( $tools as $t ) {
		if ( is_array( $t ) && (string) ( $t['function']['name'] ?? '' ) === (string) $name ) {
			return true;
		}
	}
	return false;
}

/**
 * 1.64.3: araç sonucunun eklediği dosya (`_files`) için gönderilebilir yerel yol. Yalnız geçici klasör ya da
 * yüklemeler klasöründeki okunabilir dosyalar kabul edilir (sitenin başka bir dosyası WhatsApp'a gitmesin).
 */
function flxc_bot_file_path_ok( $path ) {
	$real = '' !== (string) $path ? realpath( (string) $path ) : false;
	if ( ! $real || ! is_file( $real ) || ! is_readable( $real ) ) {
		return '';
	}
	$up    = function_exists( 'wp_upload_dir' ) ? (array) wp_upload_dir( null, false ) : array();
	$roots = array_filter( array( realpath( get_temp_dir() ), ! empty( $up['basedir'] ) ? realpath( (string) $up['basedir'] ) : false ) );
	foreach ( $roots as $root ) {
		if ( 0 === strpos( $real, rtrim( $root, '/\\' ) . DIRECTORY_SEPARATOR ) ) {
			return $real;
		}
	}
	return '';
}

/** Araç tanımı kurucu (eklentilerin flxc_bot_role_tools ile araç eklemesi için). */
function flxc_bot_tool_def( $name, $desc, array $props = array(), array $req = array() ) {
	return array(
		'type'     => 'function',
		'function' => array(
			'name'        => $name,
			'description' => $desc,
			'parameters'  => array(
				'type'       => 'object',
				'properties' => $props ? $props : new stdClass(),
				'required'   => $req,
			),
		),
	);
}

function flxc_bot_tools__lazy() {
	$f = flxc_bot_tool_def_fn();
	$person = array(
		'type'       => 'object',
		'properties' => array(
			'name'     => array( 'type' => 'string' ),
			'phone'    => array( 'type' => 'string' ),
			'email'    => array( 'type' => 'string' ),
			'relation' => array( 'type' => 'string', 'description' => 'Kişiye yakınlığı, söylediyse (ör. annesi, babası, kardeşi, eşi, oğlu, arkadaşı)' ),
			'count'    => array( 'type' => 'integer', 'description' => 'Bu isme kaç adet (fidan); varsayılan 1. "Tamamı X adına" ise adet sayısının tamamı (ör. 100). Aynı ismi tekrar tekrar yazma, count ver.' ),
			'dua_key'  => array( 'type' => 'string', 'description' => 'Bu isme özel dua şablonu (ör. sifa), kaydın geri kalanından farklıysa. Aynıysa verme.' ),
			'numbered' => array( 'type' => 'boolean', 'description' => 'count>1 olan aynı isimdeki kayıtlar numaralansın mı ("Sahibi niyetine 1", "Sahibi niyetine 2"…). "Sahibi niyetine 10 tane", "1\'den 10\'a" gibi isteklerde true; gerçek bir kişi adına birden çok adette verme.' ),
		),
		'required'   => array( 'name' ),
	);
	$list = array(
		$f(
			'save_details',
			'Kişinin hitabını, ad soyadını ve/veya e-postasını kaydeder. Kişi kendi adını söylediğinde ("benim adım X", "ben X") hemen çağır: kişi kaydındaki ad boşsa bu adla dolar; kayıttaki adı düzeltiyorsa correct_name=true ver. Başkası adına (sertifika, yakını) verilen isimleri buraya yazma. Adını vermek istemezse no_name=true. Yeni e-posta önce kişiye doğrulatılır: need_confirm dönerse adresi aynen yazıp sor, kişi onaylayınca confirmed=true ile yeniden çağır.',
			array(
				'name'      => array( 'type' => 'string', 'description' => 'Kişinin istediği hitap, olduğu gibi (ör. Ahmet, Ayşe Hanım, Patron)' ),
				'full_name' => array( 'type' => 'string', 'description' => 'Ad soyad (bağış kaydı ve sertifikada yazar)' ),
				'email'     => array( 'type' => 'string', 'description' => 'E-posta; ilk çağrıda kaydedilmez, kişiye doğrulatılır (need_confirm)' ),
				'phone'     => array( 'type' => 'string', 'description' => 'Yalnız kişinin numarası bize görünmüyorsa: sertifikaların gönderilmesini istediği telefon ("bu numaraya gönderin")' ),
				'no_name'      => array( 'type' => 'boolean' ),
				'confirmed'    => array( 'type' => 'boolean', 'description' => 'Kişi e-posta adresinin doğru olduğunu onayladıktan sonra true' ),
				'correct_name' => array( 'type' => 'boolean', 'description' => 'Kişi KENDİ adının kayıtta yanlış/eksik olduğunu açıkça söyleyip düzelttiyse true (ör. "adım Ayşe değil Ayşegül", "soyadım yanlış yazılmış"). Başkası adına bağışta verilen isimler için ASLA kullanma.' ),
			)
		),
		$f(
			'send_price_list',
			'Bağış seçenekleri ve fiyatlarını hazır bir mesaj olarak gönderir. type_id verilmezse tüm açık türler.',
			array( 'type_id' => array( 'type' => 'integer' ) )
		),
		$f(
			'set_order',
			'Bağış seçimini kaydeder/günceller ve özet döndürür. Serbest tutarlı türde option yerine amount ver.',
			array(
				'type_id'       => array( 'type' => 'integer' ),
				'option'        => array( 'type' => 'string', 'description' => 'Seçenek anahtarı' ),
				'quantity'      => array( 'type' => 'integer' ),
				'amount'        => array( 'type' => 'number', 'description' => 'Yalnız serbest tutar için' ),
				'unit_price'    => array( 'type' => 'number', 'description' => 'Yalnız başlangıç fiyatlı türde ve kişi/personel adet başına daha yüksek tutar söylediyse (ör. 7000); boşsa seçeneğin fiyatı. Başlangıç fiyatının altı kabul edilmez.' ),
				'extras'        => array( 'type' => 'array', 'items' => array( 'type' => 'object', 'properties' => array( 'key' => array( 'type' => 'string', 'description' => 'Ek bağış anahtarı (donation_options, ör. zekat)' ), 'amount' => array( 'type' => 'number' ) ), 'required' => array( 'key', 'amount' ) ), 'description' => 'Türün ek bağışları (ör. "6.000 + 1.000 zekât" → [{key: zekat, amount: 1000}]); yalnız kişi/personel istediyse. Tutara eklenir, ayrı izlenir.' ),
				'beneficiaries' => array( 'type' => 'array', 'items' => $person, 'description' => 'Başkası adına ise kişiler: her isim bir öğe, o isme düşen adet count ile (tamamı tek kişi/firma adınaysa count=adet; tek isim verip count yazmazsan adetlerin tamamı o isme yazılır, yalnız bir kısmı o isimse count ver). Sertifikalı türde her isme ayrı sertifika, kurban gibi takipli türde her adede ayrı kayıt çıkar; ödeme tektir (ayrı bağış açma). İsim verilmeyen adetler ödeyecek kişi adına yazılır.' ),
				'dua_key'       => array( 'type' => 'string', 'description' => 'Kurban gibi dua metni olan türde: dua şablon anahtarı (ör. nafile, adak, akika, sifa, sukur, sukur-ev, sukur-arac, sukur-evlat, custom). Dua türünü değiştirirken bunu ver, dua_text boş bırak ki yeni şablonun metni yüklensin.' ),
				'dua_text'      => array( 'type' => 'string', 'description' => 'Kurban gibi dua metni olan türde: kişinin kendi yazdığı ya da revize ettirdiği tam dua metni. Boşsa seçilen dua şablonunun metni kullanılır.' ),
				'refs'          => flxc_bot_refs_schema(),
			),
			array( 'type_id' )
		),
		$f(
			'edit_dua',
			'Özetteki dua metnini değiştirir (bağış özeti ya da personel özeti). rows: yalnız belirli satırlar (özetteki / tablodaki sıra no; "12. kurban" → [12], "en alttaki / sonuncu" → [adet], "Ceylan Aktaş\'ınki" → o ismin sıra no\'su); verilmezse tüm kayıt. mode=type: o satırların dua türünü değiştirir (dua_key ver, ör. sifa), metin şablondan gelir. mode=add: kişi mevcut duaya ekleme / küçük değişiklik istedi ("kardeşlerini ve teyzelerini de ekle", "anneme şifa da olsun"); request alanına isteği kişinin sözleriyle yaz. Sistem ayrı bir çağrıyla mevcut metni KORUYARAK yalnız eklemeyi yapar; metni sen yazma. mode=replace: kişi (ya da personel) kendi dua metninin tamamını yazdı; text alanına aynen ver. Yeni özet sistemce gönderilir, dua metnini tekrar yazma.',
			array(
				'mode'    => array( 'type' => 'string', 'enum' => array( 'add', 'replace', 'type' ) ),
				'rows'    => array( 'type' => 'array', 'items' => array( 'type' => 'integer' ), 'description' => 'Yalnız bu satırlar (1\'den başlayan sıra no); boş = tüm kayıt' ),
				'dua_key' => array( 'type' => 'string', 'description' => 'mode=type: yeni dua şablonu (nafile, adak, akika, sifa, sukur…)' ),
				'request' => array( 'type' => 'string', 'description' => 'mode=add: istenen ekleme / değişiklik (kişinin sözleri, kısaca)' ),
				'text'    => array( 'type' => 'string', 'description' => 'mode=replace: kişinin yazdığı tam dua metni, değiştirmeden' ),
			),
			array( 'mode' )
		),
		$f(
			'create_donation',
			'Kişi özeti açıkça onayladıktan sonra bekleyen bağış kaydını (sipariş) açar; kişinin kendi ödeme linki ve bilgileri sistem tarafından ayrı mesajlarla gönderilir.',
			array(
				'confirmed'     => array( 'type' => 'boolean', 'description' => 'Kişi onayladı mı' ),
				'proxy_consent' => array( 'type' => 'boolean', 'description' => 'Vekâlet isteyen türde: kişi özetteki vekâlet metnini okuyup açıkça onayladı mı ("vekâleti verdim", "vekaleti verdim", "onaylıyorum", "kabul ediyorum", "evet", "tamam", "uygun", "I agree", "I give my proxy" vb. tüm açık onaylar kabul edilir). Kişi vekâleti şimdi vermiyorsa ("sonra", "önce eşime soracağım") false: kayıt yine açılır, vekâlet sonra give_proxy ile eklenir.' ),
				'method'        => array( 'type' => 'string', 'enum' => array( 'card', 'havale', 'choose' ), 'description' => 'Kişi kartla mı havale/EFT ile mi ödeyecek; söylemediyse choose (ikisini de seçebileceği sayfa)' ),
				'update'        => array( 'type' => 'boolean', 'description' => 'Kişinin bu sohbette açılmış ÖDENMEMİŞ bağışı değişiyorsa (isim / adet eklendi ya da çıkarıldı, tür değişti) true: yeni kayıt açılır, eskisi iptal edilir, yeni link gider.' ),
				'separate'      => array( 'type' => 'boolean', 'description' => 'Ödenmemiş bağışı dururken kişi açıkça ikinci, ayrı bir bağış daha istiyorsa true.' ),
				'pay_rest'      => array( 'type' => 'boolean', 'description' => 'Kişi önden ödemiş ama ödemesi bu bağıştan az: kalanı ayrıca göndereceğini söylediyse true.' ),
			),
			array( 'confirmed' )
		),
		$f(
			'payment_link',
			'Açılan bağışın ödeme linkini yeniden gönderir ya da ödeme yöntemini değiştirir (kişi "kartla ödeyeyim", "havale yapacağım", "linki tekrar atar mısın" derse).',
			array( 'method' => array( 'type' => 'string', 'enum' => array( 'card', 'havale', 'choose' ) ) ),
			array( 'method' )
		),
		$f(
			'give_proxy',
			'Kurban vekâleti sonradan: kaydı vekâletsiz açılmış bağışa vekâleti ekler. Önce confirmed=false ile çağır: sistem vekâlet metnini ve vekâlet onay sorusunu kişiye gönderir. Kişi açıkça onaylayınca ("vekâleti verdim", "onaylıyorum", "kabul ediyorum", "evet", "tamam", "I give my proxy", "I agree") confirmed=true.',
			array(
				'donation'  => array( 'type' => 'string', 'description' => 'Bağış/sipariş no; boşsa vekâleti eksik tek bağış' ),
				'confirmed' => array( 'type' => 'boolean' ),
			),
			array( 'confirmed' )
		),
		$f(
			'cancel_donation',
			'Kişinin ÖDENMEMİŞ bağışını (sipariş) iptal eder. Önce confirmed=false ile çağır: sistem kişiye onay sorusunu gönderir. Kişi onaylayınca confirmed=true. Ödenmiş bağış iptal edilmez.',
			array(
				'donation'  => array( 'type' => 'string', 'description' => 'Bağış/sipariş no (ör. 1007 ya da YT1007); boşsa bu sohbette açılan ya da tek bekleyen bağış' ),
				'confirmed' => array( 'type' => 'boolean' ),
				'reason'    => array( 'type' => 'string', 'description' => 'Kişi nedenini söylediyse, kısaca' ),
			),
			array( 'confirmed' )
		),
		$f(
			'handoff',
			'Konuşmayı ekipten bir temsilciye devreder; asistan bu sohbette susar. reason ekibe giden nottur: kişiyi adıyla ya da "bağışçı" diye an (yazan kişi personel araçlarıyla konuşmuyorsa "personel" deme). donation_options\'ta olmayan bir bağış türü ilk kez sorulduğunda çağırma: önce o türde yardımcı olamadığını söyleyip donation_options\'taki türleri öner; kişi ısrar ederse çağır.',
			array( 'reason' => array( 'type' => 'string' ) ),
			array( 'reason' )
		),
		$f(
			'team_note',
			'Sohbeti DEVRETMEDEN ekibe bilgi notu bırakır; asistan konuşmaya devam eder. Kişi bağışının / kurbanının ne zaman yapılacağını, videosunun ne zaman geleceğini sorduğunda, "bugün yapılsın", "şunları da yaptırır mısınız" gibi ekibin bilmesi gereken bir istek ilettiğinde kullan: kişiye kısa ve güven veren cevabı sen yaz (ör. "En kısa sürede ilgili arkadaşlarımıza iletiyorum, videolarınızı size ulaştıracağız"), notu çağırarak ekibe bildir. note: ekibe giden kısa not (kişiyi adıyla an, ne istediğini ve varsa kodları / adetleri yaz).',
			array( 'note' => array( 'type' => 'string' ) ),
			array( 'note' )
		),
	);
	$list[] = $f(
		'opt_out',
		'Kişi bizden artık hiç mesaj almak istemediğini açıkça söylerse (bana yazmayın, rahatsız etmeyin, listeden çıkarın, STOP) çağır. Kişi kara listeye alınır, ona WhatsApp, e-posta ya da SMS gitmez; onay mesajı otomatik gider.',
		array( 'reason' => array( 'type' => 'string', 'description' => 'Kişinin söylediği, kısaca' ) )
	);
	if ( ( function_exists( 'flxc_flxb_on' ) && flxc_flxb_on() ) || ( function_exists( 'flxc_flxs_on' ) && flxc_flxs_on() ) ) {
		$list[] = $f( 'my_records', 'Yazan kişinin kendi bağış, fidan ve sertifika kayıtlarını ve durumlarını getirir (yazdığı WhatsApp numarasına, kodla doğrulanmış numara/e-postalarına ve bu sohbette açılan bağışa bağlı kayıtlar; başka kişi sorgulanamaz).' );
		if ( flxc_flxs_on() && function_exists( 'flxs_send_certificate' ) ) {
			$list[] = $f(
				'certificate_resend',
				'Kişinin kendi sertifikasını yeniden gönderir: bu WhatsApp sohbetine linkiyle (varsayılan) ya da kişinin doğrulanmış/kayıtlı e-postasına; PDF de eklenir. Kişi sertifikalarını, belgesini ya da PDF\'ini isteyince çağır; bağış birden çok kişi adınaysa ve belirli birini istemediyse all=true. Yalnız my_records\'ta görünen sertifikalar.',
				array(
					'number'  => array( 'type' => 'string', 'description' => 'Sertifika no; boşsa en son sertifika' ),
					'all'     => array( 'type' => 'boolean', 'description' => 'Son bağıştaki bütün kişilerin sertifikaları' ),
					'channel' => array( 'type' => 'string', 'enum' => array( 'whatsapp', 'email' ) ),
				),
				array()
			);
		}
		if ( function_exists( 'flxc_verify_on' ) && flxc_verify_on() ) {
			$list = array_merge( $list, flxc_verify_tools( $f ) );
		}
	}
	if ( function_exists( 'flxc_dekont_tool_def' ) ) {
		$list[] = flxc_dekont_tool_def( $f );
	}
	$list = array_merge( $list, flxc_bot_info_tools( $f ) );
	$list = flxc_bot_cur_tool_defs( $list, $f ); // 1.55.0
	$list = array_merge( $list, flxc_bot_close_tools( $f ) );
	if ( function_exists( 'flxc_rem_on' ) && flxc_rem_on() ) {
		$list = array_merge( $list, flxc_rem_tools( $f ) );
	}
	if ( function_exists( 'flxc_site_on' ) && flxc_site_on() && flxc_site_types() ) {
		$list[] = flxc_site_tool_def( $f );
	}
	if ( function_exists( 'flxc_mem_on' ) && flxc_mem_on() ) {
		$list = array_merge( $list, flxc_mem_tools( $f ) );
	}
	if ( function_exists( 'flxc_bot_has_tool_docs' ) && flxc_bot_has_tool_docs() ) {
		$list[] = $f( 'read_doc', 'Başvuru belgelerinden birini okur (talimattaki listede yazan slug ile).', array( 'slug' => array( 'type' => 'string' ) ), array( 'slug' ) );
	}
	/**
	 * 1.50.0: other plugins add their own assistant tools (OpenAI format, build them with $f).
	 * Answer the call with the `flxc_bot_tool_call` filter.
	 */
	// 1.52.0: hazır mesaj gönderen araçlara kişinin dili (lang).
	return array_values( flxc_bot_lang_tool_defs( (array) apply_filters( 'flxc_bot_tools', $list, $f ) ) );
}

/** 1.41.0: "Selma", "Ayşe Nur" gibi düz ad mı (hitap, lakap, unvan değil)? */
function flxc_bot_plain_name( $name ) {
	$name = trim( (string) $name );
	if ( ! preg_match( '/^[\p{L}\'\- ]{2,40}$/u', $name ) || count( explode( ' ', $name ) ) > 3 ) {
		return false;
	}
	$words = array( 'bey', 'hanım', 'hanim', 'abi', 'abla', 'hoca', 'hocam', 'patron', 'amca', 'teyze', 'dayı', 'hacı', 'haci', 'usta', 'efendi', 'kardeş', 'kardes', 'dr', 'av', 'mr', 'mrs', 'ms', 'sir' );
	foreach ( explode( ' ', flxc_bot_lower( $name ) ) as $w ) {
		if ( in_array( $w, $words, true ) ) {
			return false;
		}
	}
	return true;
}

/**
 * 1.41.0: kişinin kendi söylediği ad kişi kaydına (sohbet adı) yazılır ve değişiklik geçmişine "Asistan" olarak düşer.
 * Ad boşsa doldurulur; kayıttaki ad yalnız ilk ad ise ("Selma" → "Selma Öztürk") tamamlanır; başka bir adın
 * üzerine yalnız kişi açıkça düzelttiyse ($correct) yazılır. Personel sohbetinde ad kullanıcı hesabından gelir, değişmez.
 */
function flxc_bot_set_contact_name( $chat, $name, $correct = false ) {
	$fresh = flxc_get_chat( (int) $chat['id'] );
	if ( ! $fresh || ! function_exists( 'flxc_fill_chat_name' ) ) {
		return false;
	}
	if ( function_exists( 'flxc_staff_identity' ) && flxc_staff_identity( $fresh, flxc_bot_state( $fresh ) ) ) {
		return false;
	}
	$cur   = trim( (string) $fresh['name'] );
	$lower = flxc_bot_lower( $cur );
	$new   = flxc_bot_lower( trim( (string) $name ) );
	$grow  = '' !== $cur && 0 === strpos( $new, $lower . ' ' );
	if ( '' !== $cur && ! $grow && ! $correct ) {
		return false;
	}
	if ( '' !== $cur && 0 === strpos( $lower . ' ', $new . ' ' ) ) {
		return false; // Kayıtta zaten daha uzun hali var ("Selma Öztürk" varken "Selma").
	}
	$note = '' === $cur ? __( 'The contact said their name in the chat', 'flx-chat' ) : ( $correct ? __( 'The contact corrected their name in the chat', 'flx-chat' ) : __( 'The contact gave their full name in the chat', 'flx-chat' ) );
	return flxc_fill_chat_name( $fresh, $name, array( 'source' => 'ai', 'user_id' => 0, 'note' => $note ), true );
}

function flxc_bot_tool( $name, array $a, $chat, array &$ctx ) {
	// Test sohbetinde durum istemcide tutulur; hiçbir kayıt açılmaz, mesaj gitmez.
	$sandbox = ! empty( $ctx['sandbox'] );
	$state   = $sandbox ? $ctx['sandbox']['state'] : flxc_bot_state( flxc_get_chat( $chat['id'] ) );
	$save    = function ( $state ) use ( $sandbox, $chat, &$ctx ) {
		if ( $sandbox ) {
			$ctx['sandbox']['state'] = $state;
		} else {
			flxc_bot_save_state( $chat['id'], $state );
		}
	};
	// 1.55.0: fiyatlar kişinin para biriminde (personel araçları türlerin kendi para biriminde).
	flxc_bot_cur_set( 0 === strpos( $name, 'staff_' ) ? '' : flxc_bot_state_cur( $state ) );
	if ( 0 === strpos( $name, 'staff_' ) && function_exists( 'flxc_staff_tool' ) ) {
		return flxc_staff_tool( $name, $a, $chat, $state, $ctx, $sandbox, $save );
	}
	/**
	 * 1.50.0: a tool added with `flxc_bot_tools` is answered here. Return an array (the tool result the
	 * model reads, e.g. [ 'ok' => true, ... ] or [ 'ok' => false, 'error' => '...' ]); null leaves it to Flux Chat.
	 * $sandbox is true in the assistant's test chat: change nothing and send nothing then.
	 */
	$pre = apply_filters( 'flxc_bot_tool_call', null, $name, $a, $chat, $state, $sandbox );
	if ( is_array( $pre ) ) {
		if ( isset( $pre['_state'] ) && is_array( $pre['_state'] ) ) {
			$state = $pre['_state'];
			$save( $state );
			unset( $pre['_state'] );
		}
		if ( ! empty( $pre['_after'] ) ) {
			foreach ( (array) $pre['_after'] as $am ) {
				$ctx['after'][] = (string) $am;
			}
			unset( $pre['_after'] );
		}
		if ( ! empty( $pre['_files'] ) ) {
			foreach ( (array) $pre['_files'] as $af ) {
				if ( is_array( $af ) ) {
					$ctx['files'][] = $af;
				}
			}
			unset( $pre['_files'] );
		}
		return $pre;
	}
	switch ( $name ) {
		case 'save_details':
			if ( ! empty( $a['name'] ) ) {
				$state['name']    = mb_substr( sanitize_text_field( (string) $a['name'] ), 0, 60 );
				$state['no_name'] = 0;
				// 1.41.0: yalnız ad ("benim adım Selma") da kişi adı boşsa kayda geçer; hitap/lakap geçmez.
				if ( ! $sandbox && empty( $a['full_name'] ) && flxc_bot_plain_name( $state['name'] ) ) {
					flxc_bot_set_contact_name( $chat, $state['name'], ! empty( $a['correct_name'] ) );
				}
			} elseif ( ! empty( $a['no_name'] ) ) {
				$state['no_name'] = 1;
			}
			if ( ! empty( $a['full_name'] ) ) {
				$full = trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( (string) $a['full_name'] ) ) );
				// Yalnız ad soyada benzeyen metin kabul edilir (2-5 kelime, harf); sohbet adı boşsa o da olur.
				if ( preg_match( '/^[\p{L}\.\'\- ]{3,70}$/u', $full ) && count( explode( ' ', $full ) ) >= 2 && count( explode( ' ', $full ) ) <= 5 ) {
					$state['full'] = $full;
					if ( ! $sandbox ) {
						flxc_bot_set_contact_name( $chat, $full, ! empty( $a['correct_name'] ) );
					}
				} else {
					return array( 'ok' => false, 'error' => 'Ad soyad anlaşılamadı; kişiden adını ve soyadını yazmasını kibarca iste.' );
				}
			}
			$phone_r = array();
			if ( ! empty( $a['phone'] ) ) {
				$phone_r = flxc_prepaid_save_phone( $chat, $state, $a['phone'], $sandbox );
				if ( empty( $phone_r['ok'] ) ) {
					$save( $state );
					return $phone_r;
				}
			}
			if ( ! empty( $a['email'] ) ) {
				$email = sanitize_email( (string) $a['email'] );
				if ( ! is_email( $email ) ) {
					return array( 'ok' => false, 'error' => 'E-posta adresi geçersiz görünüyor, kişiden kontrol etmesini iste.' );
				}
				// 1.20.0 (Ahmet): e-posta her zaman kişiye bir kez daha doğrulatılır; onaylayınca kaydedilir.
				if ( strtolower( $email ) !== strtolower( (string) $state['email'] ) ) {
					$same = strtolower( $email ) === strtolower( (string) ( $state['email_pending'] ?? '' ) );
					if ( empty( $a['confirmed'] ) || ! $same || ! empty( $ctx['contact_asked'] ) ) {
						$state['email_pending'] = $email;
						$save( $state );
						$ctx['contact_asked'] = true;
						return array( 'ok' => true, 'need_confirm' => true, 'email' => $email, 'note' => 'E-posta henüz kaydedilmedi' . ( ! empty( $a['name'] ) || ! empty( $a['full_name'] ) ? ' (ad bilgisi kaydedildi)' : '' ) . '. Kişiye adresi aynen yazıp doğru olup olmadığını sor (ör. "E-posta adresiniz ' . $email . ', doğru mu?"). Kişi onaylarsa save_details(email, confirmed=true) çağır ve kaldığın yerden devam et; düzeltirse yeni adresle tekrar çağır. Bu soruyu sorarken başka işlem yapma.' );
					}
				}
				$state['email'] = $email;
				unset( $state['email_pending'] );
			}
			$save( $state );
			if ( ! $sandbox && function_exists( 'flxc_mem_on' ) && flxc_mem_on() ) {
				// Sohbet geçmişi temizlense de hatırlansın.
				foreach ( array( 'hitap' => $a['name'] ?? '', 'ad soyad' => $state['full'], 'e-posta' => $state['email'] ) as $mk => $mv ) {
					if ( '' !== (string) $mv && ( 'hitap' !== $mk || ! empty( $a['name'] ) ) ) {
						flxc_mem_set( $chat, $mk, 'hitap' === $mk ? $state['name'] : $mv, 'bot' );
					}
				}
			}
			// 3.1.0: sohbette verilen e-posta ödenmemiş siparişe de yazılır; yoksa kart sayfası "mail boş" hatası vermeye devam ediyordu.
			if ( ! $sandbox && ! empty( $a['email'] ) && flxc_bot_order_email( $state ) ) {
				return array( 'ok' => true, 'order_updated' => true, 'note' => 'E-posta kaydedildi ve ödenmemiş siparişe yazıldı. Kişi kartla ödemede hata aldıysa ya da ödemeye devam edecekse payment_link ile linki yeniden gönder.' );
			}
			return $phone_r ? $phone_r : array( 'ok' => true );

		case 'set_currency':
			return flxc_bot_cur_tool( $a, $chat, $state, $sandbox, $save );

		case 'send_price_list':
			$gate = flxc_bot_cur_gate( $state );
			if ( $gate ) {
				return $gate;
			}
			$text = flxc_bot_price_text( (int) ( $a['type_id'] ?? 0 ) );
			if ( '' === $text ) {
				return array( 'ok' => false, 'error' => 'Şu an sunulacak bağış seçeneği yok. handoff çağır.' );
			}
			$ctx['after'][] = $text;
			if ( ! $sandbox ) {
				flxc_bot_stat_add( array( 'price' => 1, 'pl' => (int) $chat['id'] ) );
			}
			return array( 'ok' => true, 'note' => 'Liste senin mesajından hemen sonra gönderilecek. Listeyi tekrar yazma.' );

		case 'edit_dua':
			return flxc_bot_edit_dua( $a, $chat, $state, $ctx, $sandbox, $save );

		case 'set_order':
			$gate = flxc_bot_cur_gate( $state );
			if ( $gate ) {
				return $gate;
			}
			// 1.73.0: düzenlenmiş / kişinin kendi duası, aynı tür ve niyette set_order yeniden çağrılınca (ör. referans eklenince) kaybolmaz.
			$prev = (array) ( $state['order'] ?? array() );
			if ( '' === trim( (string) ( $a['dua_text'] ?? '' ) ) && ! empty( $prev['dua_custom'] ) && ! flxc_bot_same_order( $state ) && (int) ( $prev['type'] ?? 0 ) === (int) ( $a['type_id'] ?? 0 ) && ( empty( $a['dua_key'] ) || sanitize_key( (string) $a['dua_key'] ) === (string) ( $prev['dua_key'] ?? '' ) ) ) {
				$a['dua_text'] = (string) ( $prev['dua_text'] ?? '' );
				$a['dua_key']  = (string) ( $prev['dua_key'] ?? '' );
			}
			// 1.74.0: satıra özel dualar aynı türde özet yeniden hazırlanınca korunur.
			if ( ! empty( $prev['row_duas'] ) && ! flxc_bot_same_order( $state ) && (int) ( $prev['type'] ?? 0 ) === (int) ( $a['type_id'] ?? 0 ) ) {
				$a['row_duas'] = (array) $prev['row_duas'];
			}
			$o = flxc_bot_build_order( $a + array( 'donor_name' => (string) ( $state['full'] ?? '' ) ) );
			if ( is_wp_error( $o ) ) {
				return array( 'ok' => false, 'error' => $o->get_error_message() );
			}
			$state['order']    = $o;
			$state['order_at'] = time();
			$save( $state );
			$sum_state = $state + ( ! empty( $chat['phone'] ) ? array( 'payer_phone' => (string) $chat['phone'] ) : array() );
			// 1.72.0: ödeyecek kişide ad hep görünsün; ad soyad kaydı yoksa sohbetteki ad (kayıtta da o kullanılır).
			if ( '' === trim( (string) ( $sum_state['full'] ?? '' ) ) ) {
				$sum_state['full'] = flxc_bot_payer_display( $chat );
			}
			flxc_bot_queue_order_summary( $ctx, $o, $sum_state );
			$pre_note = flxc_prepaid_order_note( $state );
			return array(
				'ok'      => true,
				'sent'    => 'summary_after',
				'summary' => flxc_bot_order_brief( $o, $sum_state ),
				'note'    => ( '' !== $pre_note ? $pre_note . ' ' : '' ) . 'Tam özet, dua metni ve vekâlet metni sistem tarafından bu mesajın hemen ardından gönderilecek; bunları tekrar yazma. Yalnız tek kısa cümleyle özeti sunduğunu (ve isterse dua/bilgi değiştirebileceğini) belirt.',
			);

		case 'create_donation':
			if ( empty( $a['confirmed'] ) ) {
				return array( 'ok' => false, 'error' => 'Önce özeti gösterip onay al.' );
			}
			if ( ! $state['order'] ) {
				return array( 'ok' => false, 'error' => 'Önce set_order ile bağış seçimini kaydet.' );
			}
			if ( flxc_bot_cur_multi() && '' !== flxc_bot_state_cur( $state ) && strtoupper( (string) $state['order']['currency'] ) !== flxc_bot_state_cur( $state ) ) {
				return array( 'ok' => false, 'error' => 'Seçili bağış başka para biriminde (' . $state['order']['currency'] . '); kişinin para birimi ' . flxc_bot_state_cur( $state ) . '. set_order\'ı yeniden çağırıp yeni özeti göster, onay al.' );
			}
			if ( $state['donation'] && flxc_bot_same_order( $state ) ) {
				return array( 'ok' => true, 'note' => 'Bu bağış kaydı zaten oluşturuldu (#' . $state['donation'] . '). Ödeme bilgileri gönderildi.' );
			}
			// 3.4.0: önden ödenen tutar bu bağışa yetmiyorsa kişi kararını söylemeden kayıt açılmaz.
			$prepaid = flxc_prepaid_sum( $state )['n'] > 0;
			$block   = $prepaid ? flxc_prepaid_block( $state, $a ) : '';
			if ( '' !== $block ) {
				return array( 'ok' => false, 'error' => $block );
			}
			// 3.1.0 (Ahmet): kişi ödemediği bağışı değiştirdiyse (isim, adet) ikinci bir ödenecek kayıt açık kalmaz; eskisi iptal edilir.
			$replace = 0;
			$open    = flxc_bot_open_donation( $state, $sandbox );
			if ( $open['id'] && empty( $a['separate'] ) ) {
				if ( '' !== $open['lock'] ) {
					return array( 'ok' => false, 'error' => $open['lock'] );
				}
				if ( empty( $a['update'] ) ) {
					return array( 'ok' => false, 'error' => 'Kişinin ödenmemiş #' . $open['id'] . ' kaydı var. Bu özet onun yerine geçiyorsa (isim / adet eklendi, tür ya da tutar değişti) create_donation\'ı hemen update=true ile çağır: eskisi iptal olur, yeni link gider. Kişi ayrıca ikinci bir bağış yapıyorsa separate=true. Konuşmadan belli değilse kişiye sor.' );
				}
				$replace = $open['id'];
			}
			// 1.58.0 (Ahmet): vekâlet kayıttan sonra da verilebilir. Kişi şimdi vermezse kayıt vekâletsiz açılır,
			// asistan sonra sorar (give_proxy); personel de panelden ya da kendi sohbetinden "vekâleti aldım" der.
			$no_proxy = ! empty( $state['order']['proxy'] ) && empty( $a['proxy_consent'] );
			if ( $sandbox ) {
				// Test bağışları yalnız test durumunda tutulur (flxc_bot_sandbox_donation); gerçek kayıt açılmaz.
				$method  = flxc_pay_default_method( (string) ( $a['method'] ?? '' ) );
				$tid     = flxc_bot_sandbox_donation( $state, $method );
				$gone    = $replace && flxc_bot_cancel_replaced( $replace, $tid, $chat, $state, true );
				if ( $no_proxy ) {
					$state['tdons'][ array_key_last( $state['tdons'] ) ]['proxy_missing'] = true;
				}
				$display = '' !== $state['full'] ? $state['full'] : __( 'Test', 'flx-chat' );
				$pay     = flxc_bot_sandbox_pay( $tid, $method );
				$state['pay_method'] = $method;
				if ( $prepaid ) {
					$pnote = flxc_prepaid_attach( $chat, $state, $tid, $ctx, true );
					$save( $state );
					return array( 'ok' => true, 'donation' => $tid, 'proxy' => $no_proxy ? 'missing' : '', 'note' => $pnote );
				}
				$save( $state );
				foreach ( flxc_bot_payment_messages( $state['order'], $display, $pay ) as $t ) {
					$ctx['after'][] = $t;
				}
				return array( 'ok' => true, 'donation' => $tid, 'method' => $method, 'replaced' => $gone ? $replace : 0, 'proxy' => $no_proxy ? 'missing' : '', 'note' => ( $gone ? flxc_bot_replaced_note() : '' ) . ( $no_proxy ? 'Kayıt VEKÂLETSİZ açıldı: kurban vekâleti verilene kadar uygulama yerine gönderilmez. Kişiye vekâleti istediği zaman bu sohbetten verebileceğini kısaca söyle; verirse give_proxy. ' : '' ) . 'Kayıt açıldı. Ödeme linki ve bilgiler senin mesajından sonra ayrı mesajlarla gidecek; sen bunları yazma.' );
			}
			if ( ! flxc_flxb_on() ) {
				return array( 'ok' => false, 'error' => 'Bağış sistemi kapalı. handoff çağır.' );
			}
			$o = $state['order'];
			list( $names, $contacts ) = flxc_bot_benef_lines( $o );
			// Kayıtta ad soyad; yoksa sohbet adı, o da yoksa WhatsApp adı. Hitap ("Patron" gibi) kayda yazılmaz.
			$display = '' !== $state['full'] ? $state['full'] : ( '' !== (string) $chat['name'] ? $chat['name'] : (string) $chat['push_name'] );
			if ( '' === trim( $display ) ) {
				return array( 'ok' => false, 'error' => 'Kayıt için ad soyad gerekli; kişiden iste ve save_details(full_name) ile kaydet.' );
			}
			$res     = flxc_create_donation(
				array(
					'type_id'              => $o['type'],
					'option_key'           => $o['option'],
					'quantity'             => $o['qty'],
					'amount'               => $o['amount'],
					'unit_price'           => (float) ( $o['unit_price'] ?? 0 ), // 1.82.0: başlangıç fiyatı üstü
					'extras'               => (array) ( $o['extras'] ?? array() ),
					'currency'             => $o['currency'], // 1.55.0: kişinin para birimi
					'status'               => 'pending',
					'method'               => 'bank_transfer',
					'name'                 => $display,
					'phone'                => flxc_prepaid_phone( $chat, $state, $display ), // 3.4.0: numara gizliyse kişinin verdiği
					// "E-postama bilgi gelmesin" diyenin e-postası kayda yazılmaz.
					'email'                => 'hayır' === ( $state['email_notify'] ?? '' ) ? '' : $state['email'],
					'beneficiaries'        => implode( "\n", $names ),
					'beneficiary_contacts' => $contacts,
					'ref_contacts'         => (array) ( $o['refs'] ?? array() ),
					'dua_rows'             => ! empty( $o['row_duas'] ) ? flxc_bot_order_rows( $o, array( 'full' => $display ) ) : array(),
					'note'                 => flxc_prepaid_record_note( $chat, $state ),
					'user_id'              => 0,
					'source_detail'        => 'flx-chat-bot',
					'proxy_consent'        => ! empty( $state['order']['proxy'] ) && ! empty( $a['proxy_consent'] ),
					'dua_key'              => (string) ( $o['dua_key'] ?? '' ),
					'dua_text'             => (string) ( $o['dua_text'] ?? '' ),
					'dua_custom'           => ! empty( $o['dua_custom'] ),
					// 1.52.0: bağışın dili (Flux Donate meta.lang): sertifika / bilgilendirme mesajları da bu dilde.
					'lang'                 => ! empty( $state['lang'] ) ? flxc_bot_state_lang( $state ) : '',
				),
				$chat
			);
			if ( is_wp_error( $res ) ) {
				return array( 'ok' => false, 'error' => $res->get_error_message() . ' — handoff çağır.' );
			}
			$state['donation'] = (int) $res['donation']['id'];
			if ( $no_proxy ) {
				flxc_bot_proxy_wait( $state, $state['donation'] );
			}
			flxc_mem_save_benef( $chat, (array) $o['benef'], $display );
			$state['done_sig'] = md5( wp_json_encode( $o ) );
			$gone              = $replace && flxc_bot_cancel_replaced( $replace, $state['donation'], $chat, $state, false );
			flxc_bot_stat_donation( $state['donation'] );
			$pay = flxc_bot_pay( $state['donation'], $prepaid ? 'havale' : (string) ( $a['method'] ?? '' ) );
			$state['pay_method'] = $pay ? $pay['method'] : 'havale';
			if ( $prepaid ) {
				$pnote = flxc_prepaid_attach( $chat, $state, $state['donation'], $ctx, false );
				$save( $state );
				return array( 'ok' => true, 'donation' => $state['donation'], 'proxy' => $no_proxy ? 'missing' : '', 'note' => $pnote );
			}
			$save( $state );
			foreach ( flxc_bot_payment_messages( $o, $display, $pay ) as $t ) {
				$ctx['after'][] = $t;
			}
			$ctx['preview'] = false;
			return array( 'ok' => true, 'donation' => $state['donation'], 'method' => $state['pay_method'], 'replaced' => $gone ? $replace : 0, 'proxy' => $no_proxy ? 'missing' : '', 'note' => ( $gone ? flxc_bot_replaced_note() : ( $replace ? 'Eski #' . $replace . ' kaydı iptal edilemedi; kişiye eski linki kullanmamasını söyle ve team_note ile ekibe bildir. ' : '' ) ) . ( $no_proxy ? 'Kayıt VEKÂLETSİZ açıldı: kurban vekâleti verilene kadar uygulama yerine gönderilmez. Kişiye vekâleti istediği zaman bu sohbetten verebileceğini kısaca söyle; verirse give_proxy. ' : '' ) . 'Kayıt açıldı. Kişinin kendi ödeme linki ve bilgiler senin mesajından sonra ayrı mesajlarla YALNIZ BU SOHBETE gidecek (başka bir numaraya gitmez; "X\'in numarasına gönderilecek" deme); sen bunları yazma. Kişi sonra yöntemi değiştirmek isterse payment_link çağır.' );

		case 'payment_link':
			if ( ! $state['donation'] ) {
				return array( 'ok' => false, 'error' => 'Henüz açılmış bir bağış yok. Önce özet ve onay, sonra create_donation.' );
			}
			$display = '' !== $state['full'] ? $state['full'] : ( '' !== (string) ( $chat['name'] ?? '' ) ? $chat['name'] : (string) ( $chat['push_name'] ?? '' ) );
			$method  = (string) ( $a['method'] ?? 'choose' );
			if ( $sandbox ) {
				$method = flxc_pay_default_method( $method );
				$pay    = flxc_bot_sandbox_pay( (int) $state['donation'], $method );
			} else {
				$order = flxc_pay_order( $state['donation'] );
				if ( ! $order ) {
					return array( 'ok' => false, 'error' => 'Bu bağışın ödeme sayfası yok (WooCommerce kapalı). Havale bilgileri daha önce gönderildi; gerekirse handoff çağır.' );
				}
				flxc_bot_order_email( $state );
				$order = flxc_pay_order( $state['donation'] );
				$pay   = flxc_pay_link( $order, $method );
				if ( is_wp_error( $pay ) ) {
					return array( 'ok' => false, 'error' => $pay->get_error_message() );
				}
				flxc_bot_stat_add( array( 'paylinks' => 1 ) );
			}
			$state['pay_method'] = $pay['method'];
			$save( $state );
			foreach ( flxc_bot_payment_messages( $state['order'] ? $state['order'] : array(), $display, $pay, true ) as $t ) {
				$ctx['after'][] = $t;
			}
			return array( 'ok' => true, 'method' => $pay['method'], 'note' => ( $pay['method'] !== $method ? 'Kartla ödeme şu an açık değil; havale linki gidiyor. ' : '' ) . 'Link senin mesajından sonra ayrı mesajla gidecek; linki sen yazma.' );

		case 'verify_send':
		case 'verify_check':
			if ( ! function_exists( 'flxc_verify_on' ) || ! flxc_verify_on() ) {
				return array( 'ok' => false, 'error' => 'Kod doğrulama kapalı.' );
			}
			if ( 'verify_send' === $name && 'email' === ( $a['type'] ?? '' ) && ! flxc_ev_on() ) {
				return array( 'ok' => false, 'error' => 'E-posta gönderilemiyor; telefonla doğrulamayı dene.' );
			}
			$r = 'verify_send' === $name
				? flxc_verify_send( $chat, (string) ( $a['type'] ?? '' ), (string) ( $a['value'] ?? '' ), $state, $sandbox )
				: flxc_verify_check( $chat, (string) ( $a['code'] ?? '' ), $state, $sandbox );
			$save( $state );
			if ( ! empty( $r['locked_now'] ) ) {
				$ctx['after'][] = flxc_verify_fail_text();
				unset( $r['locked_now'] );
			}
			// Doğrulanınca kayıtlar hemen döner: model ayrıca araç çağırmadan (ve ekibe aktarmadan) cevaplar.
			if ( 'verify_check' === $name && ! empty( $r['ok'] ) ) {
				if ( $sandbox && flxc_bot_sandbox_seed( $state ) ) {
					$save( $state );
				}
				$r['records'] = $sandbox
					? flxc_bot_sandbox_records( $state )
					: flxc_bot_my_records( $chat, flxc_ev_emails( $state ), flxc_verify_phones( $state ), $state );
			}
			// 1.31.0: doğrulanan numara personelinse araçlar bu turda açılır.
			if ( 'verify_check' === $name && ! empty( $r['ok'] ) && function_exists( 'flxc_staff_on' ) && flxc_staff_on() && flxc_staff_identity( $chat, $state ) ) {
				$ctx['tools_changed'] = true;
				$r['staff']           = flxc_staff_prompt( $chat, $state );
				$r['note']            = 'Bu numara personel olarak tanındı; personel araçları açıldı. Kişi başkası adına bağış istiyorsa staff_create_donation ile devam et.';
			}
			return $r;

		case 'set_email_notify':
			if ( ! function_exists( 'flxc_ev_on' ) || ! flxc_ev_on() ) {
				return array( 'ok' => false, 'error' => 'E-posta doğrulama kapalı.' );
			}
			$r = flxc_ev_tool( $name, $a, $chat, $state, $sandbox );
			$save( $state );
			return $r;

		case 'reminder_set':
		case 'reminder_list':
		case 'reminder_cancel':
			if ( ! function_exists( 'flxc_rem_on' ) || ! flxc_rem_on() ) {
				return array( 'ok' => false, 'error' => 'Hatırlatıcılar kapalı.' );
			}
			$r = flxc_rem_tool( $name, $a, $chat, $state, $sandbox );
			$save( $state );
			return $r;

		case 'close_chat':
		case 'react':
			$r = flxc_bot_close_tool( $name, $a, $chat, $state, $ctx, $sandbox );
			$save( $state );
			return $r;

		case 'read_doc':
			$d = flxc_bot_doc( (string) ( $a['slug'] ?? '' ) );
			return $d && 'off' !== $d['mode'] ? array( 'ok' => true, 'title' => $d['title'], 'content' => $d['body'] ) : array( 'ok' => false, 'error' => 'Belge yok.' );

		case 'remember':
		case 'forget':
		case 'search_history':
			if ( ! function_exists( 'flxc_mem_on' ) || ! flxc_mem_on() ) {
				return array( 'ok' => false, 'error' => 'Hafıza kapalı.' );
			}
			$r = flxc_mem_tool( $name, $a, $chat, $state, $sandbox );
			if ( $sandbox ) {
				$save( $state );
			}
			return $r;

		case 'payment_info':
			// 1.25.0: IBAN sunucudan ayrı mesajlarla gider (model "bakıyorum" deyip göndermeyi unutmasın).
			$r = flxc_bot_info_tool( $name, $a );
			if ( flxc_prepaid_sum( $state )['n'] ) {
				$r['note'] = 'Kişi ÖNDEN ÖDEMİŞ, dekontu elimizde: IBAN gönderilmedi. Ödeme isteme; kaydı açmak için eksik bilgiyi iste.';
				return $r;
			}
			if ( flxc_bot_bank_after( $ctx ) ) {
				$r['note'] = 'Alıcı adı ve IBAN senin mesajından sonra sistemce ayrı mesajlarla gönderilecek. IBAN\'ı sen yazma; tek kısa cümle yeter (ör. "Havale bilgilerimiz aşağıda"). ' . ( $r['note'] ?? '' );
			}
			return $r;

		case 'donation_options':
			$gate = flxc_bot_cur_gate( $state );
			if ( $gate ) {
				return $gate;
			}
			return flxc_bot_info_tool( $name, $a );

		case 'current_time':
			return flxc_bot_info_tool( $name, $a );

		case 'search_site':
			return flxc_site_on() ? flxc_site_tool( $a, $sandbox ? $state : array() ) : array( 'ok' => false, 'error' => 'Site araması kapalı.' );

		case 'receipt_check':
			return flxc_dekont_tool( $a, $chat, $state );

		case 'my_records':
			$emails = function_exists( 'flxc_ev_emails' ) ? flxc_ev_emails( $state ) : array();
			$phones = function_exists( 'flxc_verify_phones' ) ? flxc_verify_phones( $state ) : array();
			$vc_on  = function_exists( 'flxc_verify_on' ) && flxc_verify_on();
			// Kayıtlar yalnız yazan numaraya ve kodla doğrulanmış numara/e-postalara göre bulunur; model başka numara/e-posta veremez.
			if ( '' === (string) $chat['phone'] && ! $emails && ! $phones && empty( $state['donation'] ) ) {
				return array(
					'ok'    => false,
					'error' => 'Kişinin numarası WhatsApp gizliliği nedeniyle görünmüyor, kayıtları numarasından bulunamıyor.'
						. ( $vc_on ? ' Telefon numarasını paylaşırsa kısa bir doğrulamayla kayıtlarını görebileceğini söyle (verify_send type=phone); istemezse bağışta kullandığı e-postayı sor (verify_send type=email).' : ' Kayıtlarını göremediğini söyle; isterse ekibe bağla (handoff).' ),
				);
			}
			if ( $sandbox ) {
				if ( flxc_bot_sandbox_seed( $state ) ) {
					$save( $state );
				}
				return array( 'ok' => true, 'emails' => $emails, 'phones' => $phones ) + flxc_bot_sandbox_records( $state );
			}
			return flxc_bot_my_records( $chat, $emails, $phones, $state );

		case 'give_proxy':
			return flxc_bot_give_proxy( $chat, $a, $state, $ctx, $sandbox, $save );

		case 'cancel_donation':
			return flxc_bot_cancel_donation( $chat, $a, $state, $ctx, $sandbox, $save );

		case 'certificate_resend':
			return flxc_bot_cert_resend( $chat, $a, $state, $ctx, $sandbox, $save );

		case 'opt_out':
			if ( ! $sandbox ) {
				$res = flxc_block_chat( $chat, sanitize_text_field( (string) ( $a['reason'] ?? '' ) ), 'bot' );
				if ( is_wp_error( $res ) ) {
					return array( 'ok' => false, 'error' => $res->get_error_message() );
				}
				flxc_bot_stat_add( array( 'optouts' => 1 ) );
			}
			$ctx['optout']  = true;
			$ctx['stop']    = true;
			$ctx['after'][] = flxc_bot_optout_text();
			return array( 'ok' => true );

		case 'handoff':
			if ( ! $sandbox ) {
				flxc_bot_handoff( $chat, $state, sanitize_text_field( (string) ( $a['reason'] ?? '' ) ) );
			}
			$ctx['handoff'] = true;
			$ctx['stop']    = true;
			$ctx['after'][] = flxc_bot_handoff_text();
			return array( 'ok' => true );

		case 'team_note':
			// 1.74.0 (Ahmet): durum / zaman sorusunda sohbet devredilmez; ekip bilgilendirilir, asistan cevaba devam eder.
			$note = mb_substr( sanitize_text_field( (string) ( $a['note'] ?? '' ) ), 0, 500 );
			if ( '' === $note ) {
				return array( 'ok' => false, 'error' => 'note boş; ekibe gidecek kısa notu yaz.' );
			}
			$key = md5( flxc_bot_lower( $note ) );
			$was = (array) ( $state['team_notes'] ?? array() );
			$was = array_filter(
				$was,
				static function ( $t ) {
					return time() - (int) $t < 6 * HOUR_IN_SECONDS;
				}
			);
			if ( count( $was ) >= 3 || isset( $was[ $key ] ) ) {
				return array( 'ok' => true, 'note' => 'Ekip bu konuda zaten bilgilendirildi; tekrar not bırakma. Kişiye kısa ve güven veren bir cevap ver.' );
			}
			$was[ $key ]         = time();
			$state['team_notes'] = $was;
			$save( $state );
			if ( $sandbox ) {
				if ( function_exists( 'flxc_bot_sandbox_out' ) ) {
					$to = (array) apply_filters( 'flxc_team_note_numbers', array(), $chat, $state, $note );
					flxc_bot_sandbox_out( $state, '+905550001010', __( 'Team', 'flx-chat' ), 'ℹ️ ' . $note, 'team_note', 'staff' );
					foreach ( $to as $t ) {
						if ( is_array( $t ) && ! empty( $t['phone'] ) ) {
							flxc_bot_sandbox_out( $state, (string) $t['phone'], (string) ( $t['label'] ?? '' ), 'ℹ️ ' . $note, 'team_note', (string) ( $t['role'] ?? '' ) );
						}
					}
					$save( $state );
				}
				return array( 'ok' => true, 'note' => 'Test sohbeti: not ekibe gitmiş sayıldı. Sohbet sende; kişiye kısa ve güven veren cevabı yaz, ekibe aktardığını söyleme.' );
			}
			$r = flxc_notify_team_note( $chat, $state, $note );
			return array(
				'ok'   => true,
				'sent' => ! empty( $r['sent'] ),
				'note' => 'Ekip bilgilendirildi' . ( $r['to'] ? ' (' . implode( ', ', $r['to'] ) . ')' : '' ) . '. Sohbet sende kalıyor: kişiye kısa, sıcak ve güven veren bir cevap yaz (ilgili arkadaşlarımıza ilettiğini, en kısa sürede bilgi / video ulaştırılacağını söyleyebilirsin). Tarih, saat ya da kesin söz verme; "aktarıyorum", "ekibe devrettim" deme.',
			);
	}
	return array( 'ok' => false, 'error' => 'Bilinmeyen araç.' );
}

function flxc_bot_optout_text() {
	$t = trim( (string) flxc_setting( 'bot_optout_text' ) );
	return '' !== $t ? $t : __( 'Understood, you will not receive any more messages from us. Have a nice day.', 'flx-chat' );
}

/** Kişinin kendi kayıtları, asistana kısa biçimde. */
function flxc_bot_my_records( $chat, array $emails = array(), array $phones = array(), array $state = array() ) {
	$r   = flxc_bot_own_records( $chat, $emails, $phones, $state );
	$don = array();
	foreach ( array_slice( $r['donations'], 0, 10 ) as $d ) {
		$don[] = array_filter(
			array(
				'tarih'     => $d['date'],
				'bagis'     => $d['title'],
				'adet'      => $d['qty'],
				'tutar'     => $d['money'],
				'durum'     => $d['statusL'],
				'sertifika' => '' !== $d['cert'] ? 'hazır (certificate_resend ile tekrar gönderilebilir)' : ( 'completed' === $d['status'] ? 'henüz oluşturulmadı; ekip ya da sistem kısa sürede oluşturacak' : 'ödeme onaylanınca oluşturulur' ),
			)
		);
	}
	$crt = array();
	foreach ( array_slice( $r['certificates'], 0, 25 ) as $c ) {
		if ( 'revoked' === $c['status'] ) {
			continue;
		}
		$crt[] = array_filter(
			array(
				'tarih'    => $c['date'],
				'baslik'   => $c['title'],
				'no'       => $c['number'],
				'kimin'    => (string) ( $c['name'] ?? '' ),
				'fidan'    => $c['qty'],
				'etkinlik' => $c['event'],
				'link'     => $c['url'],
			)
		);
	}
	if ( ! $don && ! $crt ) {
		$tip = function_exists( 'flxc_verify_on' ) && flxc_verify_on() ? ' Başka bir numara ya da e-postayla bağış yaptıysa onu sor ve verify_send ile doğrulama kodu gönder; doğrulanmadan o kaydı söyleme.' : ' Başka numarayla bağış yaptıysa o numaradan yazmasını ya da ekibe bağlanmayı öner; başka numaranın kaydını söyleme.';
		return array( 'ok' => true, 'donations' => array(), 'certificates' => array(), 'note' => implode( ', ', array_filter( array( '' !== (string) $chat['phone'] ? 'Bu numaraya' : '', $phones ? 'doğrulanmış numaralara' : '', $emails ? 'doğrulanmış e-postalara' : '' ) ) ) . ' bağlı kayıt yok.' . $tip );
	}
	return array( 'ok' => true, 'donations' => $don, 'certificates' => $crt, 'emails' => $emails, 'note' => 'Bu bilgilerle kendin cevap ver; durum sorusu için ekibe aktarma. Sertifikasını yeniden isterse certificate_resend (hepsini isterse all=true).' );
}

/**
 * Kişinin kendi kayıtları (ham): yazdığı numara, kodla doğrulanmış numara/e-postalar ve bu sohbette asistanın açtığı bağış.
 *
 * @return array donations, certificates (flxc_donation_for_js / flxc_certificate_for_js biçiminde)
 */
function flxc_bot_own_records__lazy( $chat, array $emails = array(), array $phones = array(), array $state = array() ) {
	$r    = flxc_records_for_phone( (string) $chat['phone'] );
	$more = array();
	// Bu sohbette açılan bağış her zaman kişinindir (numara gizli olsa da).
	if ( ! empty( $state['donation'] ) && flxc_flxb_on() ) {
		$d = FLXB_Donations::get( (int) $state['donation'] );
		if ( $d ) {
			$x = array( 'donations' => array( flxc_donation_for_js( $d ) ), 'certificates' => array() );
			if ( '' !== (string) $d['certificate_code'] && flxc_flxs_on() && function_exists( 'flxs_get_certificate_by_code' ) ) {
				$c = flxs_get_certificate_by_code( $d['certificate_code'] );
				if ( $c ) {
					$x['certificates'][] = flxc_certificate_for_js( $c );
				}
			}
			$more[] = $x;
		}
	}
	foreach ( $phones as $p ) {
		$more[] = flxc_records_for_phone( $p );
	}
	foreach ( $emails as $e ) {
		$more[] = flxc_records_for_email( $e );
	}
	foreach ( $more as $x ) {
		foreach ( array( 'donations', 'certificates' ) as $k ) {
			$r[ $k ] = array_merge( $r[ $k ], $x[ $k ] );
		}
	}
	/* 3.3.0: a donation for several people: every person's certificate belongs to the donor who paid. */
	if ( flxc_flxb_on() && flxc_flxs_on() && function_exists( 'flxs_get_certificate_by_code' ) ) {
		$paid = array();
		foreach ( array_slice( $r['donations'], 0, 10 ) as $d ) {
			$row = FLXB_Donations::get( (int) ( $d['id'] ?? 0 ) );
			foreach ( $row ? array_slice( (array) ( FLXB_Donations::meta( $row )['certificates'] ?? array() ), 0, 50 ) : array() as $code ) {
				$c = is_string( $code ) && '' !== $code ? flxs_get_certificate_by_code( $code ) : null;
				if ( $c ) {
					$paid[] = array( 'of_donation' => (int) $row['id'] ) + flxc_certificate_for_js( $c );
				}
			}
		}
		$r['certificates'] = array_merge( $paid, $r['certificates'] );
	}
	foreach ( array( 'donations', 'certificates' ) as $k ) {
		$seen    = array();
		$r[ $k ] = array_values(
			array_filter(
				$r[ $k ],
				function ( $d ) use ( &$seen ) {
					$id = (int) ( $d['id'] ?? 0 );
					if ( $id && isset( $seen[ $id ] ) ) {
						return false;
					}
					$seen[ $id ] = 1;
					return true;
				}
			)
		);
	}
	return $r;
}

/** İptal onayı metni: ayardan ({bagis}, {tutar}), yoksa varsayılan. Nedeni sormak için not en üstte (Ahmet). */
function flxc_bot_cancel_ask( $what, $money ) {
	$t = trim( (string) flxc_setting( 'bot_cancel_text' ) );
	if ( '' === $t ) {
		$t = flxc_bot_clean_default_emoji( __( 'If you\'d like to share why you want to cancel, we\'re here and happy to listen 🌱', 'flx-chat' ) ) . "\n\n"
			/* translators: 1: donation, 2: amount */
			. __( 'Shall I cancel *{bagis}* ({tutar})? Please confirm.', 'flx-chat' );
	}
	return strtr( $t, array( '{bagis}' => $what, '{tutar}' => $money ) );
}

/**
 * Ödenmemiş bağışı iptal eder (1.11.0). Yalnız kişinin kendi kayıtları; WooCommerce siparişi varsa sipariş
 * "İptal edildi" olur (Flux Donate kayıtları da iptale döner), yoksa bağış kaydı iptal edilir.
 */
/**
 * 3.1.0: the person's confirmed e-mail goes on this chat's unpaid order (card payments need one). Not when the person
 * does not want e-mails; the payment page works without it.
 *
 * @return bool Is the order's e-mail now this one?
 */
function flxc_bot_order_email( array $state ) {
	$email = (string) ( $state['email'] ?? '' );
	if ( ! is_email( $email ) || 'hayır' === ( $state['email_notify'] ?? '' ) || empty( $state['donation'] ) || ! function_exists( 'flxc_pay_order' ) ) {
		return false;
	}
	$order = flxc_pay_order( (int) $state['donation'] );
	if ( ! $order || ! $order->needs_payment() ) {
		return false;
	}
	if ( strtolower( (string) $order->get_billing_email() ) !== strtolower( $email ) ) {
		$order->set_billing_email( $email );
		$order->delete_meta_data( '_flxb_phone_only' );
		$order->save();
	}
	return true;
}

/**
 * 3.1.0: this chat's last donation while it is unpaid.
 *
 * @return array{id:int,lock:string} id 0 = none; lock = why it cannot be replaced (told to the assistant).
 */
function flxc_bot_open_donation( array $state, $sandbox ) {
	$none = array( 'id' => 0, 'lock' => '' );
	$id   = (int) ( $state['donation'] ?? 0 );
	if ( ! $id ) {
		return $none;
	}
	$order = null;
	if ( $sandbox ) {
		$st = '';
		foreach ( (array) ( $state['tdons'] ?? array() ) as $td ) {
			$st = (int) $td['id'] === $id ? (string) $td['status'] : $st;
		}
	} else {
		$d     = flxc_flxb_on() ? FLXB_Donations::get( $id ) : null;
		$st    = $d ? (string) $d['status'] : '';
		$order = $d && function_exists( 'flxc_pay_order' ) ? flxc_pay_order( $id ) : null;
	}
	if ( 'pending' !== $st || ( $order && ! $order->has_status( array( 'pending', 'on-hold' ) ) ) ) {
		return $none;
	}
	$receipt = ! empty( $state['receipt']['at'] ) && (int) ( $state['receipt']['donation'] ?? 0 ) === $id;
	if ( $receipt || ( $order && $order->get_meta( '_flxb_receipts' ) ) ) {
		return array( 'id' => $id, 'lock' => 'Kişinin #' . $id . ' kaydı için dekont gelmiş; o kayıt değiştirilemez. Yalnız EKLENEN isim / adet için set_order ile yeni özet hazırla, onay al ve create_donation separate=true ile ayrı kayıt aç.' );
	}
	return array( 'id' => $id, 'lock' => '' );
}

function flxc_bot_replaced_note() {
	return 'Eski ödenmemiş kayıt iptal edildi, yerine bu açıldı: kişiye bağışının güncellendiğini ve yalnız yeni linkin / yeni açıklama kodunun geçerli olduğunu kısaca söyle. ';
}

/** 3.1.0: the new record is open; the unpaid one it replaces is cancelled. */
function flxc_bot_cancel_replaced( $old, $new, $chat, array &$state, $sandbox ) {
	if ( $sandbox ) {
		foreach ( (array) ( $state['tdons'] ?? array() ) as $i => $td ) {
			if ( (int) $td['id'] === (int) $old && 'pending' === $td['status'] ) {
				$state['tdons'][ $i ]['status'] = 'canceled';
				return true;
			}
		}
		return false;
	}
	/* translators: 1: old donation id, 2: new donation id */
	$note  = sprintf( __( 'Donation #%1$d was cancelled and #%2$d opened instead.', 'flx-chat' ), (int) $old, (int) $new );
	$order = function_exists( 'flxc_pay_order' ) ? flxc_pay_order( (int) $old ) : null;
	if ( $order ) {
		// Paid in the meantime: both stay, the team sees it.
		if ( ! $order->has_status( array( 'pending', 'on-hold' ) ) ) {
			return false;
		}
		$next = flxc_pay_order( (int) $new );
		if ( $next ) {
			$order->update_meta_data( '_flxb_replaced_by', $next->get_id() ); // 3.2.1: the old payment link leads to the new one (Flux Donate 3.2.0)
		}
		$order->update_status( 'cancelled', $note );
	} else {
		$d = FLXB_Donations::get( (int) $old );
		if ( ! $d || 'pending' !== $d['status'] || empty( $d['uniq'] ) ) {
			return false;
		}
		FLXB_Donations::set_status_by_uniq( $d['uniq'], 'canceled' );
		FLXB_Donations::add_audit( (int) $old, 'status', array( 'note' => $note ) );
	}
	flxc_system_message( $chat, $note );
	return true;
}

function flxc_bot_cancel_donation( $chat, array $a, array &$state, array &$ctx, $sandbox, $save ) {
	$want = preg_replace( '/\D/', '', (string) ( $a['donation'] ?? '' ) );
	$list = array(); // [ id, title, money, order_no, paid ]
	if ( $sandbox ) {
		if ( flxc_bot_sandbox_seed( $state ) ) {
			$save( $state );
		}
		foreach ( (array) ( $state['tdons'] ?? array() ) as $td ) {
			$list[] = array( 'id' => (int) $td['id'], 'title' => $td['title'], 'money' => $td['amount'], 'no' => (string) $td['id'], 'status' => $td['status'] );
		}
	} else {
		if ( ! flxc_flxb_on() ) {
			return array( 'ok' => false, 'error' => 'Bağış sistemi kapalı. handoff çağır.' );
		}
		$emails = function_exists( 'flxc_ev_emails' ) ? flxc_ev_emails( $state ) : array();
		$phones = function_exists( 'flxc_verify_phones' ) ? flxc_verify_phones( $state ) : array();
		foreach ( flxc_bot_own_records( $chat, $emails, $phones, $state )['donations'] as $d ) {
			$order  = function_exists( 'flxc_pay_order' ) ? flxc_pay_order( (int) $d['id'] ) : null;
			/* translators: 1: donation title, 2: quantity */
			$title  = (int) ( $d['qty'] ?? 0 ) > 1 ? sprintf( __( '%1$s · %2$d pcs', 'flx-chat' ), $d['title'], (int) $d['qty'] ) : $d['title'];
			$list[] = array( 'id' => (int) $d['id'], 'title' => $title, 'money' => $d['money'], 'no' => $order ? (string) $order->get_order_number() : (string) $d['id'], 'status' => $d['status'], 'order' => $order );
		}
	}
	$pick = null;
	if ( '' !== $want ) {
		foreach ( $list as $x ) {
			if ( $want === $x['no'] || (int) $want === $x['id'] ) {
				$pick = $x;
			}
		}
		if ( ! $pick ) {
			return array( 'ok' => false, 'error' => 'Kişinin kayıtlarında bu numarada bağış yok. my_records ile bak; numarası gizliyse önce verify_send.' );
		}
	} else {
		$open = array_values(
			array_filter(
				$list,
				function ( $x ) {
					return 'pending' === $x['status'];
				}
			)
		);
		foreach ( $open as $x ) {
			if ( (int) ( $state['donation'] ?? 0 ) === $x['id'] ) {
				$pick = $x;
			}
		}
		if ( ! $pick && 1 === count( $open ) ) {
			$pick = $open[0];
		}
		if ( ! $pick ) {
			if ( ! $open ) {
				return array( 'ok' => false, 'error' => 'Kişinin ödeme bekleyen bağışı yok. Ödenmiş bir bağışı iptal etmek istiyorsa handoff çağır.' );
			}
			$opts = array();
			foreach ( $open as $x ) {
				$opts[] = array( 'no' => $x['no'], 'what' => $x['title'], 'amount' => $x['money'] );
			}
			return array( 'ok' => false, 'error' => 'Birden fazla ödeme bekleyen bağış var; kişiye hangisi olduğunu sor ve donation ile tekrar çağır.', 'pending' => $opts );
		}
	}
	if ( 'pending' !== $pick['status'] ) {
		return array( 'ok' => false, 'error' => 'canceled' === $pick['status'] ? 'Bu bağış zaten iptal edilmiş.' : 'Bu bağış ödenmiş ya da işlemde; asistan iptal edemez. Kişiye ekibimizin yardımcı olacağını söyle ve handoff çağır.' );
	}
	$order = $pick['order'] ?? null;
	if ( $order && ! $order->has_status( array( 'pending', 'on-hold' ) ) ) {
		return array( 'ok' => false, 'error' => 'Bu siparişin ödemesi alınmış ya da işlemde; asistan iptal edemez. handoff çağır.' );
	}
	if ( ! empty( $a['confirmed'] ) && ! empty( $ctx['cancel_asked'] ) ) {
		// 1.20.0: onay sorusu bu turda gitti; kişi cevap vermeden confirmed=true kabul edilmez.
		return array( 'ok' => false, 'error' => 'Onay sorusu az önce gönderildi; kişinin cevabını bekle, şimdi metin yazma.' );
	}
	if ( empty( $a['confirmed'] ) || (string) ( $state['cancel_ask'] ?? '' ) !== (string) $pick['id'] ) {
		// Onay sorusu sistemden gider; kişi "evet" derse confirmed=true.
		$state['cancel_ask'] = (string) $pick['id'];
		$save( $state );
		$ctx['after'][]      = flxc_bot_cancel_ask( $pick['title'], $pick['money'] );
		$ctx['cancel_asked'] = true;
		// Modelin ayrıca yazdığı metin gitmez (onay sorusu tek mesaj; "(Boş)" gibi metinler de böylece kaçmaz).
		$ctx['mute'] = true;
		return array( 'ok' => true, 'asked' => true, 'note' => 'Onay sorusu kişiye senin mesajından sonra gidecek; sen bir şey yazma (boş cevap). Kişi onaylarsa cancel_donation confirmed=true, donation="' . $pick['no'] . '".' );
	}
	unset( $state['cancel_ask'] );
	$reason = sanitize_text_field( mb_substr( (string) ( $a['reason'] ?? '' ), 0, 300 ) );
	if ( $sandbox ) {
		foreach ( $state['tdons'] as $i => $td ) {
			if ( (int) $td['id'] === $pick['id'] ) {
				$state['tdons'][ $i ]['status'] = 'canceled';
			}
		}
		$save( $state );
		return array( 'ok' => true, 'canceled' => $pick['no'], 'note' => 'İptal edildi (test). Kişiye kısaca bildir, nazikçe teşekkür et; fikrini değiştirirse yeniden yardımcı olabileceğini söyle.' );
	}
	/* translators: %s: reason */
	$note = __( 'The person asked on WhatsApp to cancel; the assistant cancelled it after confirmation.', 'flx-chat' ) . ( '' !== $reason ? ' ' . sprintf( __( 'Reason: %s', 'flx-chat' ), $reason ) : '' );
	if ( $order ) {
		$order->update_status( 'cancelled', $note );
	} else {
		$d = FLXB_Donations::get( $pick['id'] );
		if ( ! $d || empty( $d['uniq'] ) ) {
			return array( 'ok' => false, 'error' => 'Kayıt iptal edilemedi. handoff çağır.' );
		}
		FLXB_Donations::set_status_by_uniq( $d['uniq'], 'canceled' );
		FLXB_Donations::add_audit( $pick['id'], 'status', array( 'note' => $note ) );
	}
	/* translators: 1: donation, 2: order number, 3: reason */
	flxc_system_message( $chat, sprintf( __( 'The assistant cancelled the donation: %1$s (#%2$s)', 'flx-chat' ), $pick['title'], $pick['no'] ) . ( '' !== $reason ? ' · ' . sprintf( __( 'Reason: %s', 'flx-chat' ), $reason ) : '' ) );
	flxc_bot_stat_add( array( 'canceled' => 1 ) );
	return array( 'ok' => true, 'canceled' => $pick['no'], 'note' => 'İptal edildi. Kişiye kısaca bildir, nazikçe teşekkür et; fikrini değiştirirse yeniden yardımcı olabileceğini söyle.' );
}

/** Sertifikayı yeniden gönderir (yalnız kişinin kendi kayıtlarından; saatte en fazla 3). */
function flxc_bot_cert_resend( $chat, array $a, array &$state, array &$ctx, $sandbox, $save ) {
	$emails = function_exists( 'flxc_ev_emails' ) ? flxc_ev_emails( $state ) : array();
	$phones = function_exists( 'flxc_verify_phones' ) ? flxc_verify_phones( $state ) : array();
	$certs  = array();
	if ( ! $sandbox ) {
		foreach ( flxc_bot_own_records( $chat, $emails, $phones, $state )['certificates'] as $c ) {
			if ( 'revoked' !== $c['status'] ) {
				$certs[] = $c;
			}
		}
	} else {
		if ( flxc_bot_sandbox_seed( $state ) ) {
			$save( $state );
		}
		$certs = flxc_bot_sandbox_certs( $state );
	}
	if ( ! $certs ) {
		return array( 'ok' => false, 'error' => 'Kişinin kayıtlarında sertifika yok. my_records ile durumu kontrol et (ödeme onaylanınca oluşturulur); numarası gizliyse ya da başka numara/e-postayla bağış yaptıysa önce verify_send ile doğrula.' );
	}
	$want = strtolower( preg_replace( '/[^a-zA-Z0-9]/', '', (string) ( $a['number'] ?? '' ) ) );
	$cert = $certs[0];
	if ( '' !== $want ) {
		$cert = null;
		foreach ( $certs as $c ) {
			if ( strtolower( preg_replace( '/[^a-zA-Z0-9]/', '', (string) $c['number'] ) ) === $want ) {
				$cert = $c;
			}
		}
		if ( ! $cert ) {
			return array( 'ok' => false, 'error' => 'Bu numarada kişiye ait sertifika yok. Kişinin sertifikaları: ' . implode( ', ', wp_list_pluck( $certs, 'number' ) ) );
		}
	}
	$list = array( $cert );
	if ( '' === $want && ! empty( $a['all'] ) ) {
		$last = max( array_map( static fn( $c ): int => (int) ( $c['of_donation'] ?? 0 ), $certs ) );
		$list = $last ? array_values( array_filter( $certs, static fn( $c ): bool => (int) ( $c['of_donation'] ?? 0 ) === $last ) ) : $certs;
		$list = array_slice( $list, 0, 25 );
	}
	$now  = time();
	$sent = array_values(
		array_filter(
			(array) ( $state['cert_sent'] ?? array() ),
			function ( $t ) use ( $now ) {
				return (int) $t > $now - HOUR_IN_SECONDS;
			}
		)
	);
	if ( count( $sent ) >= 3 ) {
		return array( 'ok' => false, 'error' => 'Son bir saatte 3 kez gönderildi. Linki daha önce gönderdiğini hatırlat, biraz sonra yeniden deneyebileceğini söyle.' );
	}
	$channel = 'email' === ( $a['channel'] ?? '' ) ? 'email' : 'whatsapp';
	if ( 'email' === $channel ) {
		$to = $emails ? $emails[0] : '';
		if ( '' === $to && '' !== (string) $chat['phone'] ) {
			// Numaraya bağlı bağışçı kaydındaki e-posta da kişinindir.
			$donor = flxc_records_for_phone( (string) $chat['phone'] )['donor'] ?? null;
			$to    = $donor && is_email( $donor['email'] ) && false === strpos( $donor['email'], 'bagisci-' ) ? $donor['email'] : '';
		}
		if ( '' === $to ) {
			return array( 'ok' => false, 'error' => 'Kişinin doğrulanmış e-postası yok. E-postasını sorup verify_send type=email ile doğrula ya da linki bu sohbete gönder (channel=whatsapp).' );
		}
		if ( ( $state['email_notify'] ?? '' ) === 'hayır' ) {
			return array( 'ok' => false, 'error' => 'Kişi e-postasına bilgilendirme istemediğini söylemişti. Linki bu sohbete gönder ya da önce e-postaya gönderilmesini isteyip istemediğini sor.' );
		}
		if ( ! $sandbox ) {
			$r = null;
			foreach ( $list as $one ) {
				$res = flxs_send_certificate( (int) $one['id'], array( 'email' ), array(), 'flx-chat', 0, array( 'email' => array( 'to' => $to ) ) );
				$r   = $res['email'] ?? new WP_Error( 'x', 'Gönderilemedi.' );
				if ( is_wp_error( $r ) ) {
					break;
				}
			}
			if ( is_wp_error( $r ) ) {
				return array( 'ok' => false, 'error' => 'E-posta gönderilemedi (' . $r->get_error_message() . '). Linki bu sohbete gönder (channel=whatsapp).' );
			}
			if ( function_exists( 'flxs_kick_queue' ) ) {
				flxs_kick_queue();
			}
		}
	} else {
		foreach ( $list as $one ) {
			/* translators: 1: certificate title, 2: certificate number, 3: url */
			$text = sprintf( flxc_bot_clean_default_emoji( __( 'Your certificate 🌱 %1$s (%2$s)', 'flx-chat' ) ), $one['title'], $one['number'] ) . ( count( $list ) > 1 && '' !== (string) ( $one['name'] ?? '' ) ? "\n" . $one['name'] : '' ) . "\n" . $one['url'];
			$row  = ! $sandbox && function_exists( 'flxs_certificate_pdf_path' ) ? flxs_get_certificate( (int) $one['id'] ) : null;
			$pdf  = $row ? flxs_certificate_pdf_path( $row ) : '';
			if ( '' !== $pdf && '' !== flxc_bot_file_path_ok( $pdf ) ) {
				$ctx['files'][] = array( 'name' => flxs_pdf_filename( $row ), 'path' => $pdf, 'mime' => 'application/pdf', 'caption' => $text ); // 3.3.0: PDF and link in one message
			} else {
				$ctx['after'][] = $text;
			}
		}
		$ctx['preview'] = true;
	}
	$sent[]             = $now;
	$state['cert_sent'] = $sent;
	$save( $state );
	if ( ! $sandbox ) {
		flxc_bot_stat_add( array( 'cert_resent' => 1 ) );
		/* translators: 1: certificate number, 2: channel */
		flxc_system_message( $chat, sprintf( __( 'The assistant resent certificate %1$s (%2$s).', 'flx-chat' ), implode( ', ', array_column( $list, 'number' ) ), 'email' === $channel ? __( 'e-mail', 'flx-chat' ) : 'WhatsApp' ) );
	}
	return array( 'ok' => true, 'note' => 'email' === $channel ? 'Sertifika e-postasına gönderildi; birkaç dakika içinde ulaşır, spam klasörüne de bakmasını söyle.' : ( count( $list ) > 1 ? count( $list ) . ' sertifika' : 'Sertifika' ) . ' (PDF ve link) senin mesajından sonra ayrı mesajla gidecek; linki sen yazma.' );
}

/** Bağışın güncel durumu, asistan için (ekip onayladıysa asistan bunu bilir, yetkiliye aktarmaz). */
function flxc_bot_donation_status_text( $id, array $state ) {
	$d = null;
	if ( isset( $state['tdons'] ) ) {
		// Test sohbeti: durum test bağışından (panelden "onayla" ile değişir); gerçek kayda bakılmaz.
		foreach ( (array) $state['tdons'] as $td ) {
			if ( (int) $td['id'] === (int) $id ) {
				$d = array( 'status' => $td['status'] );
			}
		}
	} elseif ( flxc_flxb_on() ) {
		$d = FLXB_Donations::get( (int) $id );
	}
	if ( ! $d ) {
		return 'bilinmiyor';
	}
	switch ( (string) $d['status'] ) {
		case 'completed':
			return 'ONAYLANDI, ödeme alındı. Kişi sorarsa bağışının onaylandığını söyle ve teşekkür et; yetkiliye aktarma.';
		case 'pending':
			if ( ! empty( $state['receipt']['short'] ) && (int) ( $state['receipt']['donation'] ?? 0 ) === (int) $id ) {
				return 'Dekont alındı ama ödeme bağış tutarından az; kalan tutar bekleniyor. Kalanın dekontu gelince ekip onaylar.';
			}
			if ( ! empty( $state['receipt']['at'] ) && (int) ( $state['receipt']['donation'] ?? 0 ) === (int) $id && 'match' !== ( $state['receipt']['verdict'] ?? 'match' ) ) {
				// 1.23.0: tutmayan dekonttan sonra "dekontunuz ulaştı, onaylanacak" denmesin.
				return 'Ödeme bekleniyor. Gelen dekont bu bağışla uyuşmadı (tutar, alıcı ya da IBAN tutmuyor); ekip ayrıca bakacak. "Dekontunuz ulaştı" ya da "onaylanacak" deme; doğru dekontu gönderebileceğini söyle.';
			}
			return ! empty( $state['receipt']['at'] ) && (int) ( $state['receipt']['donation'] ?? 0 ) === (int) $id
				? 'Dekont alındı, ekibin onayı bekleniyor. Kişi sorarsa dekontunun ulaştığını ve ekibin kısa sürede onaylayacağını söyle; bunun için yetkiliye aktarma, sohbete devam et.'
				: 'Ödeme bekleniyor (henüz ödeme ya da dekont yok).';
		case 'failed':
			return 'Ödeme başarısız oldu; isterse payment_link ile yeni link gönder.';
		case 'canceled':
			return 'İptal edildi.';
		case 'refunded':
		case 'partially_refunded':
			return 'İade edildi.';
	}
	return (string) $d['status'];
}

/** Test sohbetinde bağış: durumda listeye eklenir, numarası T-1, T-2… gibi 9xxxxx. */
function flxc_bot_sandbox_donation__lazy( array &$state, $method ) {
	$list = (array) ( $state['tdons'] ?? array() );
	$id   = 900001 + count( $list );
	$o    = $state['order'];
	$list[] = array(
		'id'     => $id,
		'title'  => $o['title'] . ' · ' . number_format_i18n( $o['qty'] ) . ( '' !== $o['unit'] ? ' ' . $o['unit'] : '' ),
		'amount' => flxc_money( (float) ( $o['amount'] ?? 0 ), (string) ( $o['currency'] ?? '' ) ),
		'amt'    => (float) ( $o['amount'] ?? 0 ),
		'cur'    => (string) ( $o['currency'] ?? 'TRY' ),
		'method' => $method,
		'status' => 'pending',
		'date'   => flx_date( time(), 'datetime' ),
	);
	$state['tdons']    = array_slice( $list, -20 );
	$state['donation'] = $id;
	$state['done_sig'] = md5( wp_json_encode( $o ) );
	return $id;
}

/**
 * 1.20.0: test sohbetinde ilk kayıt sorgusunda hiç bağış yoksa iki örnek geçmiş bağış (ödenmiş, sertifikalı) eklenir;
 * kayıt listeleme, sertifika ve iptal akışları boş kayıtla değil gerçeğe yakın veriyle denenir. Sonra açılan bağışlar
 * örnek sayılmaz; senaryo başlangıcında bağış varsa örnek eklenmez.
 */
function flxc_bot_sandbox_seed( array &$state ) {
	if ( ! empty( $state['seeded'] ) ) {
		return false;
	}
	$state['seeded'] = 1;
	if ( ! empty( $state['tdons'] ) ) {
		return false;
	}
	$o     = array( 'title' => __( 'Donation', 'flx-chat' ), 'unit' => '', 'amount' => 150.0, 'currency' => 'TRY' );
	$types = function_exists( 'flxc_ai_types' ) ? flxc_ai_types() : array();
	if ( $types ) {
		$op = $types[0]['options'][0] ?? array();
		$o  = array( 'title' => $types[0]['title'], 'unit' => (string) ( $op['unit'] ?? '' ), 'amount' => (float) ( $op['price'] ?? 0 ), 'currency' => '' !== (string) $types[0]['currency'] ? $types[0]['currency'] : 'TRY' );
	}
	$list = array();
	foreach ( array( array( 2, 45, 'havale' ), array( 1, 140, 'card' ) ) as $x ) {
		$list[] = array(
			'id'     => 900001 + count( $list ),
			'title'  => $o['title'] . ' · ' . number_format_i18n( $x[0] ) . ( '' !== $o['unit'] ? ' ' . $o['unit'] : '' ),
			'amount' => flxc_money( $o['amount'] * $x[0], (string) $o['currency'] ),
			'amt'    => $o['amount'] * $x[0],
			'cur'    => (string) $o['currency'],
			'method' => $x[2],
			'status' => 'completed',
			'date'   => flx_date( time() - $x[1] * DAY_IN_SECONDS, 'datetime' ),
			'seed'   => 1,
		);
	}
	$state['tdons'] = $list;
	return true;
}

/** Test bağışlarından sertifikalar: ödenmiş her bağışın bir test sertifikası vardır. */
function flxc_bot_sandbox_certs( array $state ) {
	$out = array();
	foreach ( (array) ( $state['tdons'] ?? array() ) as $td ) {
		if ( 'completed' === $td['status'] && false !== ( $td['cert'] ?? null ) ) {
			$out[] = array( 'id' => 0, 'number' => 'FluxWP-TEST-' . (int) $td['id'], 'title' => $td['title'], 'url' => home_url( '/sertifika/test-' . (int) $td['id'] ), 'status' => 'active', 'date' => $td['date'] );
		}
	}
	return $out;
}

/** Test sohbetinde kayıt sorgusu: bu testteki bağışlar ve örnek geçmiş bağışlar (gerçek kayıt gösterilmez). */
function flxc_bot_sandbox_records__lazy( array $state ) {
	$list = array();
	foreach ( (array) ( $state['tdons'] ?? array() ) as $td ) {
		$list[] = array( 'no' => $td['id'], 'what' => $td['title'], 'amount' => $td['amount'], 'date' => $td['date'], 'status' => flxc_bot_donation_status_text( (int) $td['id'], $state ) );
	}
	$crt = array();
	foreach ( flxc_bot_sandbox_certs( $state ) as $c ) {
		$crt[] = array( 'tarih' => $c['date'], 'baslik' => $c['title'], 'no' => $c['number'], 'durum' => 'hazır (certificate_resend ile tekrar gönderilebilir)' );
	}
	return array( 'donations' => $list, 'certificates' => $crt, 'note' => $list ? 'Kayıtları kişiye kısa bir liste olarak, durumlarıyla ver; olmayan kayıt ekleme.' : 'Kayıt yok.' );
}

function flxc_bot_sandbox_pay__lazy( $id, $method ) {
	$id = (int) $id;
	return array(
		'method' => $method,
		'url'    => home_url( 'havale' === $method ? '/odeme/order-received/' . $id . '/?key=wc_order_test' : '/odeme/order-pay/' . $id . '/?pay_for_order=true&key=wc_order_test' ),
		'ref'    => 'TEST' . $id,
	);
}

function flxc_bot_same_order( array $state ) {
	return isset( $state['done_sig'] ) && md5( wp_json_encode( $state['order'] ) ) === $state['done_sig'];
}

/**
 * Sohbet başına günlük asistan cevap sınırı (Ayarlar ya da sohbet ⋮ › Asistan kullanımı).
 * 1.81.0 (Ahmet): personel sohbetinde ayrı, yüksek sınır (vars. 150); kurban yoğunluğunda personel 40'ta ekibe devredilmesin.
 */
function flxc_bot_daily_limit__lazy( $chat = null, $state = null ) {
	if ( $chat && function_exists( 'flxc_staff_identity' ) && flxc_staff_identity( $chat, is_array( $state ) ? $state : flxc_bot_state( $chat ) ) ) {
		return max( 5, (int) flxc_setting( 'bot_staff_daily_limit' ) );
	}
	return max( 5, (int) flxc_setting( 'bot_daily_limit' ) );
}

function flxc_bot_limit_text() {
	$t = trim( (string) flxc_setting( 'bot_limit_text' ) );
	return '' !== $t ? $t : flxc_bot_clean_default_emoji( __( 'We\'ve received your message and will get back to you as soon as possible 🌱', 'flx-chat' ) );
}

function flxc_bot_handoff_text__lazy() {
	$t = trim( (string) flxc_setting( 'bot_handoff_text' ) );
	return '' !== $t ? $t : flxc_bot_clean_default_emoji( __( 'I\'m passing you to a colleague from our team, they will get back to you here shortly 🌱', 'flx-chat' ) );
}

function flxc_bot_handoff( $chat, array $state, $reason ) {
	// 1.81.0: kontrol alanı yazılmadan önce güncel durum okunur; devir süresi (saat) temsilci susmasından ayrıdır.
	$cur               = flxc_bot_state( flxc_get_chat( $chat['id'] ) );
	$state['off']      = $cur['off'];
	$state['until']    = max( (int) $cur['until'], time() + max( 1, (int) flxc_setting( 'bot_pause_hours' ) ) * HOUR_IN_SECONDS );
	$state['pause_by'] = 'handoff';
	flxc_bot_save_state( $chat['id'], flxc_bot_ctl( $state ) );
	$fresh = flxc_get_chat( $chat['id'] );
	flxc_update_chat( $chat['id'], array( 'unread' => max( 1, (int) $fresh['unread'] ), 'status' => 'open' ) );
	/* translators: %s: reason */
	flxc_system_message( $chat, sprintf( __( 'The assistant handed the chat to the team: %s', 'flx-chat' ), '' !== $reason ? $reason : '-' ) );
	do_action( 'flxc_bot_handoff', $chat, $reason );
}

/** Seçimi doğrular, fiyatı sunucuda hesaplar. */
function flxc_bot_build_order__lazy( array $a ) {
	$tid  = (int) ( $a['type_id'] ?? 0 );
	$type = null;
	foreach ( flxc_ai_types() as $t ) {
		if ( $t['id'] === $tid ) {
			$type = $t;
		}
	}
	if ( ! $type ) {
		return new WP_Error( 'type', 'Bu bağış türü yok ya da kapalı. Listeden seçmesini iste.' );
	}
	// 1.50.0: vekâlet isteyen türde metin özete girer, kişi onaylayınca kayıt açılır (create_donation proxy_consent).
	$proxy = '';
	if ( $type['proxy'] ) {
		// 1.52.0: Flux Donate'taki kişinin dilindeki vekâlet metni (yoksa site dili); hukuki metin AI ile çevrilmez.
		$pt    = function_exists( 'flxb_proxy_text' ) ? flxb_proxy_text( 0, flxc_bot_cur_lang() ) : null;
		$proxy = $pt ? trim( wp_strip_all_tags( (string) ( $pt['text'] ?? '' ) ) ) : '';
		if ( '' === $proxy ) {
			return new WP_Error( 'proxy', 'Bu tür vekâlet onayı gerektiriyor ama sitede vekâlet metni yok; handoff çağır.' );
		}
	}
	$qty = max( 1, (int) ( $a['quantity'] ?? 1 ) );
	if ( $type['maxQty'] && $qty > $type['maxQty'] ) {
		return new WP_Error( 'qty', 'En fazla ' . $type['maxQty'] . ' adet seçilebilir.' );
	}
	$opt = null;
	$key = (string) ( $a['option'] ?? '' );
	foreach ( $type['options'] as $o ) {
		if ( $o['key'] === $key || ( '' === $key && 1 === count( $type['options'] ) && empty( $a['amount'] ) ) ) {
			$opt = $o;
		}
	}
	$unit_price = 0.0;
	$base_price = 0.0;
	if ( $opt ) {
		if ( ! $type['qty'] ) {
			$qty = 1;
		}
		$unit_price = (float) $opt['price'];
		$base_price = $unit_price;
		// 1.82.0 (Flux Donate 2.61.0): başlangıç fiyatlı türde adet başına daha yüksek tutar.
		if ( ! empty( $a['unit_price'] ) && (float) $a['unit_price'] > 0 ) {
			$dt  = class_exists( 'FLXB_Price_Flex' ) ? FLXB_Types::get( $tid ) : null;
			$dop = $dt ? FLXB_Types::option( $dt, (string) $opt['key'] ) : null;
			if ( ! $dop ) {
				return new WP_Error( 'price', 'Bu seçeneğin fiyatı sabit; unit_price verme.' );
			}
			$up = FLXB_Price_Flex::unit_price( $dt, $dop, (string) $type['currency'], (float) $a['unit_price'] );
			if ( is_wp_error( $up ) ) {
				return new WP_Error( 'price', $up->get_error_message() . ' Kişiye bunu söyle; başlangıç fiyatı ya da üstü bir tutar iste.' );
			}
			$unit_price = (float) $up['unit'];
		}
		$amount = round( $unit_price * $qty, 2 );
	} elseif ( $type['free'] && ! empty( $a['amount'] ) ) {
		$amount = round( (float) $a['amount'], 2 );
		$qty    = 1;
		if ( $type['min'] > 0 && $amount < $type['min'] ) {
			return new WP_Error( 'min', 'En az tutar ' . flxc_money( $type['min'], $type['currency'] ) . '.' );
		}
	} else {
		return new WP_Error( 'opt', 'Seçenek anahtarı geçersiz. Geçerli seçenekler: ' . implode( ', ', wp_list_pluck( $type['options'], 'key' ) ) );
	}
	// 1.31.0: isim başına adet (count). Model 100 fidanı tek isme yazmak için ismi 100 kez tekrarlamak zorunda kalınca
	// listeyi yarıda kesiyordu (82 firma + 18 bağışçı gibi uydurma dağılım). Aynı isim tekrar ederse adetler toplanır.
	$benef = array();
	$total = 0;
	$blist = array_values(
		array_filter(
			(array) ( $a['beneficiaries'] ?? array() ),
			static function ( $b ) {
				return is_array( $b ) && '' !== trim( (string) ( $b['name'] ?? '' ) );
			}
		)
	);
	foreach ( $blist as $b ) {
		$n = trim( sanitize_text_field( (string) ( $b['name'] ?? '' ) ) );
		if ( '' === $n ) {
			continue;
		}
		// 1.89.0: tek isim verilip count yazılmadıysa ("2 adet, Ayşe Demir adına") adetlerin tamamı o isme yazılır;
		// önceden 2. adet ödeyecek kişinin adına düşüyordu (benchmark cb).
		$cnt    = 1 === count( $blist ) && empty( $b['count'] ) ? $qty : max( 1, (int) ( $b['count'] ?? 1 ) );
		$total += $cnt;
		$k      = flxc_bot_lower( $n );
		$row    = array_filter(
			array(
				'name'     => $n,
				'phone'    => ! empty( $b['phone'] ) ? flxc_normalize_phone( (string) $b['phone'] ) : '',
				'email'    => ! empty( $b['email'] ) && is_email( $b['email'] ) ? sanitize_email( $b['email'] ) : '',
				'relation' => mb_substr( flxc_bot_lower( sanitize_text_field( (string) ( $b['relation'] ?? '' ) ) ), 0, 40 ),
				'dua_key'  => sanitize_key( (string) ( $b['dua_key'] ?? '' ) ),
			),
			'strlen'
		);
		// 1.74.0 (Ahmet): "Sahibi niyetine" × 10 gibi aynı ismin adetleri ayrı izlenir: "Sahibi niyetine 1 … 10".
		if ( ! empty( $b['numbered'] ) || ( $cnt > 1 && preg_match( '/niyet/iu', $n ) ) ) {
			$row['numbered'] = 1;
		}
		$row['count'] = $cnt + (int) ( $benef[ $k ]['count'] ?? 0 );
		// İlk yazılış korunur; sonraki tekrar yalnız eksik numara/e-postayı tamamlar.
		$benef[ $k ] = isset( $benef[ $k ] ) ? array_merge( $row, $benef[ $k ], array( 'count' => $row['count'] ) ) : $row;
	}
	$benef = array_values( $benef );
	// 1.82.0: türün ek bağışları (ör. "6.000 + 1.000 zekât"): tutara eklenir, kayıtta ayrı izlenir.
	$extras = array( 'rows' => array(), 'total' => 0.0 );
	if ( ! empty( $a['extras'] ) && is_array( $a['extras'] ) ) {
		$dt     = class_exists( 'FLXB_Price_Flex' ) ? FLXB_Types::get( $tid ) : null;
		$extras = $dt ? FLXB_Price_Flex::clean_extras( $dt, $a['extras'], function_exists( 'flxc_bot_cur_lang' ) ? flxc_bot_cur_lang() : '' ) : new WP_Error( 'extra', 'Bu türe ek bağış eklenmez.' );
		if ( is_wp_error( $extras ) ) {
			return new WP_Error( 'extra', $extras->get_error_message() );
		}
		$amount = round( $amount + $extras['total'], 2 );
	}
	if ( $total > $qty ) {
		return new WP_Error( 'benef', sprintf( 'İsimlere verilen adetlerin toplamı (%1$d) bağış adedinden (%2$d) fazla. Her ismin count değerini düzelt ya da quantity\'yi artır; emin değilsen kişiye sor.', $total, $qty ) );
	}
	$refs = flxc_bot_ref_people( (array) ( $a['refs'] ?? array() ) );
	// 1.74.0 (Ahmet): satır (adet) başına farklı dua. Sıra no => { key, text }; isme verilen dua_key o ismin satırlarına yazılır.
	$row_duas = flxc_bot_clean_row_duas( (array) ( $a['row_duas'] ?? array() ), $qty );
	$at       = 0;
	foreach ( $benef as $b ) {
		$cnt = max( 1, (int) $b['count'] );
		$bk  = sanitize_key( (string) ( $b['dua_key'] ?? '' ) );
		for ( $i = 1; $i <= $cnt && $at < $qty; $i++ ) {
			++$at;
			if ( '' !== $bk && ! isset( $row_duas[ $at ] ) ) {
				$row_duas[ $at ] = array( 'key' => $bk, 'text' => '' );
			}
		}
	}
	ksort( $row_duas );
	$unit = $opt ? ( $qty > 1 ? $opt['units'] : $opt['unit'] ) : '';
	if ( 'kucukbas' === ( $type['grouping'] ?? '' ) && in_array( mb_strtolower( trim( $unit ) ), array( 'hisse', 'share', 'shares' ), true ) ) {
		$unit = __( 'unit', 'flx-chat' );
	}
	$order = array(
		'type'     => $type['id'],
		'title'    => $type['title'],
		'option'   => $opt ? $opt['key'] : '',
		'label'    => $opt ? $opt['label'] : __( 'Custom amount', 'flx-chat' ),
		'unit'     => $unit,
		'qty'      => $qty,
		'amount'   => $amount,
		'currency' => $type['currency'],
		// 1.82.0: birim fiyat (başlangıç fiyatı üstü olabilir) ve ek bağışlar; amount ikisini de içerir.
		'unit_price'   => $unit_price,
		'base_price'   => $base_price,
		'extras'       => $extras['rows'],
		'extras_total' => (float) $extras['total'],
		'benef'    => $benef,
		'refs'     => $refs,
		'proxy'    => $proxy,
		'cert'     => ! empty( $type['cert'] ),
		'delivers' => (string) ( $type['delivers'] ?? '' ),
		'grouping' => (string) ( $type['grouping'] ?? '' ),
		'dua_key'  => sanitize_key( (string) ( $a['dua_key'] ?? '' ) ),
		'dua_name' => '',
		'dua_text' => mb_substr( trim( sanitize_textarea_field( (string) ( $a['dua_text'] ?? '' ) ) ), 0, 3000 ),
		'row_duas' => $row_duas,
	);
	return (array) apply_filters( 'flxc_bot_build_order', $order, $a, $type );
}

/**
 * 1.74.0: satır duaları: sıra no (1'den) => { key, text, name?, custom? }. Adedi aşan satır atılır.
 *
 * @return array<int,array{key:string,text:string}>
 */
function flxc_bot_clean_row_duas( array $in, $qty ) {
	$out = array();
	foreach ( $in as $n => $d ) {
		$n = (int) $n;
		if ( $n < 1 || $n > (int) $qty || ! is_array( $d ) ) {
			continue;
		}
		$k = sanitize_key( (string) ( $d['key'] ?? '' ) );
		$t = mb_substr( trim( sanitize_textarea_field( (string) ( $d['text'] ?? '' ) ) ), 0, 3000 );
		if ( '' === $k && '' === $t ) {
			continue;
		}
		$out[ $n ] = array( 'key' => $k, 'text' => $t, 'name' => sanitize_text_field( (string) ( $d['name'] ?? '' ) ), 'custom' => ! empty( $d['custom'] ) );
	}
	return $out;
}

/**
 * 1.74.0: kayda giden satırlar: isim + o satırın duası (satıra özel dua yoksa siparişin duası).
 *
 * @return array<int,array{n:int,name:string,key:string,dua_name:string,text:string,custom:bool,own:bool}>
 */
function flxc_bot_order_rows__lazy( array $o, array $state = array() ) {
	list( $names ) = flxc_bot_benef_lines( $o );
	$qty           = max( 1, (int) ( $o['qty'] ?? 1 ) );
	$payer         = trim( (string) ( $state['full'] ?? '' ) );
	while ( count( $names ) < $qty ) {
		$names[] = '' !== $payer ? $payer : __( 'donor\'s name', 'flx-chat' );
	}
	$rows = array();
	foreach ( $names as $i => $n ) {
		$r      = $o['row_duas'][ $i + 1 ] ?? null;
		$rows[] = array(
			'n'        => $i + 1,
			'name'     => (string) $n,
			'key'      => (string) ( $r ? $r['key'] : ( $o['dua_key'] ?? '' ) ),
			'dua_name' => (string) ( $r ? ( $r['name'] ?? '' ) : ( $o['dua_name'] ?? '' ) ),
			'text'     => (string) ( $r ? $r['text'] : ( $o['dua_text'] ?? '' ) ),
			'custom'   => $r ? ! empty( $r['custom'] ) : ! empty( $o['dua_custom'] ),
			'own'      => (bool) $r,
		);
	}
	return (array) apply_filters( 'flxc_bot_order_rows', $rows, $o, $state );
}

/**
 * 1.72.0 (Ahmet): referans kişiler. Kurbanla / bağışla ilgili ödeyen (cari) ve "kimin adına" dışındaki kişiler
 * (ör. "bu da referans" diye gönderilen kişi kartı): ad + numara. Kayda meta ref_contacts olarak yazılır, kişi Flux CRM'e eklenir.
 *
 * @return array<int,array{name?:string,phone?:string}>
 */
function flxc_bot_ref_people__lazy( array $list ) {
	$out = array();
	foreach ( $list as $r ) {
		if ( ! is_array( $r ) ) {
			continue;
		}
		$n = trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( (string) ( $r['name'] ?? '' ) ) ) );
		$p = ! empty( $r['phone'] ) ? flxc_normalize_phone( (string) $r['phone'] ) : '';
		$p = strlen( $p ) >= 8 ? $p : '';
		if ( '' === $n && '' === $p ) {
			continue;
		}
		$k         = '' !== $p ? substr( $p, -10 ) : flxc_bot_lower( $n );
		$out[ $k ] = ( $out[ $k ] ?? array() ) + array_filter(
			array( 'name' => mb_substr( $n, 0, 120 ), 'phone' => $p ),
			static function ( $v ) {
				return '' !== $v;
			}
		); // ilk yazılış korunur
	}
	return array_slice( array_values( $out ), 0, 10 );
}

/**
 * 1.73.0 (Ahmet): dua düzenleme ayrı bir AI çağrısıyla. Sohbet modeli "ekle" isteğinde duayı baştan yazıyordu;
 * burada yalnız dua metni ve istek gider, sistem talimatı mevcut metni korumayı ister ve sonuç denetlenir
 * (eski metnin kelimelerinin çoğu kalmalı). mode=replace: kişinin / personelin kendi metni aynen kullanılır.
 */
function flxc_bot_edit_dua( array $a, $chat, array &$state, array &$ctx, $sandbox, $save ) {
	$staff = function_exists( 'flxc_staff_identity' ) && ! empty( $state['staff_preview']['type_id'] ) ? flxc_staff_identity( $chat, $state ) : null;
	if ( $staff && ! empty( $state['order']['type'] ) && (int) ( $state['order_at'] ?? 0 ) > (int) ( $state['staff_preview']['at'] ?? 0 ) ) {
		$staff = null; // personel kendi adına (set_order) daha yeni bir özet hazırladı
	}
	$rows = array_values( array_unique( array_filter( array_map( 'intval', (array) ( $a['rows'] ?? array() ) ) ) ) );
	if ( $rows || 'type' === ( $a['mode'] ?? '' ) ) {
		return flxc_bot_edit_dua_rows( $rows, $a, $chat, $state, $ctx, $sandbox, $save, $staff );
	}
	$cur = $staff ? (string) ( $state['staff_preview']['dua_out'] ?? '' ) : (string) ( $state['order']['dua_text'] ?? '' );
	if ( '' === trim( $cur ) ) {
		return array( 'ok' => false, 'error' => 'Bu özette dua metni yok. Önce ' . ( $staff ? 'staff_create_donation(confirmed=false)' : 'set_order' ) . ' ile kurban özetini hazırla.' );
	}
	if ( 'replace' === ( $a['mode'] ?? '' ) ) {
		$new = trim( sanitize_textarea_field( (string) ( $a['text'] ?? '' ) ) );
		if ( mb_strlen( $new ) < 10 ) {
			return array( 'ok' => false, 'error' => 'Yeni dua metni boş ya da çok kısa; kişinin yazdığı tam metni text olarak ver.' );
		}
	} else {
		$req = trim( sanitize_textarea_field( (string) ( $a['request'] ?? '' ) ) );
		if ( '' === $req ) {
			return array( 'ok' => false, 'error' => 'request boş: kişinin istediği eklemeyi yaz.' );
		}
		$new = flxc_bot_dua_ai_edit( $cur, $req, $ctx );
		if ( is_wp_error( $new ) ) {
			return array( 'ok' => false, 'error' => $new->get_error_message() );
		}
	}
	$new  = mb_substr( $new, 0, 3000 );
	$note = 'Dua metni güncellendi; yeni özet sistemce gönderilecek, metni tekrar yazma. Tek kısa cümleyle onay iste.';
	if ( $staff ) {
		$args              = array_diff_key( (array) $state['staff_preview'], array_flip( array( 'at', 'dua_out', 'dua_custom_text' ) ) );
		$args['dua_text']  = $new;
		$args['confirmed'] = false;
		$state['staff_preview']['dua_custom_text'] = $new;
		$save( $state );
		$res = flxc_staff_create_donation( $staff, $args, $chat, $state, $ctx, $sandbox, $save );
		if ( empty( $res['sent'] ) ) {
			return array( 'ok' => false, 'error' => (string) ( $res['error'] ?? 'Özet yenilenemedi.' ) );
		}
		return array( 'ok' => true, 'sent' => 'summary_after', 'note' => $note . ' Onayda staff_create_donation çağırırken dua_text verme: sistem bu metni kullanır.' );
	}
	$o = (array) $state['order'];
	$b = flxc_bot_build_order(
		array(
			'type_id'       => (int) ( $o['type'] ?? 0 ),
			'option'        => (string) ( $o['option'] ?? '' ),
			'unit_price'    => (float) ( $o['unit_price'] ?? 0 ) > (float) ( $o['base_price'] ?? 0 ) ? (float) $o['unit_price'] : 0, // 1.82.0
			'extras'        => (array) ( $o['extras'] ?? array() ),
			'quantity'      => (int) ( $o['qty'] ?? 1 ),
			'amount'        => '' === (string) ( $o['option'] ?? '' ) ? ( $o['amount'] ?? 0 ) : 0,
			'beneficiaries' => (array) ( $o['benef'] ?? array() ),
			'refs'          => (array) ( $o['refs'] ?? array() ),
			'dua_key'       => (string) ( $o['dua_key'] ?? '' ),
			'dua_text'      => $new,
			'donor_name'    => (string) ( $state['full'] ?? '' ),
			'row_duas'      => (array) ( $o['row_duas'] ?? array() ),
		)
	);
	if ( is_wp_error( $b ) ) {
		return array( 'ok' => false, 'error' => $b->get_error_message() );
	}
	$b['dua_custom']   = true;
	$state['order']    = $b;
	$state['order_at'] = time();
	$save( $state );
	$sum_state = $state + ( ! empty( $chat['phone'] ) ? array( 'payer_phone' => (string) $chat['phone'] ) : array() );
	if ( '' === trim( (string) ( $sum_state['full'] ?? '' ) ) ) {
		$sum_state['full'] = flxc_bot_payer_display( $chat );
	}
	flxc_bot_queue_order_summary( $ctx, $b, $sum_state );
	return array( 'ok' => true, 'sent' => 'summary_after', 'note' => $note );
}

/**
 * 1.74.0 (Ahmet): "12. kurbanın duasını şifa yap", "en alttakine annemi de ekle": yalnız verilen satırların duası
 * değişir (order.row_duas). Satır yoksa (mode=type) tüm kaydın dua türü değişir.
 */
function flxc_bot_edit_dua_rows( array $rows, array $a, $chat, array &$state, array &$ctx, $sandbox, $save, $staff ) {
	$mode = (string) ( $a['mode'] ?? 'add' );
	if ( $staff ) {
		$sp    = (array) $state['staff_preview'];
		$donor = trim( (string) ( $sp['donor_name'] ?? '' ) );
		$o     = flxc_bot_build_order(
			array(
				'type_id'       => (int) ( $sp['type_id'] ?? 0 ),
				'option'        => (string) ( $sp['option'] ?? '' ),
				'unit_price'    => $sp['unit_price'] ?? 0, // 1.82.0
				'extras'        => (array) ( $sp['extras'] ?? array() ),
				'quantity'      => (int) ( $sp['quantity'] ?? 1 ),
				'amount'        => $sp['amount'] ?? 0,
				'donor_name'    => $donor,
				'beneficiaries' => ! empty( $sp['beneficiaries'] ) ? (array) $sp['beneficiaries'] : ( '' !== $donor ? array( array( 'name' => $donor, 'count' => max( 1, (int) ( $sp['quantity'] ?? 1 ) ) ) ) : array() ),
				'dua_key'       => (string) ( $sp['dua_key'] ?? '' ),
				'dua_text'      => (string) ( $sp['dua_custom_text'] ?? '' ),
				'refs'          => (array) ( $sp['refs'] ?? array() ),
				'row_duas'      => (array) ( $sp['row_duas'] ?? array() ),
			)
		);
		$who = array( 'full' => $donor );
	} else {
		$o   = (array) ( $state['order'] ?? array() );
		$who = $state;
	}
	if ( is_wp_error( $o ) || empty( $o['type'] ) && empty( $o['qty'] ) ) {
		return array( 'ok' => false, 'error' => 'Önce özeti hazırla (set_order ya da staff_create_donation confirmed=false).' );
	}
	$qty = max( 1, (int) ( $o['qty'] ?? 1 ) );
	foreach ( $rows as $n ) {
		if ( $n < 1 || $n > $qty ) {
			return array( 'ok' => false, 'error' => sprintf( 'Satır %1$d yok; bu kayıtta 1–%2$d arası satır var. "En alttaki" = %2$d.', $n, $qty ) );
		}
	}
	$key = sanitize_key( (string) ( $a['dua_key'] ?? '' ) );
	$all = flxc_bot_order_rows( $o, $who );
	$rd  = (array) ( $o['row_duas'] ?? array() );
	if ( 'type' === $mode ) {
		if ( '' === $key ) {
			return array( 'ok' => false, 'error' => 'mode=type için dua_key ver (ör. sifa).' );
		}
		if ( ! $rows ) {
			$rows = range( 1, $qty );
		}
		foreach ( $rows as $n ) {
			$rd[ $n ] = array( 'key' => $key, 'text' => '' );
		}
	} elseif ( 'replace' === $mode ) {
		$new = trim( sanitize_textarea_field( (string) ( $a['text'] ?? '' ) ) );
		if ( mb_strlen( $new ) < 10 ) {
			return array( 'ok' => false, 'error' => 'Yeni dua metni boş ya da çok kısa; kişinin yazdığı tam metni text olarak ver.' );
		}
		foreach ( $rows as $n ) {
			$rd[ $n ] = array( 'key' => $all[ $n - 1 ]['key'], 'text' => mb_substr( $new, 0, 3000 ), 'custom' => true );
		}
	} else {
		$req = trim( sanitize_textarea_field( (string) ( $a['request'] ?? '' ) ) );
		if ( '' === $req ) {
			return array( 'ok' => false, 'error' => 'request boş: kişinin istediği eklemeyi yaz.' );
		}
		if ( count( $rows ) > 5 ) {
			return array( 'ok' => false, 'error' => 'Ekleme en çok 5 satıra tek tek yapılır. Daha fazlası için rows vermeden tüm kayda uygula ya da satırları kişiye sor.' );
		}
		foreach ( $rows as $n ) {
			$cur = (string) $all[ $n - 1 ]['text'];
			if ( '' === trim( $cur ) ) {
				return array( 'ok' => false, 'error' => sprintf( 'Satır %d için dua metni yok.', $n ) );
			}
			$new = flxc_bot_dua_ai_edit( $cur, $req, $ctx );
			if ( is_wp_error( $new ) ) {
				return array( 'ok' => false, 'error' => $new->get_error_message() );
			}
			$rd[ $n ] = array( 'key' => $all[ $n - 1 ]['key'], 'text' => mb_substr( $new, 0, 3000 ), 'custom' => true );
		}
	}
	$note = sprintf( 'Satır %s duası güncellendi; yeni özet ve tablo sistemce gönderilecek, metni tekrar yazma. Tek kısa cümleyle onay iste.', implode( ', ', $rows ) );
	if ( $staff ) {
		$args              = array_diff_key( (array) $state['staff_preview'], array_flip( array( 'at', 'dua_out', 'dua_custom_text' ) ) );
		$args['row_duas']  = $rd;
		$args['dua_text']  = (string) ( $state['staff_preview']['dua_custom_text'] ?? '' );
		$args['confirmed'] = false;
		$state['staff_preview']['row_duas'] = $rd;
		$save( $state );
		$res = flxc_staff_create_donation( $staff, $args, $chat, $state, $ctx, $sandbox, $save );
		if ( empty( $res['sent'] ) ) {
			return array( 'ok' => false, 'error' => (string) ( $res['error'] ?? 'Özet yenilenemedi.' ) );
		}
		return array( 'ok' => true, 'sent' => 'summary_after', 'note' => $note );
	}
	$b = flxc_bot_build_order(
		array(
			'type_id'       => (int) ( $o['type'] ?? 0 ),
			'option'        => (string) ( $o['option'] ?? '' ),
			'unit_price'    => (float) ( $o['unit_price'] ?? 0 ) > (float) ( $o['base_price'] ?? 0 ) ? (float) $o['unit_price'] : 0, // 1.82.0
			'extras'        => (array) ( $o['extras'] ?? array() ),
			'quantity'      => $qty,
			'amount'        => '' === (string) ( $o['option'] ?? '' ) ? ( $o['amount'] ?? 0 ) : 0,
			'beneficiaries' => (array) ( $o['benef'] ?? array() ),
			'refs'          => (array) ( $o['refs'] ?? array() ),
			'dua_key'       => (string) ( $o['dua_key'] ?? '' ),
			'dua_text'      => ! empty( $o['dua_custom'] ) ? (string) ( $o['dua_text'] ?? '' ) : '',
			'donor_name'    => (string) ( $state['full'] ?? '' ),
			'row_duas'      => $rd,
		)
	);
	if ( is_wp_error( $b ) ) {
		return array( 'ok' => false, 'error' => $b->get_error_message() );
	}
	$b['dua_custom']   = ! empty( $o['dua_custom'] );
	$state['order']    = $b;
	$state['order_at'] = time();
	$save( $state );
	$sum_state = $state + ( ! empty( $chat['phone'] ) ? array( 'payer_phone' => (string) $chat['phone'] ) : array() );
	if ( '' === trim( (string) ( $sum_state['full'] ?? '' ) ) ) {
		$sum_state['full'] = flxc_bot_payer_display( $chat );
	}
	flxc_bot_queue_order_summary( $ctx, $b, $sum_state );
	return array( 'ok' => true, 'sent' => 'summary_after', 'note' => $note );
}

/** Mevcut dua metnine yalnız istenen eklemeyi yaptıran ayrı AI çağrısı (kendi sistem talimatıyla). */
function flxc_bot_dua_ai_edit( $text, $request, array &$ctx ) {
	$sys  = (string) apply_filters(
		'flxc_bot_dua_edit_prompt',
		implode(
			"\n",
			array(
				'Sen bir dua metni editörüsün. Sana MEVCUT DUA METNİ ve kişinin istediği EKLEME verilir.',
				'- Mevcut metni kelimesi kelimesine koru: hiçbir cümleyi silme, kısaltma, yeniden yazma ya da sırasını değiştirme; satır sonlarını koru.',
				'- İsteği metnin en uygun yerine doğal, saygılı ve metnin diliyle uyumlu biçimde yedir. Örnek: "Erol Çağlayan adına" + "kardeşleri ve teyzeleri de" → "Erol Çağlayan, kardeşleri ve teyzeleri adına"; gerekirse ilgili dua cümlesinde onları da an.',
				'- Yalnız istenen kişiyi / dileği ekle; yeni dilek, bilgi ya da isim uydurma. Anlamı açık yazım hatasını (ör. "tezyez" → teyze) doğru yaz.',
				'- Kurban için "kesmek, kesim" kelimelerini kullanma.',
				'- Çıktı yalnız düzenlenmiş tam dua metni olsun: açıklama, başlık, tırnak ya da kod bloğu yok.',
			)
		)
	);
	$user = "MEVCUT DUA METNİ:\n" . $text . "\n\nİSTENEN EKLEME / DEĞİŞİKLİK:\n" . $request;
	for ( $try = 0; $try < 2; $try++ ) {
		$left = ! empty( $ctx['deadline'] ) ? (int) $ctx['deadline'] - time() : 40;
		if ( $left < 8 ) {
			break;
		}
		$r = flxc_ai_chat(
			array(
				array( 'role' => 'system', 'content' => $sys ),
				array( 'role' => 'user', 'content' => $user . ( $try ? "\n\nÖNEMLİ: Önceki denemede mevcut metin değişti. Mevcut cümleleri harfi harfine koru, yalnız ekleme yap." : '' ) ),
			),
			array(
				'purpose'    => 'bot',
				'max_tokens' => 2000,
				'timeout'    => min( 40, $left ),
			)
		);
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		if ( isset( $r['_usage'] ) ) {
			$ctx['usage'][] = $r['_usage'];
		}
		$out = trim( flxc_ai_clean_text( (string) ( $r['content'] ?? '' ) ) );
		$out = trim( (string) preg_replace( '/^```[a-z]*\s*|\s*```$/iu', '', $out ), " \t\n\r\"" );
		if ( flxc_bot_dua_kept( $text, $out ) ) {
			return $out;
		}
	}
	return new WP_Error( 'flxc_dua_edit', 'Ekleme mevcut dua korunarak yapılamadı. Kişiden eklemeyi biraz daha açık yazmasını ya da duanın tam metnini göndermesini iste (sonra mode=replace).' );
}

/** Düzenlenmiş metin eskisini koruyor mu: eski kelimelerin en az %85'i yerinde ve metin kısalmamış. */
function flxc_bot_dua_kept( $old, $new ) {
	$old = (string) $old;
	$new = (string) $new;
	if ( '' === trim( $new ) || mb_strlen( $new ) < mb_strlen( $old ) * 0.95 || mb_strlen( $new ) > mb_strlen( $old ) * 2 + 800 ) {
		return false;
	}
	$words = static function ( $t ) {
		preg_match_all( '/[\p{L}\p{N}]+/u', mb_strtolower( $t ), $m );
		return array_count_values( $m[0] );
	};
	$a    = $words( $old );
	$b    = $words( $new );
	$all  = array_sum( $a );
	$kept = 0;
	foreach ( $a as $w => $n ) {
		$kept += min( $n, (int) ( $b[ $w ] ?? 0 ) );
	}
	return $all > 0 && $kept / $all >= 0.85;
}

/** set_order / staff_create_donation "refs" parametresi. */
function flxc_bot_refs_schema__lazy() {
	return array(
		'type'        => 'array',
		'items'       => array(
			'type'       => 'object',
			'properties' => array(
				'name'  => array( 'type' => 'string' ),
				'phone' => array( 'type' => 'string' ),
			),
		),
		'description' => 'Referans kişiler: kişi "bu da referans", "referans olarak ekle" diyerek ad + numara ya da kişi kartı verdiyse (kartın adı ve numarası). Kimin adına ya da ödeyecek kişi DEĞİLDİR; bunlar için soru sorma. Her çağrıda o ana kadarki tüm referansları ver.',
	);
}

/** Ödeyen sohbet sahibinin görünen adı (kayıtlı ad, yoksa WhatsApp adı; numaraya benzeyen ad sayılmaz). */
function flxc_bot_payer_display( $chat ) {
	foreach ( array( (string) ( $chat['name'] ?? '' ), (string) ( $chat['push_name'] ?? '' ) ) as $n ) {
		$n = trim( $n );
		if ( '' !== $n && preg_match( '/\p{L}/u', $n ) ) {
			return $n;
		}
	}
	return '';
}

/** Referans kişi satırı: "Ad Soyad (+90 5xx…)"; ad yoksa yalnız numara. */
function flxc_bot_ref_text__lazy( array $r ) {
	$n = trim( (string) ( $r['name'] ?? '' ) );
	$p = ! empty( $r['phone'] ) ? flxc_format_phone( (string) $r['phone'] ) : '';
	return '' !== $n ? $n . ( '' !== $p ? ' (' . $p . ')' : '' ) : $p;
}

/**
 * Flux Donate'a giden isimler: her adet için bir satır (count kadar tekrar), en fazla adet sayısı kadar.
 * İletişim bilgileri isim başına bir kez gider.
 *
 * @return array{0:string[],1:array[]} isimler, iletişim satırları
 */
function flxc_bot_benef_lines__lazy( array $o ) {
	$names    = array();
	$contacts = array();
	foreach ( (array) $o['benef'] as $b ) {
		$cnt = max( 1, (int) ( $b['count'] ?? 1 ) );
		$num = ! empty( $b['numbered'] ) && $cnt > 1;
		for ( $i = 0; $i < $cnt && count( $names ) < (int) $o['qty']; $i++ ) {
			$names[] = $num ? $b['name'] . ' ' . number_format_i18n( $i + 1 ) : $b['name'];
		}
		unset( $b['count'], $b['numbered'] );
		$contacts[] = $b;
	}
	return array( $names, $contacts );
}

/**
 * 1.68.0 (Ahmet): ödeme planı: yöntem (nakit / kart / havale / kişi seçsin) ve peşin ya da en çok 3 taksit.
 * Söylenmeyen yöntem "choose", söylenmeyen taksit "peşin" olur. Özet bu satırı sistemden üretir.
 *
 * @return array{method:string,installments:int,parts:float[]}|WP_Error
 */
function flxc_bot_pay_plan__lazy( $method, $installments, $amount, array $dues = array(), $start = '' ) {
	$method = in_array( $method, array( 'cash', 'card', 'havale', 'choose' ), true ) ? $method : 'choose';
	$n      = max( 1, (int) $installments );
	if ( $n > 3 ) {
		return new WP_Error( 'flxc_inst', 'En çok 3 taksit yapılabilir. Personele söyle; daha fazlası gerekiyorsa kaydı peşin ya da 3 taksitle açıp ekibe bildirsin.' );
	}
	$amount = round( (float) $amount, 2 );
	$parts  = array();
	$each   = $n > 1 ? floor( $amount / $n * 100 ) / 100 : $amount;
	for ( $i = 1; $i < $n; $i++ ) {
		$parts[] = $each;
	}
	$parts[] = round( $amount - array_sum( $parts ), 2 );
	$plan    = array( 'method' => $method, 'installments' => $n, 'parts' => $parts );
	// 1.81.0 (Ahmet): taksit vadeleri. Personel tarih verdiyse o; yoksa ilk taksit istenen tarih (ya da bugün), sonrakiler 30'ar gün sonra.
	if ( $n > 1 ) {
		$plan['dues'] = flxc_bot_pay_dues( $n, $dues, $start );
	}
	return $plan;
}

/** @return string[] YYYY-MM-DD, taksit sayısı kadar */
function flxc_bot_pay_dues( $n, array $dues = array(), $start = '' ) {
	$out  = array();
	$prev = '';
	$base = flxc_bot_target_date( (string) $start );
	$base = '' !== $base ? $base : wp_date( 'Y-m-d' );
	for ( $i = 0; $i < $n; $i++ ) {
		$d = isset( $dues[ $i ] ) ? flxc_bot_target_date( (string) $dues[ $i ] ) : '';
		if ( '' === $d || ( '' !== $prev && $d < $prev ) ) {
			$d = '' === $prev ? $base : wp_date( 'Y-m-d', strtotime( $prev . ' 12:00:00 +30 days' ) );
		}
		$out[] = $d;
		$prev  = $d;
	}
	return $out;
}

/** İstenen tarih: bugün ya da ileri bir YYYY-MM-DD; geçersiz ya da geçmişse ''. */
function flxc_bot_target_date__lazy( $date ) {
	$date = trim( (string) $date );
	if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $date ) || false === strtotime( $date ) ) {
		return '';
	}
	return $date >= wp_date( 'Y-m-d' ) ? $date : '';
}

/** "Nakit · 3 taksit (2.000 ₺ + 2.000 ₺ + 2.000 ₺)". */
function flxc_bot_pay_plan_text__lazy( array $plan, $currency = '' ) {
	$names = array(
		'cash'   => __( 'Cash', 'flx-chat' ),
		'card'   => __( 'Card', 'flx-chat' ),
		'havale' => __( 'Bank transfer', 'flx-chat' ),
		'choose' => __( 'Card or bank transfer (the payer chooses)', 'flx-chat' ),
	);
	$txt = $names[ $plan['method'] ] ?? $names['choose'];
	if ( (int) $plan['installments'] > 1 ) {
		$amts = array_map(
			static function ( $a ) use ( $currency ) {
				return flxc_money( $a, $currency );
			},
			(array) $plan['parts']
		);
		if ( ! empty( $plan['dues'] ) ) {
			foreach ( $amts as $i => $am ) {
				$amts[ $i ] = $am . ( isset( $plan['dues'][ $i ] ) ? ' (' . wp_date( 'j M', strtotime( $plan['dues'][ $i ] . ' 12:00:00' ) ) . ')' : '' );
			}
		}
		/* translators: 1: installment count, 2: amounts */
		$txt .= ' · ' . sprintf( __( '%1$d installments (%2$s)', 'flx-chat' ), (int) $plan['installments'], implode( ' + ', $amts ) );
	} else {
		$txt .= ' · ' . __( 'In full', 'flx-chat' );
	}
	return $txt;
}

/** Modele giden tek satırlık kısa özet (dua ve vekâlet metnini tekrarlamaz; token tasarrufu). */
function flxc_bot_order_brief__lazy( array $o, array $state = array() ) {
	$what = (string) ( $o['title'] ?? '' );
	if ( ! empty( $o['label'] ) && false === mb_stripos( $what, (string) $o['label'] ) ) {
		$what .= ' · ' . (string) $o['label'];
	}
	$parts = array(
		$what,
		number_format_i18n( (int) ( $o['qty'] ?? 1 ) ) . ' ' . ( '' !== (string) ( $o['unit'] ?? '' ) ? (string) $o['unit'] : __( 'unit', 'flx-chat' ) ),
		flxc_money( $o['amount'] ?? 0, $o['currency'] ?? '' ),
	);
	if ( (float) ( $o['unit_price'] ?? 0 ) - (float) ( $o['base_price'] ?? 0 ) >= 0.005 ) {
		$parts[] = 'Birim: ' . flxc_money( (float) $o['unit_price'], $o['currency'] ?? '' ) . ' (başlangıç ' . flxc_money( (float) $o['base_price'], $o['currency'] ?? '' ) . ')';
	}
	foreach ( (array) ( $o['extras'] ?? array() ) as $x ) {
		$parts[] = 'Ek: ' . (string) ( $x['label'] ?? '' ) . ' ' . flxc_money( (float) ( $x['amount'] ?? 0 ), $o['currency'] ?? '' );
	}
	if ( ! empty( $o['benef'] ) ) {
		$names = array();
		foreach ( (array) $o['benef'] as $b ) {
			if ( ! empty( $b['name'] ) ) {
				$names[] = (string) $b['name'];
			}
		}
		if ( $names ) {
			$parts[] = 'Adına: ' . implode( ', ', $names );
		}
	}
	$payer = trim( (string) ( $state['full'] ?? '' ) );
	$pph   = ! empty( $state['payer_phone'] ) ? flxc_format_phone( flxc_normalize_phone( (string) $state['payer_phone'] ) ) : '';
	if ( '' !== $payer || '' !== $pph ) {
		$parts[] = 'Ödeyecek: ' . ( '' !== $payer ? $payer : '(ad soyad yok, sor)' ) . ( '' !== $pph ? ' (' . $pph . ')' : '' );
	}
	if ( ! empty( $o['refs'] ) ) {
		$parts[] = 'Referans: ' . implode( ', ', array_map( 'flxc_bot_ref_text', (array) $o['refs'] ) );
	}
	if ( ! empty( $state['target_date'] ) ) {
		$parts[] = 'Tarih: ' . (string) $state['target_date'];
	}
	if ( ! empty( $state['pay_plan'] ) && is_array( $state['pay_plan'] ) ) {
		$parts[] = 'Ödeme: ' . flxc_bot_pay_plan_text( $state['pay_plan'], (string) ( $o['currency'] ?? '' ) );
	}
	if ( ! empty( $o['dua_name'] ) ) {
		$parts[] = 'Dua: ' . (string) $o['dua_name'];
	} elseif ( ! empty( $o['dua_text'] ) ) {
		$parts[] = 'Dua: özel';
	}
	if ( ! empty( $o['proxy'] ) ) {
		$parts[] = 'Vekâlet gerekli';
	}
	return implode( ' · ', array_filter( $parts ) );
}

/** Tam özeti (dua + vekâlet dahil) sistem mesajı olarak kuyruğa alır; aynı turda tekrar çağrılırsa günceller. */
function flxc_bot_queue_summary( array &$ctx, $summary ) {
	$summary = trim( (string) $summary );
	if ( '' === $summary ) {
		return;
	}
	if ( ! isset( $ctx['after'] ) || ! is_array( $ctx['after'] ) ) {
		$ctx['after'] = array();
	}
	if ( isset( $ctx['summary_idx'] ) && isset( $ctx['after'][ $ctx['summary_idx'] ] ) ) {
		$ctx['after'][ $ctx['summary_idx'] ] = $summary;
	} else {
		$ctx['summary_idx'] = count( $ctx['after'] );
		$ctx['after'][]     = $summary;
	}
}

/** "1–10, 12" gibi satır aralığı. */
function flxc_bot_row_ranges( array $nums ) {
	sort( $nums );
	$out   = array();
	$start = null;
	$prev  = null;
	foreach ( $nums as $n ) {
		if ( null !== $prev && $n === $prev + 1 ) {
			$prev = $n;
			continue;
		}
		if ( null !== $start ) {
			$out[] = $start === $prev ? (string) $start : $start . '–' . $prev;
		}
		$start = $n;
		$prev  = $n;
	}
	if ( null !== $start ) {
		$out[] = $start === $prev ? (string) $start : $start . '–' . $prev;
	}
	/* translators: %s: row numbers */
	return sprintf( __( 'rows %s', 'flx-chat' ), implode( ', ', $out ) );
}

/** 1.74.0: özet metnini ve (adet eşiği geçtiyse) tablo görselini birlikte kuyruğa alır. */
function flxc_bot_queue_order_summary__lazy( array &$ctx, array $o, array $state ) {
	$svgs = function_exists( 'flxc_bot_order_table_svgs' ) ? flxc_bot_order_table_svgs( $o, $state ) : array();
	// Uzun listede (toplu kayıt) metin özeti kısalır: isimler ve dua metinleri tablo görselinde.
	if ( $svgs && (int) ( $o['qty'] ?? 1 ) >= (int) apply_filters( 'flxc_bot_order_table_compact', 11 ) ) {
		$state['table_compact'] = 1;
	}
	flxc_bot_queue_summary( $ctx, flxc_bot_order_summary( $o, $state ) );
	if ( $svgs ) {
		$ctx['summary_svg'] = $svgs;
	} else {
		unset( $ctx['summary_svg'] );
	}
}

function flxc_bot_order_summary__lazy( array $o, array $state = array() ) {
	$what = $o['title'];
	if ( $o['label'] && false === mb_stripos( $o['title'], $o['label'] ) ) {
		$what .= ' · ' . $o['label'];
	}
	$has_cert = array_key_exists( 'cert', $o ) ? ! empty( $o['cert'] ) : empty( $o['proxy'] );
	$lines    = array();
	$lines[]  = '*' . $what . '*: ' . number_format_i18n( $o['qty'] ) . ' ' . ( '' !== $o['unit'] ? $o['unit'] : __( 'unit', 'flx-chat' ) );
	// 1.82.0: başlangıç fiyatı üstü birim fiyat ve ek bağışlar (zekât gibi) toplamdan önce ayrı satırda.
	if ( (float) ( $o['unit_price'] ?? 0 ) - (float) ( $o['base_price'] ?? 0 ) >= 0.005 ) {
		/* translators: 1: unit price, 2: starting price */
		$lines[] = __( 'Unit price', 'flx-chat' ) . ': ' . sprintf( __( '%1$s (starting price %2$s)', 'flx-chat' ), flxc_money( (float) $o['unit_price'], $o['currency'] ), flxc_money( (float) $o['base_price'], $o['currency'] ) );
	}
	foreach ( (array) ( $o['extras'] ?? array() ) as $x ) {
		$lines[] = __( 'Extra gift', 'flx-chat' ) . ': ' . (string) ( $x['label'] ?? '' ) . ' ' . flxc_money( (float) ( $x['amount'] ?? 0 ), $o['currency'] );
	}
	$lines[]  = __( 'Total', 'flx-chat' ) . ': *' . flxc_money( $o['amount'], $o['currency'] ) . '*';
	if ( $o['benef'] ) {
		$names = array();
		foreach ( $o['benef'] as $b ) {
			if ( ! $has_cert ) {
				// 1.72.0 (Ahmet): "Kimin adına" serbest metindir ("Peygamber Efendimiz adına" gibi); numara / yakınlık eklenmez.
				$names[] = $b['name'];
				continue;
			}
			$extra   = array_filter( array( $b['relation'] ?? '', ! empty( $b['phone'] ) ? flxc_format_phone( $b['phone'] ) : '' ) );
			$names[] = $b['name'] . ( $extra ? ' (' . implode( ', ', $extra ) . ')' : '' ) . ( ! empty( $b['email'] ) ? ' ' . $b['email'] : '' );
		}
		if ( (int) $o['qty'] > 1 ) {
			// 1.27.0 (Ahmet): onaydan önce her isim ayrı satırda. Sertifikalı türde her isme ayrı sertifika;
			// kurban gibi sertifikasız türde "Kimin adına:" başlığıyla listelenir.
			$unit  = '' !== (string) $o['unit'] ? $o['unit'] : __( 'unit', 'flx-chat' );
			$certs = array();
			$used  = 0;
			foreach ( $o['benef'] as $i => $b ) {
				$cnt     = min( max( 1, (int) ( $b['count'] ?? 1 ) ), (int) $o['qty'] - $used );
				$used   += $cnt;
				// 1.74.0: numaralı isimde aralık görünür ("Sahibi niyetine 1–10").
				$certs[] = array( ! empty( $b['numbered'] ) && $cnt > 1 ? $names[ $i ] . ' 1–' . number_format_i18n( $cnt ) : $names[ $i ], $cnt );
			}
			$rest = (int) $o['qty'] - $used;
			if ( $rest > 0 ) {
				$certs[] = array( ! empty( $state['full'] ) ? $state['full'] : __( 'donor\'s name', 'flx-chat' ), $rest );
			}
			if ( ! empty( $state['table_compact'] ) ) {
				/* translators: %s: number of rows */
				$lines[] = ( $has_cert ? __( 'Certificates (one per name):', 'flx-chat' ) : __( 'On behalf of:', 'flx-chat' ) ) . ' ' . sprintf( __( '%s rows, see the table', 'flx-chat' ), number_format_i18n( (int) $o['qty'] ) );
			} else {
				$lines[] = $has_cert ? __( 'Certificates (one per name):', 'flx-chat' ) : __( 'On behalf of:', 'flx-chat' );
				$i       = 0;
				foreach ( $certs as $c ) {
					$lines[] = ( ++$i ) . '. ' . $c[0] . ' · ' . number_format_i18n( $c[1] ) . ' ' . $unit;
				}
			}
		} else {
			$lines[] = ( $has_cert ? __( 'Certificate: ', 'flx-chat' ) : __( 'On behalf of: ', 'flx-chat' ) ) . $names[0];
		}
		if ( $has_cert && flxc_benef_cert_on() && array_filter( array_column( $o['benef'], 'phone' ) ) ) {
			$lines[] = __( 'Once the payment is approved, the certificate is also sent to this number on WhatsApp.', 'flx-chat' );
		}
	} elseif ( ! $has_cert && ! empty( $state['full'] ) ) {
		$lines[] = __( 'On behalf of: ', 'flx-chat' ) . (string) $state['full'];
	}
	// 1.72.0 (Ahmet): ödeyecek kişide (cari) önce ad soyad, sonra numara; ad bilinmiyorsa bunu açıkça yazar.
	$payer_phone = ! empty( $state['payer_phone'] ) ? flxc_format_phone( flxc_normalize_phone( (string) $state['payer_phone'] ) ) : '';
	$payer_name  = trim( (string) ( $state['full'] ?? '' ) );
	if ( '' !== $payer_name || '' !== $payer_phone ) {
		$payer_txt = '' !== $payer_name ? $payer_name : __( 'name not given yet', 'flx-chat' );
		$lines[]   = __( 'Payer', 'flx-chat' ) . ': ' . $payer_txt . ( '' !== $payer_phone ? ' (' . $payer_phone . ')' : '' );
	}
	foreach ( (array) ( $o['refs'] ?? array() ) as $r ) {
		$lines[] = __( 'Reference', 'flx-chat' ) . ': ' . flxc_bot_ref_text( (array) $r );
	}
	if ( ! empty( $state['pay_plan'] ) && is_array( $state['pay_plan'] ) ) {
		$lines[] = __( 'Payment', 'flx-chat' ) . ': ' . flxc_bot_pay_plan_text( $state['pay_plan'], (string) ( $o['currency'] ?? '' ) );
	}
	// 1.69.0: istenen tarih son onayda hep görünür (ileri tarihli olabilir); yoksa "belirtilmedi".
	if ( array_key_exists( 'target_date', $state ) ) {
		$td      = (string) $state['target_date'];
		$lines[] = __( 'Requested date', 'flx-chat' ) . ': ' . ( '' !== $td ? flx_date( strtotime( $td ), 'j F Y' ) : __( 'not specified', 'flx-chat' ) );
	}
	if ( ! empty( $state['email'] ) && 'hayır' !== ( $state['email_notify'] ?? '' ) ) {
		$lines[] = __( 'Email', 'flx-chat' ) . ': ' . $state['email'] . ( 'evet' === ( $state['email_notify'] ?? '' ) ? ' ' . __( '(updates are sent to this address too)', 'flx-chat' ) : '' );
	}
	if ( ! empty( $o['row_duas'] ) && ! empty( $state['table_compact'] ) ) {
		// Uzun listede yalnız dua adları ve satırları; metinler tablo görselinde.
		$by = array();
		foreach ( flxc_bot_order_rows( $o, $state ) as $r ) {
			$by[ '' !== $r['dua_name'] ? $r['dua_name'] : ( $r['custom'] ? __( 'Custom prayer', 'flx-chat' ) : '-' ) ][] = $r['n'];
		}
		$parts = array();
		foreach ( $by as $name => $nums ) {
			$parts[] = $name . ' (' . flxc_bot_row_ranges( $nums ) . ')';
		}
		$lines[] = '';
		$lines[] = '*' . __( 'Prayer', 'flx-chat' ) . ':* ' . implode( ' · ', $parts );
		$lines[] = __( 'Full prayer texts are in the table.', 'flx-chat' );
	} elseif ( ! empty( $o['row_duas'] ) ) {
		// 1.74.0: satıra özel dua varsa her dua kendi satır numaralarıyla ayrı yazılır (metinler kişinin adıyla).
		$groups = array();
		foreach ( flxc_bot_order_rows( $o, $state ) as $r ) {
			if ( '' === trim( $r['text'] ) ) {
				continue;
			}
			$gk = $r['own'] ? 'r' . md5( $r['dua_name'] . '|' . $r['text'] ) : 'base';
			if ( ! isset( $groups[ $gk ] ) ) {
				$groups[ $gk ] = array( 'name' => $r['dua_name'], 'text' => $r['own'] ? $r['text'] : (string) ( $o['dua_text'] ?? '' ), 'rows' => array() );
			}
			$groups[ $gk ]['rows'][] = $r['n'];
		}
		foreach ( $groups as $g ) {
			$lines[] = '';
			/* translators: 1: prayer name, 2: row numbers */
			$lines[] = '*' . sprintf( __( 'Prayer (%1$s) · %2$s', 'flx-chat' ), '' !== $g['name'] ? $g['name'] : '-', flxc_bot_row_ranges( $g['rows'] ) ) . ':*';
			$lines[] = $g['text'];
		}
	} elseif ( ! empty( $o['dua_text'] ) ) {
		$dua_label = ! empty( $o['dua_name'] )
			/* translators: %s: prayer name */
			? sprintf( __( 'Prayer (%s)', 'flx-chat' ), (string) $o['dua_name'] )
			: __( 'Prayer', 'flx-chat' );
		$lines[] = '';
		$lines[] = '*' . $dua_label . ':*';
		$lines[] = (string) $o['dua_text'];
	}
	if ( ! empty( $o['proxy'] ) ) {
		$lines[] = '';
		$lines[] = '*' . __( 'Proxy', 'flx-chat' ) . ':* ' . $o['proxy'];
		$lines[] = __( 'If everything looks right, you can give your proxy now. Simply reply "I give my proxy".', 'flx-chat' );
	}
	return (string) apply_filters( 'flxc_bot_order_summary', implode( "\n", $lines ), $o, $state );
}

/* ---------- Sunucunun ürettiği mesajlar ---------- */

/** WhatsApp için fiyat listesi: tek tür+tek seçenekte 1/3/5/10 tablosu; çoklu tür/seçenekte sade özet satırlar. */
function flxc_bot_price_text__lazy( $type_id = 0 ) {
	$presets = array_values( array_filter( array_map( 'absint', preg_split( '/[\s,;]+/', (string) flxc_setting( 'bot_presets' ) ) ) ) );
	$presets = $presets ? $presets : array( 1, 3, 5, 10 );
	$types   = array();
	foreach ( flxc_ai_types() as $t ) {
		if ( $type_id && $t['id'] !== $type_id ) {
			continue;
		}
		$types[] = $t;
	}
	if ( ! $types ) {
		return '';
	}
	$single_type = 1 === count( $types );
	$blocks      = array();
	foreach ( $types as $t ) {
		$opts       = (array) $t['options'];
		$opt_count  = count( $opts );
		$prices     = array_unique( array_map( static function ( $o ) { return (string) $o['price']; }, $opts ) );
		$same_price = $opt_count > 1 && 1 === count( $prices );

		// Tek tür + tek seçenek + adetli (ör. yalnız Fidan Bağışı): klasik adet tablosu (1, 3, 5, 10).
		if ( $single_type && 1 === $opt_count && $t['qty'] && ! $t['free'] ) {
			$o = $opts[0];
			$b = '*' . $t['title'] . '*';
			if ( '' !== $t['desc'] ) {
				$b .= "\n" . $t['desc'];
			}
			$rows = array();
			foreach ( $presets as $q ) {
				if ( $t['maxQty'] && $q > $t['maxQty'] ) {
					continue;
				}
				$unit   = '' !== $o['unit'] ? ' ' . ( $q > 1 ? $o['units'] : $o['unit'] ) : ' × ' . $o['label'];
				$rows[] = '• ' . number_format_i18n( $q ) . $unit . ' – *' . flxc_money( $o['price'] * $q, $t['currency'] ) . '*';
			}
			$blocks[] = $b . "\n\n" . implode( "\n", $rows );
			continue;
		}

		// Birden fazla seçenek ama aynı birim fiyat (ör. Kurban: Nafile, Adak, Akika, Şifa): tek sade satır.
		if ( $same_price && ! $t['free'] ) {
			$o     = $opts[0];
			$names = array_filter( array_map( static function ( $x ) { return trim( (string) $x['label'] ); }, $opts ) );
			$unit  = '' !== $o['unit'] ? ' / ' . $o['unit'] : '';
			$line  = '• *' . $t['title'] . '* – *' . flxc_money( $o['price'], $t['currency'] ) . '*' . $unit;
			if ( $names ) {
				$line .= ' (' . implode( ', ', $names ) . ')';
			}
			$blocks[] = $line;
			continue;
		}

		// Tek seçenek veya serbest tutar: tek satır.
		if ( 1 === $opt_count && ! $t['free'] ) {
			$o        = $opts[0];
			$unit     = '' !== $o['unit'] ? ' / ' . $o['unit'] : '';
			$blocks[] = '• *' . $t['title'] . '* – *' . flxc_money( $o['price'], $t['currency'] ) . '*' . $unit;
			continue;
		}
		if ( 0 === $opt_count && $t['free'] ) {
			/* translators: %s: lowest amount */
			$free_txt = __( 'Any amount you like', 'flx-chat' ) . ( $t['min'] > 0 ? ' (' . sprintf( __( 'at least %s', 'flx-chat' ), flxc_money( $t['min'], $t['currency'] ) ) . ')' : '' );
			$blocks[] = '• *' . $t['title'] . '* – ' . $free_txt;
			continue;
		}

		// Farklı fiyatlı çoklu seçenekler: başlık altında her seçenek tek satır.
		$rows = array();
		foreach ( $opts as $o ) {
			$unit   = '' !== $o['unit'] ? ' / ' . $o['unit'] : '';
			$rows[] = '• ' . $o['label'] . ' – *' . flxc_money( $o['price'], $t['currency'] ) . '*' . $unit;
		}
		if ( $t['free'] ) {
			/* translators: %s: lowest amount */
			$rows[] = '• ' . __( 'Any amount you like', 'flx-chat' ) . ( $t['min'] > 0 ? ' (' . sprintf( __( 'at least %s', 'flx-chat' ), flxc_money( $t['min'], $t['currency'] ) ) . ')' : '' );
		}
		$blocks[] = '*' . $t['title'] . "*\n" . implode( "\n", $rows );
	}
	// 1.82.0: başlangıç fiyatlı türler ve ek bağışlar (Flux Donate 2.61.0) listenin altında kısa notla.
	$from  = array();
	$extra = array();
	foreach ( $types as $t ) {
		if ( ! empty( $t['priceFrom'] ) ) {
			$from[] = $t['title'];
		}
		foreach ( (array) ( $t['extras'] ?? array() ) as $label ) {
			$extra[ $label ] = $label;
		}
	}
	$notes = array();
	if ( $from ) {
		/* translators: %s: donation type names */
		$notes[] = sprintf( __( 'Prices of %s are starting prices; you may give more per unit if you wish.', 'flx-chat' ), implode( ', ', $from ) );
	}
	if ( $extra ) {
		/* translators: %s: extra gifts, e.g. Zakat */
		$notes[] = sprintf( __( 'You can also add %s on top with any amount.', 'flx-chat' ), implode( ', ', $extra ) );
	}
	if ( $notes ) {
		$blocks[] = '_' . implode( ' ', $notes ) . '_';
	}
	$foot        = trim( (string) flxc_setting( 'bot_price_footer' ) );
	$foot        = '' !== $foot ? $foot : __( 'Just write which one and how many you would like.', 'flx-chat' );
	$all_bullets = true;
	foreach ( $blocks as $b ) {
		if ( 0 !== strpos( $b, '• ' ) ) {
			$all_bullets = false;
			break;
		}
	}
	return implode( $all_bullets ? "\n" : "\n\n", $blocks ) . "\n\n" . $foot;
}

/** Bağışın siparişi varsa kişiye gidecek ödeme linki (null: WooCommerce yok, eski havale mesajı). */
function flxc_bot_pay__lazy( $donation_id, $asked = '' ) {
	$order = function_exists( 'flxc_pay_order' ) ? flxc_pay_order( $donation_id ) : null;
	if ( ! $order ) {
		return null;
	}
	$pay = flxc_pay_link( $order, flxc_pay_default_method( $asked ) );
	return is_wp_error( $pay ) ? null : $pay;
}

/**
 * Kayıttan sonra: kişinin kendi ödeme linki; havalede alıcı adı, IBAN, açıklama ayrı ayrı (kolay kopyalansın).
 * 1.67.0: kart linkinin altına da havale bilgileri (ayar pay_bank_with_card); $bank verilirse (personelin kendi
 * hesabı, Flux Roles) alıcı ve IBAN onunla değişir, açıklama aynı kalır.
 *
 * @param array|null $pay  flxc_pay_link() sonucu (method, url, ref, holder, iban)
 * @param array|null $bank holder, iban: kurum hesabı yerine gidecek hesap
 */
function flxc_bot_payment_messages__lazy( array $o, $name, $pay = null, $relink = false, $bank = null ) {
	$out   = array();
	$after = trim( (string) flxc_setting( 'bot_after_payment' ) );
	$after = '' !== $after ? $after : __( 'After paying, you can send the receipt here. Thank you so much for your support 🤲', 'flx-chat' );
	$bank  = is_array( $bank ) && '' !== (string) ( $bank['iban'] ?? '' ) ? $bank : null;
	if ( $pay && 'card' === $pay['method'] ) {
		/* translators: %s: url */
		$out[] = sprintf( __( 'Your card payment page is ready 💳 %s', 'flx-chat' ), $pay['url'] ) . "\n\n" . __( 'Enter your card details on the page to complete the payment; it is protected by 3D Secure.', 'flx-chat' );
		if ( (int) flxc_setting( 'pay_bank_with_card' ) && '' !== (string) $pay['ref'] ) {
			$out[] = __( 'If you prefer a bank transfer, the details are below; press and hold each one to copy 👇', 'flx-chat' );
			$out   = array_merge( $out, flxc_bot_bank_lines( $pay, $bank, (string) $pay['ref'] ) );
		}
		if ( ! $relink ) {
			$out[] = __( 'Your donation is confirmed automatically once the payment goes through. Thank you so much for your support 🤲', 'flx-chat' );
		}
		return $out;
	}
	if ( $pay ) {
		$head = 'choose' === $pay['method']
			/* translators: %s: url */
			? sprintf( __( 'Your payment page is ready: %s', 'flx-chat' ), $pay['url'] ) . "\n\n" . __( 'On this page you can pay by card or choose bank transfer. If you prefer a bank transfer, the details are below; press and hold each one to copy 👇', 'flx-chat' )
			/* translators: %s: url */
			: sprintf( __( 'The bank transfer details of your donation are on this page: %s', 'flx-chat' ), $pay['url'] ) . "\n\n" . __( 'They are also below; press and hold each one to copy 👇', 'flx-chat' );
	} else {
		$link = $o ? flxc_donate_url( null, $o['option'], $o['qty'] ) : '';
		$head = __( 'You can pay by bank transfer.', 'flx-chat' );
		if ( '' !== $link ) {
			/* translators: %s: url */
			$head .= "\n\n" . sprintf( __( 'Our donation page: %s', 'flx-chat' ), $link );
		}
		$head .= "\n\n" . __( 'Bank details are below; long-press each one to copy 👇', 'flx-chat' );
	}
	$out[] = $head;
	$ref   = '';
	if ( $pay && '' !== (string) $pay['ref'] ) {
		// Siparişin kendi açıklama kodu: ödeme bu siparişe eşlensin.
		$ref = (string) $pay['ref'];
	} elseif ( $o ) {
		$tpl = trim( (string) flxc_setting( 'bank_desc' ) );
		$tpl = '' !== $tpl ? $tpl : '{type} {name}';
		$ref = trim( strtr( $tpl, array( '{type}' => $o['title'], '{name}' => $name, '{amount}' => flxc_money( $o['amount'], $o['currency'] ), '{quantity}' => (string) $o['qty'] ) ) );
	}
	$out = array_merge( $out, flxc_bot_bank_lines( $pay, $bank, $ref ) );
	if ( ! $relink ) {
		$out[] = $after;
	}
	return $out;
}

/**
 * Havale satırları, her biri ayrı mesaj (kolay kopyalansın): alıcı, IBAN (4'lü gruplu), açıklama.
 * Hesap sırası: $bank (personelin kendi hesabı) → siparişin havale bilgisi → kurum hesabı.
 *
 * @param array|null $pay  flxc_pay_link() sonucu.
 * @param array|null $bank holder, iban.
 * @return string[]
 */
function flxc_bot_bank_lines( $pay, $bank, $ref ) {
	$acc = flxc_bot_bank_account();
	if ( is_array( $bank ) && '' !== (string) ( $bank['iban'] ?? '' ) ) {
		$hold = (string) ( $bank['holder'] ?? '' );
		$iban = (string) $bank['iban'];
		if ( '' === trim( $hold ) ) { // 1.67.1: no holder on the staff account → the organization's (association's) name.
			$hold = $pay && '' !== (string) ( $pay['holder'] ?? '' ) ? $pay['holder'] : $acc['holder'];
		}
	} else {
		$hold = $pay && '' !== (string) ( $pay['holder'] ?? '' ) ? $pay['holder'] : $acc['holder'];
		$iban = $pay && '' !== (string) ( $pay['iban'] ?? '' ) ? $pay['iban'] : $acc['iban'];
	}
	$out = array();
	if ( '' !== $hold ) {
		$out[] = $hold;
	}
	if ( '' !== $iban ) {
		// 4'lü gruplu (TRxx xxxx …; Ahmet): okunur, banka uygulamaları boşlukları kendisi atar.
		$out[] = trim( chunk_split( strtoupper( preg_replace( '/\s+/', '', $iban ) ), 4, ' ' ) );
	}
	if ( '' !== (string) $ref ) {
		$out[] = (string) $ref;
	}
	return $out;
}

/**
 * Alıcı adı, IBAN, banka. Sıra (1.10.2, Ahmet): Çağrı Merkezi ayarı (yalnız bot için ezmek isteyene) →
 * WooCommerce › Ödemeler › Havale (Flux Donate flxb_havale; siparişlerdeki IBAN da bu) → WooCommerce BACS hesapları →
 * flxb_bank_accounts (tema banka hesabı).
 */
function flxc_bot_bank_account__lazy() {
	$holder = trim( (string) flxc_setting( 'bank_holder' ) );
	$iban   = trim( (string) flxc_setting( 'bank_iban' ) );
	$bank   = '';
	$use = function ( $h, $i, $b ) use ( &$holder, &$iban, &$bank ) {
		if ( '' === trim( (string) $i ) || ( '' !== $holder && '' !== $iban ) ) {
			return;
		}
		$holder = '' !== $holder ? $holder : trim( (string) $h );
		$iban   = '' !== $iban ? $iban : trim( (string) $i );
		$bank   = '' !== $bank ? $bank : trim( (string) $b );
	};
	// Flux Donate 2.2.2+: sitenin gösterdiği tek hesap (havale yöntemi → BACS → tema); site ile asistan aynı hesabı verir.
	if ( function_exists( 'flxb_bank_account' ) ) {
		$one = flxb_bank_account();
		if ( is_array( $one ) ) {
			$use( $one['holder'] ?? '', '' !== (string) ( $one['iban_display'] ?? '' ) ? $one['iban_display'] : ( $one['iban'] ?? '' ), $one['bank'] ?? '' );
		}
	}
	// Eski Flux Donate için yedek sıra. 1) Havale yönteminin kendi IBAN'ı (WooCommerce › Ödemeler › Havale / EFT).
	$flxb = get_option( 'woocommerce_flxb_havale_settings', array() );
	if ( is_array( $flxb ) && '' !== trim( (string) ( $flxb['iban'] ?? '' ) ) ) {
		$has = class_exists( 'FLXB_WC_Havale' );
		$use(
			$has ? FLXB_WC_Havale::option( 'holder' ) : ( $flxb['holder'] ?? '' ),
			trim( chunk_split( strtoupper( preg_replace( '/\s+/', '', (string) $flxb['iban'] ) ), 4, ' ' ) ),
			$has ? FLXB_WC_Havale::option( 'bank' ) : ( $flxb['bank'] ?? '' )
		);
	}
	// 2) WooCommerce'in kendi Banka havalesi (BACS) hesapları.
	foreach ( (array) get_option( 'woocommerce_bacs_accounts', array() ) as $a ) {
		if ( is_array( $a ) ) {
			$use( $a['account_name'] ?? '', $a['iban'] ?? '', $a['bank_name'] ?? '' );
		}
	}
	// 3) Flux Donate'ın yedek hesabı (tema banka hesabı vb., flxb_bank_accounts).
	if ( class_exists( 'FLXB_WC_Havale' ) && method_exists( 'FLXB_WC_Havale', 'option' ) ) {
		$use( FLXB_WC_Havale::option( 'holder' ), FLXB_WC_Havale::option( 'iban' ), FLXB_WC_Havale::option( 'bank' ) );
	}
	if ( ( '' === $holder || '' === $iban ) && function_exists( 'flxb_bank_accounts' ) ) {
		foreach ( flxb_bank_accounts() as $a ) {
			if ( is_array( $a ) ) {
				$holder = '' !== $holder ? $holder : (string) ( $a['name'] ?? ( $a['holder'] ?? '' ) );
				$iban   = '' !== $iban ? $iban : (string) ( $a['iban'] ?? '' );
				$bank   = '' !== $bank ? $bank : (string) ( $a['bank'] ?? '' );
				break;
			}
		}
	}
	return array( 'holder' => $holder, 'iban' => $iban, 'bank' => $bank );
}

/* ---------- Panel: sohbet başına aç/kapat ---------- */

add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'flx-chat/v1',
			'/chats/(?P<id>\d+)/bot',
			array(
				'methods'             => 'POST',
				'permission_callback' => 'flxc_can_use',
				'callback'            => static function ( WP_REST_Request $req ) {
					return FLXC_Desk_Service::bot( $req );
				},
			)
		);
	}
);

/* ---------- 1.58.0: kurban vekâleti sonradan ---------- */

/** Vekâletsiz açılan bağışı bu sohbetin bekleyenlerine ekler. */
function flxc_bot_proxy_wait__lazy( array &$state, $donation_id ) {
	$w   = array_map( 'intval', (array) ( $state['proxy_wait'] ?? array() ) );
	$w[] = (int) $donation_id;
	$state['proxy_wait'] = array_slice( array_values( array_unique( array_filter( $w ) ) ), -10 );
}

/** Bu sohbette vekâleti hâlâ eksik olan bağışlar (panelden ya da personelce eklenenler düşer). */
function flxc_bot_proxy_waiting( array $state ) {
	$out = array();
	foreach ( (array) ( $state['proxy_wait'] ?? array() ) as $id ) {
		$id = (int) $id;
		if ( $id > 0 && function_exists( 'flxb_proxy_missing' ) && flxb_proxy_missing( $id ) ) {
			$out[] = $id;
		}
	}
	foreach ( (array) ( $state['tdons'] ?? array() ) as $td ) {
		if ( ! empty( $td['proxy_missing'] ) ) {
			$out[] = (int) $td['id'];
		}
	}
	return array_values( array_unique( $out ) );
}

/**
 * give_proxy: vekâletsiz açılmış bağışa kişinin vekâleti. confirmed=false metni ve soruyu gönderir,
 * confirmed=true kaydeder (Flux Donate flxb_proxy_consent_add, kaynak flx-chat).
 */
function flxc_bot_give_proxy( $chat, array $a, array &$state, array &$ctx, $sandbox, $save ) {
	$want = (int) preg_replace( '/\D/', '', (string) ( $a['donation'] ?? '' ) );
	$wait = flxc_bot_proxy_waiting( $state );
	if ( ! $sandbox && flxc_flxb_on() && function_exists( 'flxb_proxy_missing' ) ) {
		$emails = function_exists( 'flxc_ev_emails' ) ? flxc_ev_emails( $state ) : array();
		$phones = function_exists( 'flxc_verify_phones' ) ? flxc_verify_phones( $state ) : array();
		foreach ( flxc_bot_own_records( $chat, $emails, $phones, $state )['donations'] as $d ) {
			if ( 'canceled' !== (string) ( $d['status'] ?? '' ) && flxb_proxy_missing( (int) $d['id'] ) ) {
				$wait[] = (int) $d['id'];
			}
		}
		$wait = array_values( array_unique( $wait ) );
	}
	if ( ! $wait ) {
		return array( 'ok' => false, 'error' => 'Bu kişinin vekâleti eksik bir bağışı yok; vekâlet zaten alınmış.' );
	}
	$pick = 0;
	if ( $want ) {
		foreach ( $wait as $id ) {
			$order = ! $sandbox && function_exists( 'flxc_pay_order' ) && $id > 0 ? flxc_pay_order( $id ) : null;
			if ( $want === $id || ( $order && (string) $want === (string) preg_replace( '/\D/', '', (string) $order->get_order_number() ) ) ) {
				$pick = $id;
			}
		}
		if ( ! $pick ) {
			return array( 'ok' => false, 'error' => 'Bu numarada vekâleti eksik bağış yok. Eksik olanlar: #' . implode( ', #', $wait ) );
		}
	} elseif ( 1 === count( $wait ) ) {
		$pick = $wait[0];
	} elseif ( in_array( (int) ( $state['donation'] ?? 0 ), $wait, true ) ) {
		$pick = (int) $state['donation'];
	} else {
		return array( 'ok' => false, 'error' => 'Vekâleti eksik birden fazla bağış var (#' . implode( ', #', $wait ) . '); kişiye hangisi olduğunu sor ya da her biri için ayrı çağır.' );
	}
	if ( empty( $a['confirmed'] ) ) {
		$pt   = function_exists( 'flxb_proxy_text' ) ? flxb_proxy_text( 0, flxc_bot_cur_lang() ) : null;
		$text = $pt ? trim( wp_strip_all_tags( (string) ( $pt['text'] ?? '' ) ) ) : '';
		if ( '' === $text ) {
			return array( 'ok' => false, 'error' => 'Sitede vekâlet metni yok; handoff çağır.' );
		}
		$state['proxy_asked'] = $pick;
		$save( $state );
		$ctx['after'][] = '*' . __( 'Proxy', 'flx-chat' ) . ':* ' . $text . "\n\n" . __( 'If everything looks right, you can give your proxy now. Simply reply "I give my proxy".', 'flx-chat' );
		return array( 'ok' => true, 'donation' => $pick, 'note' => 'Vekâlet metni ve soru senin mesajından sonra ayrı mesajla gidecek; metni sen yazma. Kişi açıkça kabul ederse give_proxy(confirmed=true).' );
	}
	if ( (int) ( $state['proxy_asked'] ?? 0 ) !== $pick ) {
		return array( 'ok' => false, 'error' => 'Önce give_proxy(confirmed=false) ile vekâlet metnini kişiye gönder, kabul ederse confirmed=true.' );
	}
	if ( $sandbox ) {
		foreach ( (array) ( $state['tdons'] ?? array() ) as $i => $td ) {
			if ( (int) $td['id'] === $pick ) {
				$state['tdons'][ $i ]['proxy_missing'] = false;
			}
		}
	} else {
		if ( ! function_exists( 'flxb_proxy_consent_add' ) ) {
			return array( 'ok' => false, 'error' => 'Bağış sistemi bu işlemi desteklemiyor; handoff çağır.' );
		}
		$r = flxb_proxy_consent_add( $pick, array( 'source' => 'flx-chat', 'how' => 'WhatsApp', 'lang' => flxc_bot_cur_lang() ) );
		if ( is_wp_error( $r ) ) {
			return array( 'ok' => false, 'error' => $r->get_error_message() . ' — handoff çağır.' );
		}
		if ( ! empty( $chat['id'] ) ) {
			/* translators: %d: donation id */
			flxc_system_message( $chat, sprintf( __( 'The donor gave the proxy for donation #%d in the chat.', 'flx-chat' ), $pick ) );
		}
	}
	$state['proxy_wait']  = array_values( array_diff( array_map( 'intval', (array) ( $state['proxy_wait'] ?? array() ) ), array( $pick ) ) );
	$state['proxy_asked'] = 0;
	$save( $state );
	return array( 'ok' => true, 'donation' => $pick, 'note' => 'Vekâlet kaydedildi. Kişiye kısaca teşekkür et; kurban vekâletle uygulama yerine gönderilecek.' );
}
