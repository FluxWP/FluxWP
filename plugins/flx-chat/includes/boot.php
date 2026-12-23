<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/ai.php ---------- */

add_action(
	'admin_init',
	function () {
		if ( ! flxc_ai_hub() || ! flxc_can_manage() ) {
			return;
		}
		$raw = get_option( 'flxc_settings', array() );
		if ( is_array( $raw ) && ( '' !== trim( (string) ( $raw['ai_key'] ?? '' ) ) || '' !== trim( (string) ( $raw['ai_key_claude'] ?? '' ) ) ) ) {
			$m = get_option( 'flxc_ai_migrated', array() );
			// Çakışma varsa her sayfada yeniden denemez; kullanıcı Flux AI'de düzeltince "Yeniden aktar" ile.
			if ( empty( $m['conflict'] ) ) {
				flxc_ai_migrate();
			}
		}
	}
);

/* ---------- includes/blocklist.php ---------- */

if ( ! function_exists( 'flx_contact_blocked' ) ) {
	/** Diğer FluxWP eklentileri için: bu kişiye ileti gönderilmemeli mi? */
	function flx_contact_blocked( $phone = '', $email = '', $channel = '' ) {
		return (bool) apply_filters( 'flx_contact_blocked', false, (string) $phone, (string) $email, (string) $channel );
	}
}

/* ---------- includes/bot-account.php ---------- */

add_filter(
	'user_has_cap',
	function ( $all, $caps, $args ) {
		if ( 'pay_for_order' !== ( $args[0] ?? '' ) || empty( $args[2] ) || ! function_exists( 'wc_get_order' ) || is_admin() ) {
			return $all;
		}
		$order = wc_get_order( (int) $args[2] );
		if ( $order && flxc_pay_key_ok( $order ) && $order->needs_payment() ) {
			$all['pay_for_order'] = true;
		}
		return $all;
	},
	20,
	3
);

/* ---------- includes/bot-lang.php ---------- */

foreach ( array( 'flxb_type_saved', 'update_option_flxc_settings', 'update_option_woocommerce_flxb_havale_settings', 'update_option_woocommerce_bacs_accounts', 'update_option_flxb_proxy_texts', 'save_post', 'deleted_post', 'flxl_settings_saved' ) as $flxc_hook ) {
	add_action(
		$flxc_hook,
		function ( $id = 0 ) {
			// Yazı kaydında yalnız herkese açık içerik (sipariş, revizyon, otomatik kayıt boşaltmaz).
			if ( in_array( current_action(), array( 'save_post', 'deleted_post' ), true ) ) {
				$pt = get_post_type( (int) $id );
				if ( ! $pt || wp_is_post_revision( (int) $id ) || wp_is_post_autosave( (int) $id ) || ! is_post_type_viewable( $pt ) ) {
					return;
				}
			}
			flxc_bot_tool_cache_bump();
		}
	);
}

unset( $flxc_hook );

/* ---------- includes/bot.php ---------- */

/* 1.5.0: asistan eski sohbetlerde de varsayılan açık; daha önce asistanın yazdığı sohbetler AI filtresine girer. */
add_action(
	'admin_init',
	function () {
		if ( get_option( 'flxc_mig_bot150' ) ) {
			return;
		}
		update_option( 'flxc_mig_bot150', 1, false );
		if ( 'unassigned' === flxc_setting( 'bot_scope' ) ) {
			flxc_update_settings( array( 'bot_scope' => 'all' ) );
		}
		global $wpdb;
		$ids = $wpdb->get_col( 'SELECT DISTINCT chat_id FROM ' . flxc_table( 'messages' ) . " WHERE source = 'bot'" ); // phpcs:ignore
		foreach ( $ids as $id ) {
			$chat = flxc_get_chat( (int) $id );
			if ( $chat ) {
				$st       = flxc_bot_state( $chat );
				$st['ai'] = 1;
				flxc_bot_save_state( (int) $id, $st );
			}
		}
	}
);

