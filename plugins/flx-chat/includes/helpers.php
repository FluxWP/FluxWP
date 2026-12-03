<?php
defined( 'ABSPATH' ) || exit;

function flxc_table( $name ) {
	global $wpdb;
	return $wpdb->prefix . 'flxc_' . $name;
}

function flxc_default_settings() {
	return array(
		'connections'      => array(),
		'accent'           => '#00a884',
		'brand_name'       => '',
		'poll_interval'    => 10,
		'send_read'        => 1,
		'delete_everyone_hours' => 60, // 1.38.0: WhatsApp "herkesten sil" sınırı ~2 gün 12 saat
		'show_groups'      => 0,
		'unify_phone'      => 1, // 1.88.0: same number on several accounts = one chat
		'agent_signature'  => 0,
		'restrict_agents'  => 0,
		'labels'           => array(),
		'welcome_enabled'  => 0,
		'welcome_text'     => '',
		'away_enabled'     => 0,
		'away_text'        => '',
		'away_days'        => array( 1, 2, 3, 4, 5 ),
		'away_start'       => '09:00',
		'away_end'         => '18:00',
		'away_throttle'    => 6,
		'ai_provider'      => '',
		'ai_model'         => '',
		'ai_model_bot'     => '',
		'ai_model_vision'  => '',
		'bot_receipt_ai'   => 1,
		'ai_temperature'   => 0.4,
		'ai_auto_suggest'  => 1,
		'ai_instructions'  => '',
		'bot_enabled'      => 0,
		'bot_scope'        => 'all',
		'bot_test_only'    => 0,
		'bot_test_numbers' => '',
		'bot_handoff_words' => '',
		'bot_context_hours' => 24,
		'bot_pause_hours'  => 12,     // devirden (handoff / limit) sonra susma (saat)
		'bot_pause_minutes' => 30,    // 1.81.0: temsilci yazınca susma (dk); süre dolunca asistan yeniden yazar
		'bot_daily_limit'  => 40,
		'bot_staff_daily_limit' => 150, // 1.81.0: personel sohbetinde günlük cevap sınırı
		'staff_disappearing' => 86400, // 1.86.0: personel birebir sohbetlerinde WhatsApp kaybolan mesaj süresi (0 kapalı)
		'staff_new_numbers' => 50,    // 1.84.0: personel başına günlük yeni numaraya mesaj sınırı (0 = sınırsız)
		'sync_gap_on'      => 1,       // 1.84.0: kaçan webhook'ların mesajlarını kısa eşitlemeyle geri al
		'staff_cash_trust' => 1,      // 1.81.0: personelin "nakit aldım" bildirimi hemen ödendi sayılır
		'staff_inst_remind' => 1,     // 1.81.0: her sabah personele taksiti gelen kayıtlar
		'staff_inst_time'  => '09:00',
		'bot_types'        => array(),
		'bot_presets'      => '1, 3, 5, 10',
		'bot_price_footer' => '',
		'bot_after_payment' => '',
		'bot_handoff_text' => '',
		'bot_notify_numbers' => '',
		'bot_optout_text'  => '',
		'bot_site_search'  => 1,
		'bot_site_types'   => array(),
		'bot_site_exclude' => '',
		'mem_enabled'      => 1,
		'mem_after_hours'  => 24,
		'presence_on'      => 1,       // 1.81.0: panelde "yazıyor…" (Evolution PRESENCE_UPDATE webhook'u)
		'bot_groups'       => array(), // 1.81.0: asistanın cevap verdiği gruplar: jid => { level read|full, trigger mention|all }
		'workers_max'      => 20,      // 1.20.0: 15-20 eş zamanlı sohbet (Hostinger: 60 PHP işçisi, 4 site ortak)
		'workers_reserved' => 5,       // 1.8.1: yalnız cevaplara ayrılan işçi (özet/hatırlatıcı almaz)
		'mem_window_from'  => '03:00', // özetler yalnız bu saatler arasında
		'mem_window_to'    => '05:00',
		'mirror_enabled'   => 0,
		'mirror_group'     => '',
		'notify_to_group'  => 1,
		'bot_time_budget'  => 50,     // 1.8.0: bir cevabın en uzun süresi (sn); aşılırsa yedek mesaj
		'bot_max_steps'    => 40,     // 1.56.0: bir turdaki en çok model isteği (emniyet tavanı; asıl sınır süre)
		'bot_think'        => array( 'donor' => 'low', 'staff' => 'low' ), // 1.56.0: rol başına düşünme seviyesi
		'bot_person_rules' => array(), // 1.56.0: numara başına düşünme seviyesi ve iz mesajı
		'bot_reaction_confirm' => 1,  // 1.56.0: onay bekleyen mesaja 👍 / 👎 tepkisi cevap sayılır
		'bot_fallback_text' => '',
		'rem_enabled'      => 1,      // 1.8.0: kişinin istediği hatırlatıcılar
		'rem_time'         => '09:00', // saat söylenmezse
		'rem_max'          => 10,     // kişi başına en fazla etkin hatırlatıcı
		'email_verify'     => 1,      // kayıt sorgusunda kod doğrulama (telefon + e-posta)
		'verify_ttl'       => 5,      // 1.9.0: kod geçerliliği (dk)
		'verify_phone_channel' => 'auto', // auto (WhatsApp, olmazsa SMS) | whatsapp | sms
		'verify_msg'       => '',
		'verify_max_fails' => 3,      // 1.9.2: bu kadar başarısız denemeden sonra doğrulama 24 sa kapanır, ekibe haber gider
		'verify_fail_text' => '',
		'bot_cancel_text'  => '',
		'bot_limit_text'   => '',
		'staff_on'         => 1,
		'donor_msgs_to'    => 'staff', // 1.66.0: bağışçıya gidecek otomatik mesajlar (ödeme, bildirim, video) staff = personele | donor = bağışçıya
		'donor_msgs_phone' => '',      // personeli olmayan kayıtta bu mesajların gideceği numara (boş: gönderilmez)
		'ref_notify'       => 1,
		'benef_cert_notify' => 1,
		'ref_cert_notify'  => 1,      // 1.29.0: sertifika referans personele de gider
		'ref_msgs'         => 0,      // 1.74.0: bağışçıya giden mesajların (ödeme, bildirim, video) kopyası kayıttaki referans kişilere de (vars. kapalı)
		'ref_cert_text'    => '',
		'staff_query_on'   => 1,      // 1.71.0: personel sorgu + rapor şablonu araçları (satırlar modele gitmez)
		'staff_query_preview' => 5,   // modelin gördüğü önizleme satırı
		'staff_query_max'  => 5000,   // bir sorgunun okuduğu en çok satır
		'staff_cert_max'   => 3,      // personelin bir bağışın sertifikasını yeniden gönderme sınırı
		'bot_reactions'    => 1,      // 1.42.0: asistan kapanış / teşekkür / dua mesajlarına emoji tepkisi bırakır
		'bot_voice'        => 1,      // 1.26.0: sesli mesaj metne çevrilip cevaplanır
		'bot_voice_max'    => 60,     // bundan uzun ses dinlenmez (sn)
		'ai_model_audio'   => '',     // boşsa ses okuyan ucuz OpenRouter modeli
		'bot_widgets'      => 1,      // 1.24.0: Flux AI 0.2.0+ ve çevirici varsa asistan görsel (SVG → PNG) gönderebilir     // 1.23.0: başkası adına bağışta sertifika kişi kartındaki / verilen numaraya da gider
		'benef_cert_text'  => '',
		'staff_donor_text' => '',
		'bot_fallback_wait' => 30,    // 1.9.0: kişinin mesajından bu kadar sn geçmeden bekleme mesajı gitmez
		'bot_instructions' => '',
		'bot_lang_currency' => '', // 1.89.0: dile göre varsayılan para birimi (tr=TRY, en=USD, *=USD); boşsa kendiliğinden
		'bank_holder'      => '',
		'bank_iban'        => '',
		'bank_desc'        => '',
		'pay_bank_with_card' => 1,    // 1.67.0: kart linkinin altında da havale bilgileri (alıcı, IBAN, açıklama) gider
		'staff_own_iban'   => 1,      // 1.67.0: personelin açtığı bağışta personele kendi IBAN'ı (Flux Roles) gider
		'staff_iban_donor' => 0,      // 1.67.0: bağışçıya doğrudan gidince de personelin IBAN'ı (kapalı: kurum IBAN'ı)
		'donate_url'       => '',
		'chips_bar'        => 1,
		'agents_donations' => 1,
		'agents_certificates' => 1,
		'bank_text'        => '',
		'msg_donation_pending' => '',
		'msg_donation_done'    => '',
		'msg_receipt'          => '',
		'delete_data'      => 0,
	);
}

