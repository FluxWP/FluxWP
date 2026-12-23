<?php
/**
 * Zamanlanmış WhatsApp raporları (1.14.0, Ahmet; Flux Roles 1.1.0 yetkileri):
 * - flx_reports_manage: Çağrı Merkezi › Raporlar sayfasında zamanlamaları ve motivasyon metinlerini ayarlar.
 * - flx_reports_receive: kendisine (kendi referans bağışlarından) rapor gönderilebilir.
 * - flx_reports_view: genel rapor (toplamlar, personel bazında) alabilir.
 * Kurallar option flxc_reports'ta; numara Flux Roles'dan (Profil › WhatsApp numarası). Gönderim saatlik
 * tetik, panel/webhook dürtmesi ve kuralın saatine kurulan tek seferlik tetikle; her çalışmada en fazla
 * 25 kişi (Hostinger süre sınırı), kalanlar sonraki çalışmada.
 *
 * @flx-lazy flx_role_caps_supported, flxc_reports_tick, flxc_jobs_tick, flxc_jobs_poked, admin_menu
 * @flx-lazy-order 59
 * @package FLX_Cagri_Merkezi
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'flx_role_caps_supported',
	function ( $caps ) {
		return array_merge( (array) $caps, array( 'flx_reports_receive', 'flx_reports_view', 'flx_reports_manage' ) );
	}
);

function flxc_reports_can_manage() {
	return current_user_can( 'flx_reports_manage' ) || flxc_can_manage();
}

function flxc_reports_on() {
	return function_exists( 'flxr_user_phone' ) && function_exists( 'flxb_table' );
}

/** Kural varsayılanları. */
function flxc_report_defaults() {
	return array(
		'id'         => '',
		'title'      => '',
		'active'     => 1,
		'audience'   => 'receive', // receive | view | users
		'users'      => array(),
		'content'    => 'own',     // own | general
		'period'     => 'today',   // today | yesterday | week | month
		'freq'       => 'daily',   // daily | weekly | monthly
		'weekday'    => 1,
		'monthday'   => 1,
		'time'       => '18:00',
		'motivation' => '',
		'slot'       => '',        // son tamamlanan gönderim günü
		'sent'       => array(),   // bu gündeki gönderilenler (kullanıcı id)
	);
}

function flxc_reports() {
	$all = get_option( 'flxc_reports', null );
	if ( null === $all ) {
		// İlk kurulum: personele günlük kendi raporu (kapalı), idarecilere haftalık genel rapor (kapalı).
		$all = array(
			array(
				'id'         => 'r' . wp_generate_password( 6, false, false ),
				'title'      => __( 'Staff daily report', 'flx-chat' ),
				'active'     => 0,
				'motivation' => implode( "\n", array( __( 'Thanks for your work today, every sapling is a hope 🌱', 'flx-chat' ), __( 'Let\'s plant even more saplings together tomorrow 💪', 'flx-chat' ), __( 'Small steps grow great forests 🌳', 'flx-chat' ) ) ),
			),
			array(
				'id'       => 'r' . wp_generate_password( 6, false, false ),
				'title'    => __( 'Manager weekly overall report', 'flx-chat' ),
				'active'   => 0,
				'audience' => 'view',
				'content'  => 'general',
				'period'   => 'week',
				'freq'     => 'weekly',
				'weekday'  => 1,
				'time'     => '09:00',
			),
		);
	}
	$out = array();
	foreach ( (array) $all as $r ) {
		if ( is_array( $r ) && ! empty( $r['id'] ) ) {
			$out[] = wp_parse_args( $r, flxc_report_defaults() );
		}
	}
	return $out;
}

function flxc_reports_save( array $list ) {
	update_option( 'flxc_reports', array_values( $list ), false );
	flxc_reports_schedule();
}

