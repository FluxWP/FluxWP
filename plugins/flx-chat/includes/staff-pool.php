<?php
/**
 * 1.75.0 (Ahmet): personelin kişi havuzu. Ödeyecek kişi (cari) ve referans kişiler AYNI kişi tablosundadır (ortak
 * Flux kişi tablosu, flx_people); kişinin bir kurbanda cari mi referans mı olduğu kayda göre belli olur, sonraki
 * kayıtta roller değişebilir. Her personelin havuzu kişi bağlantısıyla tutulur (`flxc_pool` / "personel:numara"),
 * bir numarada tek kişi vardır. Kayıtlı numara yeni bir adla gelirse havuzdaki ad kullanılır; personel isterse adı
 * söyleyerek günceller (`staff_person` rename). Havuza ekleme ve ad değişikliği kişinin Flux CRM zaman tüneline yazılır.
 *
 * @flx-lazy
 * @package flx-chat
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/rest.php';
require_once __DIR__ . '/staff-query.php';
require_once __DIR__ . '/staff.php';

function flxc_pool_on__lazy() {
	return function_exists( 'flx_person_ensure' ) && function_exists( 'flx_person_link' ) && function_exists( 'flx_people_ready' ) && flx_people_ready();
}

function flxc_pool_key( $uid, $phone ) {
	return (int) $uid . ':' . flxc_normalize_phone( (string) $phone );
}

/** Numaradaki kişi (tek kişi), yoksa null. */
function flxc_pool_person( $phone ) {
	$p = flxc_normalize_phone( (string) $phone );
	if ( strlen( $p ) < 10 || ! flxc_pool_on() ) {
		return null;
	}
	$pid = flx_person_find( array( 'phone' => '+' . ltrim( $p, '+' ) ) );
	return $pid ? flx_person_get( $pid ) : null;
}

/**
 * 1.85.0 (Ahmet: "başkasının cari bilgisini görmesin, modelden bağımsız"): numaradaki kayıtlı kişi bu personele
 * gösterilebilir mi. Yalnız kendi havuzundaki kişi (yönetici hepsini görür); başkasının kişisinin adı modele gitmez.
 */
function flxc_pool_visible( array $id, $phone ) {
	return flxc_staff_can( $id, 'flx_reports_view' ) || flxc_pool_has( (int) ( $id['user_id'] ?? 0 ), $phone );
}

/** Kişi bu personelin havuzunda mı. */
function flxc_pool_has( $uid, $phone ) {
	return flxc_pool_on() && (int) flx_person_by_link( 'flxc_pool', flxc_pool_key( $uid, $phone ) ) > 0;
}

/** Kişi zaman tüneline (Flux CRM) not; CRM yoksa yalnız eylem. */
function flxc_pool_log( $pid, $title, array $id, array $data = array() ) {
	if ( class_exists( 'FLXCRM_Events' ) ) {
		FLXCRM_Events::add(
			(int) $pid,
			'note',
			array(
				'source'  => 'flx-chat',
				'title'   => $title,
				'user_id' => (int) ( $id['user_id'] ?? 0 ),
				'data'    => $data,
			)
		);
	}
	do_action( 'flxc_pool_log', (int) $pid, $title, $id, $data );
}

/**
 * Kişiyi personelin havuzuna ekler (yoksa kişi oluşturulur; var olan kişinin adı DEĞİŞMEZ).
 *
 * @param string $role donor | reference.
 * @return int Kişi no; 0 = eklenemedi.
 */
function flxc_pool_add( array $id, $name, $phone, $role, $did = 0 ) {
	$p = flxc_normalize_phone( (string) $phone );
	if ( strlen( $p ) < 10 || ! flxc_pool_on() || empty( $id['user_id'] ) ) {
		return 0;
	}
	$pid = flx_person_ensure(
		array(
			'name'   => (string) $name,
			'phone'  => '+' . ltrim( $p, '+' ),
			'roles'  => array( 'donor' === $role ? 'donor' : 'reference' ),
			'source' => 'flx-chat',
		)
	);
	if ( ! $pid ) {
		return 0;
	}
	$new = ! flxc_pool_has( $id['user_id'], $p );
	flx_person_link( $pid, 'flxc_pool', flxc_pool_key( $id['user_id'], $p ) );
	if ( $new ) {
		$title = 'donor' === $role
			/* translators: %s: staff member */
			? sprintf( __( 'Added to the contacts of staff member %s as payer', 'flx-chat' ), (string) ( $id['name'] ?? '' ) )
			/* translators: %s: staff member */
			: sprintf( __( 'Added to the contacts of staff member %s as reference', 'flx-chat' ), (string) ( $id['name'] ?? '' ) );
		flxc_pool_log( $pid, $title, $id, array_filter( array( 'donation' => (int) $did, 'role' => $role ) ) );
	}
	return (int) $pid;
}