/* 1.40.0: sertifika/bağış bildirimi yüzünden susturulmuş sohbetlerde asistan yeniden açılır (temsilci yazmadıysa). */
add_action(
	'admin_init',
	function () {
		if ( get_option( 'flxc_mig_bot1400' ) ) {
			return;
		}
		update_option( 'flxc_mig_bot1400', 1, false );
		global $wpdb;
		$since = gmdate( 'Y-m-d H:i:s', time() - max( 1, (int) flxc_setting( 'bot_pause_hours' ) ) * HOUR_IN_SECONDS );
		$human = array_merge( (array) apply_filters( 'flxc_bot_pause_sources', array( 'agent', 'quick', 'ai', 'record' ) ), array( 'phone' ) );
		$ids   = $wpdb->get_col( "SELECT id FROM " . flxc_table( 'chats' ) . " WHERE meta LIKE '%\"until\"%'" ); // phpcs:ignore
		foreach ( $ids as $id ) {
			$chat = flxc_get_chat( (int) $id );
			if ( ! $chat ) {
				continue;
			}
			$st = flxc_bot_state( $chat );
			if ( (int) $st['until'] <= time() ) {
				continue;
			}
			$ph = implode( ',', array_fill( 0, count( $human ), '%s' ) );
			// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQLPlaceholders
			$n = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . flxc_table( 'messages' ) . " WHERE chat_id = %d AND direction = 'out' AND created_at >= %s AND source IN ($ph)", array_merge( array( (int) $id, $since ), $human ) ) );
			if ( ! $n ) {
				$st['until'] = 0;
				flxc_bot_save_state( (int) $id, $st );
			}
		}
	}
);

/* ---------- includes/conn-merge.php ---------- */

/** Runs the background merge in admin requests until no duplicates are left (once per setting change). */
const FLXC_UNIFY_REV = 1;
add_action(
	'admin_init',
	function () {
		if ( ! flxc_unify_on() || (int) get_option( 'flxc_unify_rev' ) >= FLXC_UNIFY_REV || get_transient( 'flxc_unify_lock' ) ) {
			return;
		}
		set_transient( 'flxc_unify_lock', 1, MINUTE_IN_SECONDS );
		$n = flxc_unify_batch( 100 );
		if ( $n < 100 ) {
			update_option( 'flxc_unify_rev', FLXC_UNIFY_REV, false );
		}
		if ( $n ) {
			FLXC_Chat_Service::changed();
			flxc_realtime_ping();
		}
		delete_transient( 'flxc_unify_lock' );
	}
);

/* ---------- includes/connections.php ---------- */

/**
 * Flux Mail kurulunca Flux Certificates'ya bağlı hatlar kendiliğinden taşınmış bağlantıya geçer
 * (eski sağlayıcı id'si geri dönüş için saklanır). Yönetim ekranında bir kez çalışır.
 */
add_action(
	'admin_init',
	function () {
		if ( ! flxc_flxi_on() ) {
			return;
		}
		$s       = flxc_settings();
		$changed = false;
		foreach ( (array) ( $s['connections'] ?? array() ) as $i => $c ) {
			if ( is_array( $c ) && 'flxs' === ( $c['source'] ?? '' ) ) {
				$new = flxc_flxi_id_for_flxs( (int) ( $c['provider_id'] ?? 0 ) );
				if ( $new ) {
					$s['connections'][ $i ]['flxs_id']      = (int) $c['provider_id'];
					$s['connections'][ $i ]['source']      = 'flxi';
					$s['connections'][ $i ]['provider_id'] = $new;
					$changed = true;
				}
			}
		}
		if ( $changed ) {
			update_option( 'flxc_settings', $s, false );
			flxc_settings( true );
		}
	}
);

/* ---------- includes/contact-log.php ---------- */

/**
 * 1.41.0 one-off backfill: chats that have no name but whose number is known from a donation, certificate
 * or CRM record get that name. Runs in small batches (Hostinger cuts PHP at ~60 s) until it is done.
 */