function flxc_settings( $reset = false ) {
	static $cache = null;
	if ( null === $cache || $reset ) {
		$saved = get_option( 'flxc_settings', array() );
		$cache = wp_parse_args( is_array( $saved ) ? $saved : array(), flxc_default_settings() );
	}
	return $cache;
}

function flxc_setting( $key ) {
	$s = flxc_settings();
	return $s[ $key ] ?? null;
}

function flxc_update_settings( array $values ) {
	$s = array_merge( flxc_settings(), $values );
	if ( isset( $s['connections'] ) && is_array( $s['connections'] ) ) {
		foreach ( $s['connections'] as $i => $c ) {
			if ( ! is_array( $c ) ) {
				continue;
			}
			foreach ( array( 'api_key', 'secret' ) as $k ) {
				$v = (string) ( $c[ $k ] ?? '' );
				if ( '' === $v || 0 === strpos( $v, 'flx1:' ) || ! function_exists( 'flx_secret_seal' ) ) {
					continue;
				}
				$sealed = flx_secret_seal( $v, 'flx-chat' );
				if ( '' !== $sealed ) {
					$s['connections'][ $i ][ $k ] = $sealed;
				}
			}
		}
	}
	update_option( 'flxc_settings', $s, false );
	return flxc_settings( true );
}