/**
 * Personelin havuzunda ad ya da numara ile arama.
 *
 * @return list<array{id:int,name:string,phone:string}>
 */
function flxc_pool_search( array $id, $q, $limit = 8 ) {
	global $wpdb;
	if ( ! flxc_pool_on() || empty( $id['user_id'] ) ) {
		return array();
	}
	$q    = trim( (string) $q );
	$t    = flx_people_table();
	$l    = flx_people_table( 'links' );
	$like = $wpdb->esc_like( (int) $id['user_id'] . ':' ) . '%';
	$w    = '';
	$args = array( $like );
	if ( '' !== $q ) {
		$dg = preg_replace( '/\D+/', '', $q );
		if ( strlen( $dg ) >= 7 ) {
			$w      = ' AND p.phone LIKE %s';
			$args[] = '%' . $wpdb->esc_like( substr( $dg, -10 ) );
		} else {
			$w      = ' AND p.name LIKE %s';
			$args[] = '%' . $wpdb->esc_like( $q ) . '%';
		}
	}
	$args[] = max( 1, min( 20, (int) $limit ) );
	$rows   = (array) $wpdb->get_results( $wpdb->prepare( "SELECT p.id, p.name, p.phone FROM $l k JOIN $t p ON p.id = k.contact_id WHERE k.source = 'flxc_pool' AND k.source_id LIKE %s$w ORDER BY p.name LIMIT %d", $args ), ARRAY_A ); // phpcs:ignore WordPress.DB
	return array_map(
		static function ( $r ) {
			return array( 'id' => (int) $r['id'], 'name' => (string) $r['name'], 'phone' => '+' . ltrim( (string) $r['phone'], '+' ) );
		},
		$rows
	);
}

function flxc_pool_same_name( $a, $b ) {
	$k = static function ( $s ) {
		return function_exists( 'flxc_sq_name_key' ) ? flxc_sq_name_key( $s ) : mb_strtolower( trim( (string) $s ) );
	};
	return $k( $a ) === $k( $b );
}

/**
 * staff_create_donation girdisini havuza göre düzeltir: kayıtlı numarada havuzdaki ad kullanılır, numarasız referans
 * havuzda tek kişiyle eşleşirse numarası eklenir, cari aynı zamanda referans olamaz. Model için notlar döner.
 *
 * @return array{0: array, 1: string[]}
 */