function flxc_clog_backfill_names() {
	if ( get_option( 'flxc_mig_names1410' ) ) {
		return;
	}
	$lock = 'flxc_mig_names_lock';
	if ( get_transient( $lock ) ) {
		return;
	}
	set_transient( $lock, 1, 60 );
	global $wpdb;
	$after = (int) get_option( 'flxc_mig_names_after', 0 );
	$rows  = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . flxc_table( 'chats' ) . " WHERE id > %d AND name = '' AND phone <> '' ORDER BY id ASC LIMIT 200", $after ), ARRAY_A ); // phpcs:ignore
	foreach ( (array) $rows as $r ) {
		$after = (int) $r['id'];
		if ( flxc_is_group_jid( (string) $r['jid'] ) ) {
			continue;
		}
		$name = flxc_lookup_contact_name( $r['phone'] );
		if ( '' !== $name ) {
			flxc_fill_chat_name( $r, $name, array( 'source' => 'system', 'user_id' => 0, 'note' => __( 'Filled from donation and certificate records (one-off update)', 'flx-chat' ) ) );
		}
	}
	if ( count( (array) $rows ) < 200 ) {
		update_option( 'flxc_mig_names1410', 1, false );
		delete_option( 'flxc_mig_names_after' );
	} else {
		update_option( 'flxc_mig_names_after', $after, false );
	}
	delete_transient( $lock );
}

add_action( 'admin_init', 'flxc_clog_backfill_names' );

/* ---------- includes/jobs.php ---------- */

/** Arka plan işleri açık mı (özet ya da hatırlatıcı). */
function flxc_jobs_on() {
	return flxc_mem_on() || ( function_exists( 'flxc_rem_on' ) && flxc_rem_on() ) || ( function_exists( 'flxc_bot_enabled' ) && flxc_bot_enabled() );
}

/* 1.8.1: işçi sınırı 10'a çıktı. 1.20.0: 15-20 eş zamanlı sohbet için varsayılan 20; eski varsayılan (≤10) bir kez 20 yapılır. */
add_action(
	'admin_init',
	function () {
		if ( get_option( 'flxc_mig_workers1200' ) ) {
			return;
		}
		update_option( 'flxc_mig_workers181', 1, false );
		update_option( 'flxc_mig_workers1200', 1, false );
		if ( (int) flxc_setting( 'workers_max' ) <= 10 ) {
			flxc_update_settings( array( 'workers_max' => 20 ) );
		}
	}
);

// Hostinger cron çalışmasa da WP-Cron ziyaretle tetiklenir; panel ve webhook istekleri de dürtür.
add_action(
	'init',
	function () {
		if ( flxc_jobs_on() && ! wp_next_scheduled( 'flxc_jobs_tick' ) ) {
			wp_schedule_event( time() + 300, 'hourly', 'flxc_jobs_tick' );
		}
	}
);

/* ---------- includes/line-health.php ---------- */

/** Webhook olay listesi sürümü: değişince kayıtlı webhook'lar bir kez yeniden kurulur. */
const FLXC_WEBHOOK_EVENTS_REV = 2;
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

/* ---------- includes/media-dedupe.php ---------- */

/** Yönetici sayfalarında arka planda, en sık 30 sn'de bir, tek seferde tek parça. */
add_action(
	'admin_init',
	function () {
		if ( wp_doing_ajax() || ! flxc_can_use() ) {
			return;
		}
		$st = flxc_media_dedupe_state();
		if ( $st['done'] || get_transient( 'flxc_media_dedupe_lock' ) ) {
			return;
		}
		set_transient( 'flxc_media_dedupe_lock', 1, 30 );
		add_action(
			'shutdown',
			function () {
				// Sayfa önce kullanıcıya gitsin, iş arkasından çalışsın.
				if ( function_exists( 'litespeed_finish_request' ) ) {
					litespeed_finish_request();
				} elseif ( function_exists( 'fastcgi_finish_request' ) ) {
					fastcgi_finish_request();
				}
				flxc_media_dedupe_run();
			}
		);
	}
);