/** Kuralın bugünkü gönderim zamanı (yoksa 0): bugün gönderim günü değilse 0. */
function flxc_report_slot_time( array $r, $now = null ) {
	$now = $now ?? time();
	$tz  = wp_timezone();
	$d   = new DateTime( '@' . $now );
	$d->setTimezone( $tz );
	if ( 'weekly' === $r['freq'] && (int) $d->format( 'N' ) !== (int) $r['weekday'] ) {
		return 0;
	}
	if ( 'monthly' === $r['freq'] && (int) $d->format( 'j' ) !== min( (int) $r['monthday'], (int) $d->format( 't' ) ) ) {
		return 0;
	}
	list( $hh, $mm ) = array_map( 'intval', explode( ':', preg_match( '/^\d{1,2}:\d{2}$/', $r['time'] ) ? $r['time'] : '18:00' ) );
	$d->setTime( $hh, $mm );
	return $d->getTimestamp();
}

/** Alıcılar: numarası kayıtlı ve yetkili kullanıcılar. */
function flxc_report_recipients( array $r ) {
	if ( ! flxc_reports_on() ) {
		return array();
	}
	$cap  = 'view' === $r['audience'] ? 'flx_reports_view' : 'flx_reports_receive';
	$args = array( 'number' => 300, 'orderby' => 'ID' );
	if ( 'users' === $r['audience'] ) {
		$args['include'] = array_map( 'intval', (array) $r['users'] ) ?: array( 0 );
	} else {
		$args['capability__in'] = array( $cap );
	}
	$users = get_users( $args );
	if ( 'view' === $r['audience'] ) {
		// Site yöneticisi (administrator) genel raporu görür; rolünde yetki yazmasa da listeye girer.
		$users = array_merge( $users, get_users( array( 'role__in' => array( 'administrator' ), 'number' => 50 ) ) );
	}
	$out  = array();
	$seen = array();
	foreach ( $users as $u ) {
		if ( isset( $seen[ $u->ID ] ) ) {
			continue;
		}
		$seen[ $u->ID ] = 1;
		// Genel rapor yalnız flx_reports_view olana; kişisel rapor alanın flx_reports_receive yetkisi olmalı.
		$need = 'general' === $r['content'] ? 'flx_reports_view' : 'flx_reports_receive';
		if ( ! user_can( $u, $need ) && ! user_can( $u, 'manage_options' ) ) {
			continue;
		}
		$phone = (string) flxr_user_phone( $u->ID );
		if ( '' !== $phone ) {
			$out[] = array( 'id' => (int) $u->ID, 'name' => $u->display_name, 'phone' => $phone );
		}
	}
	return $out;
}

function flxc_report_period_label( $p ) {
	$l = array(
		'today'     => __( 'Today', 'flx-chat' ),
		'yesterday' => __( 'Yesterday', 'flx-chat' ),
		'week'      => __( 'Last 7 days', 'flx-chat' ),
		'month'     => __( 'This month', 'flx-chat' ),
	);
	return $l[ $p ] ?? $p;
}