/** Open a stored connection secret. A value from before sealing is returned unchanged. */
function flxc_open_secret( $value ) {
	$value = (string) $value;
	if ( '' === $value || 0 !== strpos( $value, 'flx1:' ) ) {
		return $value;
	}
	if ( ! function_exists( 'flx_secret_open' ) && function_exists( 'flx_brand_boot' ) ) {
		flx_brand_boot(); // Read before after_setup_theme (e.g. mail sent while plugins load): load the shared core now.
	}
	if ( ! function_exists( 'flx_secret_open' ) ) {
		return '';
	}
	return flx_secret_open( $value, 'flx-chat' );
}

/** Varsayılan etiketler: ilk kurulumda site dilinde yazılır, sonra panelden değiştirilir. */
function flxc_default_labels() {
	return array(
		array( 'id' => 'yeni', 'name' => __( 'New', 'flx-chat' ), 'color' => '#25d366' ),
		array( 'id' => 'bagis', 'name' => __( 'Donation', 'flx-chat' ), 'color' => '#53bdeb' ),
		array( 'id' => 'oneli', 'name' => __( 'Important', 'flx-chat' ), 'color' => '#ff6b6b' ),
		array( 'id' => 'takip', 'name' => __( 'Follow-up', 'flx-chat' ), 'color' => '#ffb347' ),
	);
}

function flxc_now() {
	return current_time( 'mysql', true );
}

/** Milisaniye sırası: istemci "bundan sonra değişenleri" bu değerle sorar. Aynı istek içinde tekrar etmez. */
function flxc_rev() {
	static $last = 0;
	$r = (int) floor( microtime( true ) * 1000 );
	if ( $r <= $last ) {
		$r = $last + 1;
	}
	$last = $r;
	return $r;
}

/**
 * Flux Realtime (Docker sites with Redis): a chat, message or status changed. Open panels sync at once instead of
 * waiting for their next poll. The signal carries nothing (no chat id, name or text); clients read through GraphQL,
 * which applies each agent's chat visibility. Without Flux Realtime this does nothing and clients poll as before.
 */