function flxc_pool_resolve__lazy( array $a, array $id ) {
	$notes = array();
	if ( ! flxc_pool_on() ) {
		return array( $a, $notes );
	}
	$dp = ! empty( $a['donor_phone'] ) ? flxc_normalize_phone( (string) $a['donor_phone'] ) : '';
	if ( '' !== $dp ) {
		$p = flxc_pool_visible( $id, $dp ) ? flxc_pool_person( $dp ) : null;
		if ( $p && '' !== trim( (string) $p['name'] ) ) {
			$given = trim( (string) ( $a['donor_name'] ?? '' ) );
			if ( '' !== $given && ! flxc_pool_same_name( $given, $p['name'] ) ) {
				$notes[] = sprintf( '+%1$s kayıtlı kişi: "%2$s" (yazılan "%3$s" değil). Özette kayıtlı ad kullanıldı; personel adı değiştirmek isterse staff_person(action=rename).', ltrim( $dp, '+' ), $p['name'], $given );
			}
			$a['donor_name'] = (string) $p['name'];
		}
	}
	$refs = array();
	foreach ( (array) ( $a['refs'] ?? array() ) as $r ) {
		if ( ! is_array( $r ) ) {
			continue;
		}
		$rp = ! empty( $r['phone'] ) ? flxc_normalize_phone( (string) $r['phone'] ) : '';
		$rn = trim( (string) ( $r['name'] ?? '' ) );
		if ( '' === $rp && '' !== $rn ) {
			$hit = flxc_pool_search( $id, $rn, 3 );
			if ( 1 === count( $hit ) ) {
				$rp = flxc_normalize_phone( $hit[0]['phone'] );
				$rn = $hit[0]['name'];
			} elseif ( count( $hit ) > 1 ) {
				$notes[] = sprintf( '"%1$s" havuzda birden çok kişi: %2$s. Hangisi olduğunu personele sor.', $rn, implode( ', ', array_map( static function ( $h ) { return $h['name'] . ' ' . $h['phone']; }, $hit ) ) );
			}
		}
		if ( '' !== $rp && '' !== $dp && substr( $rp, -10 ) === substr( $dp, -10 ) ) {
			$notes[] = sprintf( '+%s ödeyecek kişi (cari); aynı kayıtta referans olamaz, referanslardan çıkarıldı.', ltrim( $rp, '+' ) );
			continue;
		}
		if ( '' !== $rp ) {
			$p = flxc_pool_visible( $id, $rp ) ? flxc_pool_person( $rp ) : null;
			if ( $p && '' !== trim( (string) $p['name'] ) ) {
				if ( '' !== $rn && ! flxc_pool_same_name( $rn, $p['name'] ) ) {
					$notes[] = sprintf( '+%1$s kayıtlı kişi: "%2$s" (yazılan "%3$s" değil). Kayıtlı ad kullanıldı; değiştirmek için staff_person(action=rename).', ltrim( $rp, '+' ), $p['name'], $rn );
				}
				$rn = (string) $p['name'];
			}
		}
		$refs[] = array_filter(
			array( 'name' => $rn, 'phone' => $rp ),
			static function ( $v ) {
				return '' !== $v;
			}
		);
	}
	if ( isset( $a['refs'] ) ) {
		$a['refs'] = $refs;
	}
	return array( $a, $notes );
}

/** Kayıt açılınca cari ve referanslar personelin havuzuna. */
function flxc_pool_after_create__lazy( array $id, array $a, $did ) {
	if ( ! flxc_pool_on() ) {
		return;
	}
	if ( ! empty( $a['donor_phone'] ) ) {
		flxc_pool_add( $id, (string) ( $a['donor_name'] ?? '' ), (string) $a['donor_phone'], 'donor', $did );
	}
	foreach ( (array) ( $a['refs'] ?? array() ) as $r ) {
		if ( is_array( $r ) && ! empty( $r['phone'] ) ) {
			flxc_pool_add( $id, (string) ( $r['name'] ?? '' ), (string) $r['phone'], 'reference', $did );
		}
	}
}