/** Mesaj metni (kullanıcı için). */
function flxc_report_text( array $r, $user_id ) {
	$u = get_userdata( $user_id );
	if ( ! $u || ! function_exists( 'flxc_staff_report_data' ) ) {
		return '';
	}
	list( $from, $to ) = flxc_staff_period( $r['period'] );
	$cur  = function_exists( 'flxb_default_currency' ) ? flxb_default_currency() : 'TRY';
	$m    = function ( $v ) use ( $cur ) {
		return flxc_money( (float) $v, $cur );
	};
	$head = '📊 *' . ( '' !== $r['title'] ? $r['title'] : __( 'Donation report', 'flx-chat' ) ) . '* · ' . flxc_report_period_label( $r['period'] ) . ( $from === $to ? ' (' . flx_date( strtotime( $from . ' 12:00' ), 'j F' ) . ')' : '' );
	$first = trim( strtok( (string) $u->display_name, ' ' ) );
	/* translators: %s: first name */
	$lines = array( $head, '', sprintf( __( 'Hello %s,', 'flx-chat' ), '' !== $first ? $first : $u->display_name ) );
	if ( 'general' === $r['content'] ) {
		$d = flxc_staff_report_data( $from, $to );
		$t = $d['total'];
		/* translators: 1: count, 2: amount, 3: units */
		$lines[] = sprintf( __( '✅ Paid: %1$d donations · %2$s (%3$d units)', 'flx-chat' ), $t['paid_n'], $m( $t['paid'] ), $t['paid_q'] );
		/* translators: 1: count, 2: amount */
		$lines[] = sprintf( __( '⏳ Awaiting payment: %1$d · %2$s', 'flx-chat' ), $t['pending_n'], $m( $t['pending'] ) );
		/* translators: %d: count */
		$lines[] = sprintf( __( '❌ Cancelled: %d', 'flx-chat' ), $t['canceled_n'] );
		$top = array();
		foreach ( $d['by'] as $uid => $x ) {
			if ( ! $uid || ( ! $x['paid_n'] && ! $x['pending_n'] ) ) {
				continue;
			}
			$su    = get_userdata( $uid );
			/* translators: 1: name, 2: paid count, 3: amount, 4: pending */
			$top[] = sprintf( __( '• %1$s: %2$d paid (%3$s), %4$d pending', 'flx-chat' ), $su ? $su->display_name : '#' . $uid, $x['paid_n'], $m( $x['paid'] ), $x['pending_n'] );
			if ( count( $top ) >= 10 ) {
				break;
			}
		}
		if ( $top ) {
			$lines[] = '';
			$lines[] = '*' . __( 'Staff', 'flx-chat' ) . '*';
			$lines   = array_merge( $lines, $top );
		}
	} else {
		$d = flxc_staff_report_data( $from, $to, $user_id );
		$t = $d['total'];
		if ( ! $t['paid_n'] && ! $t['pending_n'] && ! $t['canceled_n'] ) {
			$lines[] = __( 'No donations linked to you in this period.', 'flx-chat' );
		} else {
			/* translators: 1: count, 2: amount, 3: units */
			$lines[] = sprintf( __( '✅ Paid: %1$d donations · %2$s (%3$d units)', 'flx-chat' ), $t['paid_n'], $m( $t['paid'] ), $t['paid_q'] );
			/* translators: 1: count, 2: amount */
			$lines[] = sprintf( __( '⏳ Awaiting payment: %1$d · %2$s', 'flx-chat' ), $t['pending_n'], $m( $t['pending'] ) );
			if ( $t['canceled_n'] ) {
				/* translators: %d: count */
				$lines[] = sprintf( __( '❌ Cancelled: %d', 'flx-chat' ), $t['canceled_n'] );
			}
		}
		if ( 'month' !== $r['period'] ) {
			$mo = flxc_staff_report_data( wp_date( 'Y-m-01' ), wp_date( 'Y-m-d' ), $user_id )['total'];
			/* translators: 1: count, 2: amount */
			$lines[] = sprintf( __( '📅 This month: %1$d donations · %2$s', 'flx-chat' ), $mo['paid_n'], $m( $mo['paid'] ) );
		}
	}
	$mot = array_values( array_filter( array_map( 'trim', preg_split( '/\R/u', (string) $r['motivation'] ) ) ) );
	if ( $mot ) {
		$lines[] = '';
		$lines[] = $mot[ wp_rand( 0, count( $mot ) - 1 ) ];
	}
	return (string) apply_filters( 'flxc_report_text', implode( "\n", $lines ), $r, $user_id );
}

/** Numaraya WhatsApp mesajı (sohbet yoksa açılır; kara listedeyse gitmez). */
function flxc_report_send( $phone, $name, $text ) {
	$c    = flxc_default_connection();
	$chat = $c ? flxc_ensure_chat( (string) $c['id'], $phone . '@s.whatsapp.net', array( 'name' => $name ) ) : null;
	if ( ! $chat || flxc_chat_blocked( $chat ) ) {
		return false;
	}
	$r = flxc_send( $chat, array( 'type' => 'text', 'body' => $text, 'source' => 'bot', 'user_id' => 0, 'preview' => false ) );
	return ! is_wp_error( $r );
}