function flxc_realtime_ping() {
	flxc_pulse_bump();
	if ( function_exists( 'flx_realtime_publish' ) ) {
		flx_realtime_publish( 'chat.inbox', array(), array( 'inv' => array() ) );
	}
}

/**
 * 1.75.1: "pulse" file. Sites without Flux Realtime (Hostinger, no Redis) learned about a new message only on the
 * next GraphQL poll (10 s, slower after an error). Every change now writes the current revision into a small static
 * file under uploads; open screens read it every few seconds (web server only, no PHP, no WordPress) and run the
 * real GraphQL sync only when it changed. The file holds a number and nothing else; its name is a site secret.
 *
 * @return array{path:string,url:string}|null
 */
function flxc_pulse_target() {
	static $t = false;
	if ( false !== $t ) {
		return $t;
	}
	$t = null;
	if ( ! (bool) apply_filters( 'flxc_pulse_enabled', true ) ) {
		return $t;
	}
	$up = wp_upload_dir( null, false );
	if ( ! empty( $up['error'] ) || empty( $up['basedir'] ) || empty( $up['baseurl'] ) ) {
		return $t;
	}
	$name = 'p-' . substr( hash_hmac( 'sha256', 'flxc-pulse', wp_salt( 'auth' ) ), 0, 24 ) . '.txt';
	$t    = array(
		'path' => trailingslashit( $up['basedir'] ) . 'flx-chat-pulse/' . $name,
		'url'  => trailingslashit( $up['baseurl'] ) . 'flx-chat-pulse/' . $name,
	);
	return $t;
}