/** staff_person aracı: havuzda ara, adı güncelle. */
function flxc_pool_tool__lazy( array $id, array $a, $chat, array &$state, array &$ctx, $sandbox, $save ) {
	if ( ! flxc_pool_on() ) {
		return array( 'ok' => false, 'error' => 'Kişi tablosu yok.' );
	}
	$action = (string) ( $a['action'] ?? 'find' );
	if ( 'find' === $action ) {
		$hit = flxc_pool_search( $id, (string) ( $a['query'] ?? '' ), 8 );
		return array(
			'ok'     => true,
			'people' => $hit,
			'note'   => $hit ? 'Personelin kendi kişileri (cari ya da referans olabilir).' : 'Havuzda eşleşen kişi yok; personelden numara iste.',
		);
	}
	if ( 'rename' !== $action ) {
		return array( 'ok' => false, 'error' => 'Bilinmeyen işlem.' );
	}
	$phone = flxc_normalize_phone( (string) ( $a['phone'] ?? '' ) );
	$name  = trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( (string) ( $a['name'] ?? '' ) ) ) );
	if ( strlen( $phone ) < 10 || mb_strlen( $name ) < 3 ) {
		return array( 'ok' => false, 'error' => 'Numara ve yeni ad soyad gerekli.' );
	}
	// 1.85.0: başkasının kişisi (kayıtlı adı) değiştirilmez ve görünmez; yalnız açık özetteki ad güncellenir.
	$p    = flxc_pool_visible( $id, $phone ) ? flxc_pool_person( $phone ) : null;
	$in_p = flxc_staff_preview_has( $state, $phone );
	if ( ! $in_p && ( ! $p || ! flxc_pool_has( $id['user_id'], $phone ) ) ) {
		return array( 'ok' => false, 'error' => 'Bu numara personelin kişileri arasında yok; önce bir kayıtta cari ya da referans olarak kullanılmalı.' );
	}
	$old = $p ? (string) $p['name'] : '';
	if ( $p && $old === $name ) {
		return array( 'ok' => true, 'note' => 'Ad zaten böyle.' );
	}
	if ( $p && ! $sandbox ) {
		$r = flx_person_update( (int) $p['id'], array( 'name' => $name ) );
		if ( is_wp_error( $r ) ) {
			return array( 'ok' => false, 'error' => $r->get_error_message() );
		}
		/* translators: 1: old name, 2: new name, 3: staff member */
		flxc_pool_log( (int) $p['id'], sprintf( __( 'Name changed: %1$s → %2$s (staff member %3$s, WhatsApp)', 'flx-chat' ), '' !== $old ? $old : '-', $name, (string) ( $id['name'] ?? '' ) ), $id, array( 'old' => $old, 'new' => $name ) );
	}
	if ( ! empty( $chat['id'] ) ) {
		/* translators: 1: phone, 2: old name, 3: new name */
		flxc_system_message( $chat, sprintf( __( 'Contact %1$s renamed: %2$s → %3$s', 'flx-chat' ), '+' . ltrim( $phone, '+' ), '' !== $old ? $old : '-', $name ) );
	}
	// Açık önizlemede bu kişi varsa özet yeni adla yeniden hazırlanır.
	if ( flxc_staff_preview_has( $state, $phone ) ) {
		$args = array_diff_key( (array) $state['staff_preview'], array_flip( array( 'at', 'dua_out', 'dua_custom_text' ) ) );
		if ( ! empty( $args['donor_phone'] ) && substr( flxc_normalize_phone( (string) $args['donor_phone'] ), -10 ) === substr( $phone, -10 ) ) {
			$args['donor_name'] = $name;
		}
		foreach ( (array) ( $args['refs'] ?? array() ) as $i => $r ) {
			if ( ! empty( $r['phone'] ) && substr( flxc_normalize_phone( (string) $r['phone'] ), -10 ) === substr( $phone, -10 ) ) {
				$args['refs'][ $i ]['name'] = $name;
			}
		}
		$args['confirmed'] = false;
		$res = flxc_staff_create_donation( $id, $args, $chat, $state, $ctx, $sandbox, $save );
		if ( ! empty( $res['sent'] ) ) {
			return array( 'ok' => true, 'sent' => 'summary_after', 'note' => 'Ad güncellendi, kayda geçti; yeni özet sistemden gidiyor. Tek kısa cümle yaz.' );
		}
	}
	return array( 'ok' => true, 'note' => sprintf( 'Ad güncellendi: %1$s → %2$s (kayda geçti). Kısa onay yaz.', '' !== $old ? $old : '-', $name ) );
}

/** Açık personel önizlemesinde bu numara (cari ya da referans) var mı. */
function flxc_staff_preview_has( array $state, $phone ) {
	$sp   = (array) ( $state['staff_preview'] ?? array() );
	$tail = substr( flxc_normalize_phone( (string) $phone ), -10 );
	if ( '' === $tail || ! $sp ) {
		return false;
	}
	if ( ! empty( $sp['donor_phone'] ) && substr( flxc_normalize_phone( (string) $sp['donor_phone'] ), -10 ) === $tail ) {
		return true;
	}
	foreach ( (array) ( $sp['refs'] ?? array() ) as $r ) {
		if ( is_array( $r ) && ! empty( $r['phone'] ) && substr( flxc_normalize_phone( (string) $r['phone'] ), -10 ) === $tail ) {
			return true;
		}
	}
	return false;
}