/** Zamanı gelen raporları gönderir (kilitli; adım başına en fazla 25 kişi / ~40 sn). */
function flxc_reports_run_due() {
	if ( ! flxc_reports_on() || get_transient( 'flxc_reports_lock' ) ) {
		return 0;
	}
	set_transient( 'flxc_reports_lock', 1, 90 );
	$start = time();
	$sent  = 0;
	$list  = flxc_reports();
	$today = wp_date( 'Y-m-d' );
	foreach ( $list as $i => $r ) {
		$at = $r['active'] ? flxc_report_slot_time( $r ) : 0;
		// Yalnız bugünün gönderimi; saatinden 6 saat sonra hâlâ gönderilmediyse atlanır (gece yarısı rapor gitmesin).
		if ( ! $at || time() < $at || time() > $at + 6 * HOUR_IN_SECONDS || $r['slot'] === $today ) {
			continue;
		}
		$done = array_map( 'intval', (array) $r['sent'] );
		$left = false;
		foreach ( flxc_report_recipients( $r ) as $p ) {
			if ( in_array( $p['id'], $done, true ) ) {
				continue;
			}
			if ( $sent >= 25 || time() - $start > 40 ) {
				$left = true;
				break;
			}
			$text = flxc_report_text( $r, $p['id'] );
			if ( '' !== $text ) {
				flxc_report_send( $p['phone'], $p['name'], $text );
				$sent++;
			}
			$done[] = $p['id'];
			$list[ $i ]['sent'] = $done;
			update_option( 'flxc_reports', $list, false ); // yarıda kesilirse aynı kişiye iki kez gitmesin
		}
		if ( ! $left ) {
			$list[ $i ]['slot'] = $today;
			$list[ $i ]['sent'] = array();
		}
	}
	update_option( 'flxc_reports', $list, false );
	delete_transient( 'flxc_reports_lock' );
	if ( $sent ) {
		flxc_bot_stat_add( array( 'reports' => $sent ) );
	}
	flxc_reports_schedule();
	return $sent;
}

/** En yakın rapor saatine tek seferlik tetik (saatlik tetiği beklemesin). */
function flxc_reports_schedule() {
	$next = 0;
	foreach ( flxc_reports() as $r ) {
		if ( ! $r['active'] ) {
			continue;
		}
		for ( $day = 0; $day < 32; $day++ ) {
			$at = flxc_report_slot_time( $r, time() + $day * DAY_IN_SECONDS );
			if ( $at && $at > time() && ( 0 !== $day || $r['slot'] !== wp_date( 'Y-m-d' ) ) ) {
				$next = $next ? min( $next, $at ) : $at;
				break;
			}
		}
	}
	$cur = wp_next_scheduled( 'flxc_reports_tick' );
	if ( $cur && ( ! $next || $cur > $next + 5 ) ) {
		wp_unschedule_event( $cur, 'flxc_reports_tick' );
		$cur = 0;
	}
	if ( $next && ! $cur ) {
		wp_schedule_single_event( $next + 5, 'flxc_reports_tick' );
	}
}

add_action( 'flxc_reports_tick', 'flxc_reports_run_due' );
add_action( 'flxc_jobs_tick', 'flxc_reports_run_due', 20 );
// Panel ve webhook istekleri de dürter (WP-Cron çalışmayan sunucuda): en çok 5 dk'da bir bakılır;
// gönderim bu istekte değil, arka planda (wp-cron.php) yapılır, webhook cevabı gecikmesin.
add_action(
	'flxc_jobs_poked',
	function () {
		if ( get_transient( 'flxc_reports_poked' ) ) {
			return;
		}
		set_transient( 'flxc_reports_poked', 1, 5 * MINUTE_IN_SECONDS );
		if ( flxc_reports_has_due() ) {
			wp_schedule_single_event( time() - 1, 'flxc_reports_tick' );
			spawn_cron();
		}
	}
);

/** Şu an gönderilmesi gereken bir rapor var mı? */
function flxc_reports_has_due() {
	if ( ! flxc_reports_on() ) {
		return false;
	}
	$today = wp_date( 'Y-m-d' );
	foreach ( flxc_reports() as $r ) {
		$at = $r['active'] ? flxc_report_slot_time( $r ) : 0;
		if ( $at && time() >= $at && time() <= $at + 6 * HOUR_IN_SECONDS && $r['slot'] !== $today ) {
			return true;
		}
	}
	return false;
}

/* ---------- Panel: Çağrı Merkezi › Raporlar ---------- */

add_action(
	'admin_menu',
	function () {
		$cap = current_user_can( 'flx_reports_manage' ) ? 'flx_reports_manage' : 'flxc_manage';
		add_submenu_page( 'flx-chat', __( 'WhatsApp reports', 'flx-chat' ), __( 'Reports', 'flx-chat' ), $cap, 'flx-chat-raporlar', 'flxc_render_app' );
	},
	20
);