/** Writes the current revision into the pulse file (creates the folder on first use). */
function flxc_pulse_bump(): void {
	$t = flxc_pulse_target();
	if ( ! $t ) {
		return;
	}
	$dir = dirname( $t['path'] );
	if ( ! is_dir( $dir ) ) {
		if ( ! wp_mkdir_p( $dir ) ) {
			return;
		}
		@file_put_contents( $dir . '/index.php', "<?php\n// Silence is golden.\n" ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
	}
	@file_put_contents( $t['path'], (string) flxc_rev(), LOCK_EX ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
}

/** Public URL of the pulse file for open screens; empty when it cannot be written (the screen then only polls). */
function flxc_pulse_url(): string {
	$t = flxc_pulse_target();
	if ( ! $t ) {
		return '';
	}
	if ( ! is_file( $t['path'] ) ) {
		flxc_pulse_bump();
	}
	return is_file( $t['path'] ) ? set_url_scheme( $t['url'] ) : '';
}
add_filter(
	'flx_realtime_topics',
	static function ( $topics ) {
		$topics['chat.'] = 'flxc_use';
		return $topics;
	}
);

function flxc_json( $data ) {
	return wp_json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
}

function flxc_decode( $json, $default = array() ) {
	if ( is_array( $json ) ) {
		return $json;
	}
	$v = json_decode( (string) $json, true );
	return is_array( $v ) ? $v : $default;
}

/**
 * Telefonu uluslararası rakamlara çevirir (905321234567). Flux Certificates yüklüyse onun kuralı kullanılır
 * ki iki eklenti aynı kişiyi aynı numarayla eşleştirsin.
 */
function flxc_normalize_phone( $raw ) {
	if ( function_exists( 'flxs_normalize_phone' ) ) {
		return flxs_normalize_phone( $raw );
	}
	return flx_phone_digits( $raw, 'tr' );
}

/** 905321234567 => +90 532 123 45 67 */
function flxc_format_phone( $phone ) {
	$phone = preg_replace( '/\D+/', '', (string) $phone );
	if ( '' === $phone ) {
		return '';
	}
	if ( 0 === strpos( $phone, '90' ) && 12 === strlen( $phone ) ) {
		return '+90 ' . substr( $phone, 2, 3 ) . ' ' . substr( $phone, 5, 3 ) . ' ' . substr( $phone, 8, 2 ) . ' ' . substr( $phone, 10, 2 );
	}
	return '+' . $phone;
}

/** "905321234567@s.whatsapp.net" => "905321234567" */
function flxc_jid_phone( $jid ) {
	$jid = (string) $jid;
	// @lid gizli kimliktir, telefon numarası değildir; @web (site sohbeti, 1.37.0) de numara taşımaz.
	if ( '@lid' === substr( $jid, -4 ) || '@web' === substr( $jid, -4 ) ) {
		return '';
	}
	$at  = strpos( $jid, '@' );
	$num = false === $at ? $jid : substr( $jid, 0, $at );
	$num = preg_replace( '/:\d+$/', '', $num );
	return preg_replace( '/\D+/', '', $num );
}

/** "1592...@lid" => "1592..." (gizli kimliğin rakamları; telefon değildir). */
function flxc_lid_digits( $jid ) {
	$jid = (string) $jid;
	return '@lid' === substr( $jid, -4 ) ? preg_replace( '/\D+/', '', substr( $jid, 0, -4 ) ) : '';
}

function flxc_is_group_jid( $jid ) {
	return '@g.us' === substr( (string) $jid, -5 );
}

function flxc_can_use() {
	return current_user_can( 'flxc_use' ) || current_user_can( 'manage_options' );
}

function flxc_can_manage() {
	return current_user_can( 'flxc_manage' ) || current_user_can( 'manage_options' );
}

/** Temsilci listesi (atama menüsü için). */
function flxc_agents() {
	static $list = null;
	if ( null !== $list ) {
		return $list;
	}
	$users = get_users(
		array(
			'capability__in' => array( 'flxc_use', 'flxc_manage' ),
			'fields'         => array( 'ID', 'display_name' ),
			'orderby'        => 'display_name',
		)
	);
	$list = array();
	foreach ( $users as $u ) {
		$list[] = array( 'id' => (int) $u->ID, 'name' => $u->display_name );
	}
	return $list;
}

function flxc_user_name( $user_id ) {
	static $cache = array();
	$user_id = (int) $user_id;
	if ( ! $user_id ) {
		return '';
	}
	if ( ! isset( $cache[ $user_id ] ) ) {
		$u                  = get_userdata( $user_id );
		$cache[ $user_id ] = $u ? $u->display_name : '';
	}
	return $cache[ $user_id ];
}

function flxc_brand_name() {
	$n = trim( (string) flxc_setting( 'brand_name' ) );
	return '' !== $n ? $n : get_bloginfo( 'name' );
}

/** Medya klasörü: uploads/flx-chat. Dışarıdan erişim kapalı; dosyalar yetkili REST ucu üzerinden verilir. */
function flxc_media_dir() {
	$up  = wp_upload_dir( null, false );
	$dir = trailingslashit( $up['basedir'] ) . 'flx-chat';
	if ( ! is_dir( $dir ) ) {
		wp_mkdir_p( $dir );
	}
	if ( ! file_exists( $dir . '/.htaccess' ) ) {
		// phpcs:ignore WordPress.WP.AlternativeFunctions
		@file_put_contents( $dir . '/.htaccess', "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n" );
		@file_put_contents( $dir . '/index.php', "<?php // Silence is golden.\n" );
	}
	return $dir;
}

function flxc_log_error( $msg, $context = array() ) {
	if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
		// phpcs:ignore WordPress.PHP.DevelopmentFunctions
		error_log( '[flx-chat] ' . $msg . ( $context ? ' ' . flxc_json( $context ) : '' ) );
	}
}

/**
 * 1.20.0: sitenin kendine attığı arka plan isteği (benchmark adımı, sıradaki cevap). Eskiden 0,01 sn'lik
 * engellemeyen istekti; HTTPS el sıkışması o sürede bitmeyince istek hiç ulaşmıyor, iş takılı kalıyordu.
 * Şimdi kısa süre beklenir: karşı taraf flxc_detach_response() ile hemen 202 döner, işi arkada sürdürür.
 * Ulaşamazsa (bağlantı hatası, 4xx/5xx) false döner ve son hata kaydedilir (Sistem kontrolü gösterir).
 */
function flxc_loopback( $route, array $body = array() ) {
	$r = wp_remote_post(
		rest_url( $route ),
		array(
			'timeout'   => 3,
			'blocking'  => true,
			'sslverify' => apply_filters( 'https_local_ssl_verify', false ),
			'body'      => $body + array( 'key' => flxc_bench_key() ),
		)
	);
	if ( is_wp_error( $r ) ) {
		// Zaman aşımı: istek ulaştı, sunucu cevabı erken kesemiyor (iş yine sürer). Bağlantı kurulamadıysa hata.
		$ok = false !== stripos( $r->get_error_message(), 'timed out' ) && false === stripos( $r->get_error_message(), 'connect' );
		$err = $r->get_error_message();
	} else {
		$code = (int) wp_remote_retrieve_response_code( $r );
		$ok   = $code >= 200 && $code < 300;
		$err  = 'HTTP ' . $code;
	}
	if ( ! $ok ) {
		update_option( 'flxc_loopback_err', array( 'at' => time(), 'msg' => mb_substr( $err, 0, 200 ) ), false );
	} elseif ( get_option( 'flxc_loopback_err' ) ) {
		update_option( 'flxc_loopback_ok', time(), false );
	}
	return $ok;
}

/**
 * Arka plan isteğine hemen "kabul edildi" cevabı verir, bağlantıyı kapatır; PHP işi sürdürür.
 * Sunucu desteklemiyorsa (cevap erken gönderilemiyorsa) false; iş yine çalışır.
 */
function flxc_detach_response() {
	ignore_user_abort( true );
	if ( headers_sent() || ( ! function_exists( 'fastcgi_finish_request' ) && ! function_exists( 'litespeed_finish_request' ) ) ) {
		return false;
	}
	$body = '{"ok":true,"detached":true}';
	while ( ob_get_level() > 0 ) {
		ob_end_clean();
	}
	status_header( 202 );
	header( 'Content-Type: application/json; charset=utf-8' );
	header( 'Content-Length: ' . strlen( $body ) );
	header( 'Connection: close' );
	echo $body; // phpcs:ignore WordPress.Security.EscapeOutput
	flush();
	if ( function_exists( 'fastcgi_finish_request' ) ) {
		fastcgi_finish_request();
	} else {
		litespeed_finish_request();
	}
	return true;
}

/**
 * 1.81.0: atomik kilit. Seçenekler tablosuna doğrudan INSERT IGNORE (add_option ON DUPLICATE KEY UPDATE yaptığı için
 * aynı anda iki süreç ikisi de "aldım" sanabiliyordu; transient get+set de atomik değil). Değer = bitiş zamanı;
 * süresi geçen kilit silinip yeniden alınabilir (süreç öldüyse takılı kalmaz). Nesne önbelleğine hiç dokunulmaz.
 *
 * @param string $name Kilit adı (kısa, benzersiz).
 * @param int    $ttl  Saniye.
 * @return bool alındı mı
 */
function flxc_lock_acquire( $name, $ttl ) {
	global $wpdb;
	$key = 'flxc_lk_' . $name;
	$now = time();
	// phpcs:disable WordPress.DB.DirectDatabaseQuery
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name = %s AND option_value < %d", $key, $now ) );
	$ok = $wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, %s, 'no')", $key, (string) ( $now + max( 1, (int) $ttl ) ) ) );
	// phpcs:enable
	return 1 === (int) $ok;
}

/** Tutulan kilidin süresini uzatır (uzun süren tur). */
function flxc_lock_refresh( $name, $ttl ) {
	global $wpdb;
	$wpdb->update( $wpdb->options, array( 'option_value' => (string) ( time() + max( 1, (int) $ttl ) ) ), array( 'option_name' => 'flxc_lk_' . $name ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
}

function flxc_lock_release( $name ) {
	global $wpdb;
	$wpdb->delete( $wpdb->options, array( 'option_name' => 'flxc_lk_' . $name ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
}

/** Kilit şu an tutuluyor mu (süresi geçmemiş). */
function flxc_lock_held( $name ) {
	global $wpdb;
	return (int) $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", 'flxc_lk_' . $name ) ) >= time(); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
}
