<?php
/**
 * Eşleştirme: gelen bir ödemeyi (hareket) açıktaki, henüz ödenmemiş bir kayıtla (bekleyen sipariş / bağış ya da
 * başka bir paketin borcu) eşleştirir. Sistem kendisi birleştirmez; öneriyi TASLAK olarak yazar, muhasebe
 * Ödemeler › Eşleştirme'de görür ve "Birleştir" der. Gerekirse personele sorulur ("bu ödemeyi şununla
 * birleştiriyorum, uygun mu?").
 *
 * Adaylar: `flxpay_match_candidates` filtresi. Payment bekleyen WooCommerce siparişlerini (Flux Donate bağışları
 * dahil) kendisi verir; diğer paketler kendi açık kayıtlarını ekler:
 *
 *   add_filter( 'flxpay_match_candidates', function ( $list, $move, $ctx ) {
 *       $list[] = array( 'type' => 'qurban', 'id' => 12, 'label' => 'Kurban #12', 'amount' => 9000, 'currency' => 'TRY',
 *                        'party' => 'Ali Veli', 'date' => '2026-12-01', 'refs' => array( 'Q-12' ), 'staff' => 5, 'url' => '' );
 *       return $list;
 *   }, 10, 3 );
 *
 * Birleştirilince `flxpay_match_accepted` ( $match, $move ) çalışır; aday türünün sahibi kendi kaydını ödendi yapar
 * (siparişleri Payment kendisi ödendi yapar).
 *
 * Puan (0–100), kurallar: tutar aynı, isim aynı / benzer, sipariş no açıklamada, tarih yakın; parayı gönderen IBAN
 * bir personelin hesabıysa o personelin kayıtları en öne çıkar. Kurallar emin olamazsa (Flux AI açıksa) yapay zekâ
 * adaylar arasından seçer; onun önerisi de taslaktır.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Match {

	const STATUSES = array( 'draft', 'asked', 'accepted', 'rejected' );
	const MIN      = 40;
	const SURE     = 75;

	public static function init() {
		add_action( 'flxpay_move_saved', array( __CLASS__, 'on_move' ), 20, 3 );
		add_action( 'flxpay_match_run', array( __CLASS__, 'run_later' ) );
		add_filter( 'flxpay_match_candidates', array( __CLASS__, 'order_candidates' ), 5, 3 );
		add_action( 'flxpay_match_accepted', array( __CLASS__, 'accept_order' ), 5, 2 );
	}

	public static function table() {
		return $GLOBALS['wpdb']->prefix . 'flx_matches';
	}

	/** dbDelta şeması. */
	public static function schema( $charset ) {
		return 'CREATE TABLE ' . self::table() . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  move_id bigint(20) unsigned NOT NULL DEFAULT 0,
  target_type varchar(32) NOT NULL DEFAULT '',
  target_id bigint(20) unsigned NOT NULL DEFAULT 0,
  target_label varchar(191) NOT NULL DEFAULT '',
  target_url varchar(255) NOT NULL DEFAULT '',
  amount decimal(18,4) NOT NULL DEFAULT 0,
  currency varchar(8) NOT NULL DEFAULT '',
  party varchar(191) NOT NULL DEFAULT '',
  staff_id bigint(20) unsigned NOT NULL DEFAULT 0,
  score smallint(5) unsigned NOT NULL DEFAULT 0,
  reasons text NULL,
  source varchar(8) NOT NULL DEFAULT 'rule',
  status varchar(12) NOT NULL DEFAULT 'draft',
  asked_user bigint(20) unsigned NOT NULL DEFAULT 0,
  decided_by bigint(20) unsigned NOT NULL DEFAULT 0,
  created_at datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  updated_at datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  PRIMARY KEY  (id),
  UNIQUE KEY pair (move_id,target_type,target_id),
  KEY status (status),
  KEY asked_user (asked_user),
  KEY target (target_type,target_id)
) {$charset};";
	}

	public static function ready() {
		global $wpdb;
		static $ok = null;
		if ( null === $ok ) {
			$ok = (bool) $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', self::table() ) ); // phpcs:ignore WordPress.DB
		}
		return $ok;
	}

	/** @return array<string,string> */
	public static function status_labels() {
		return array(
			'draft'    => __( 'Taslak', 'flx-payment' ),
			'asked'    => __( 'Personele soruldu', 'flx-payment' ),
			'accepted' => __( 'Birleştirildi', 'flx-payment' ),
			'rejected' => __( 'Reddedildi', 'flx-payment' ),
		);
	}

	/** @return array<string,string> */
	public static function type_labels() {
		return (array) apply_filters(
			'flxpay_match_type_labels',
			array(
				'wc_order' => __( 'Sipariş', 'flx-payment' ),
				'donation' => __( 'Bağış', 'flx-payment' ),
			)
		);
	}

	private static function now() {
		return current_time( 'mysql', true );
	}

	public static function get( $id ) {
		global $wpdb;
		if ( ! (int) $id || ! self::ready() ) {
			return null;
		}
		$t = self::table();
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE id = %d", (int) $id ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	/** Eşleşmeye açık hareket: iptal değil, gelir, bağlantısız. */
	public static function open_move( $m ) {
		return is_array( $m ) && 'in' === $m['kind'] && 'void' !== $m['status'] && '' === (string) $m['link_type'];
	}

	/** Yeni / değişen gelir hareketi: eşleştirme arka planda çalışır. */
	public static function on_move( $id, $row, $old ) {
		unset( $row, $old );
		if ( ! self::ready() || ! (bool) apply_filters( 'flxpay_match_auto', true ) ) {
			return;
		}
		$m = FLXPAY_Moves::get( (int) $id );
		if ( ! self::open_move( $m ) ) {
			return;
		}
		if ( ! wp_next_scheduled( 'flxpay_match_run', array( (int) $id ) ) ) {
			wp_schedule_single_event( time() + 30, 'flxpay_match_run', array( (int) $id ) );
		}
	}

	/** Arka plan işi (cron). */
	public static function run_later( $move_id ): void {
		self::run( (int) $move_id );
	}

	/** Parayı gönderen IBAN bir personelin hesabıysa o personel. */
	public static function staff_of( array $move ) {
		$all = self::staffs_of( $move );
		return $all ? (int) $all[0] : 0;
	}

	/**
	 * Every staff member who owns the sender IBAN (a shared account has more than one).
	 *
	 * @return int[]
	 */
	public static function staffs_of( array $move ) {
		$iban = (string) ( $move['party_iban'] ?? '' );
		if ( '' === $iban ) {
			return array();
		}
		$a = FLXPAY_Accounts::by_iban( $iban );
		return $a ? FLXPAY_Accounts::user_owners( $a ) : array();
	}

	/**
	 * Hareketin adayları (filtre) ve puanları; en iyi önce.
	 *
	 * @return array<int,array<string,mixed>>
	 */
	public static function candidates( array $move ) {
		$staffs = self::staffs_of( $move );
		$ctx    = array(
			'staff'  => $staffs ? (int) $staffs[0] : 0,
			'staffs' => $staffs,
		);
		$list  = (array) apply_filters( 'flxpay_match_candidates', array(), $move, $ctx );
		$out   = array();
		$taken = self::taken();
		foreach ( $list as $c ) {
			if ( ! is_array( $c ) || empty( $c['type'] ) || empty( $c['id'] ) ) {
				continue;
			}
			$c = array_merge(
				array(
					'label'    => '',
					'amount'   => 0,
					'currency' => '',
					'party'    => '',
					'date'     => '',
					'refs'     => array(),
					'staff'    => 0,
					'url'      => '',
				),
				$c
			);
			if ( isset( $taken[ $c['type'] . ':' . $c['id'] ] ) ) {
				continue;
			}
			if ( '' !== (string) $c['currency'] && strtoupper( (string) $c['currency'] ) !== strtoupper( (string) $move['currency'] ) ) {
				continue;
			}
			list( $score, $why ) = self::score( $move, $c, $ctx );
			$c['score']   = $score;
			$c['reasons'] = $why;
			$out[]        = $c;
		}
		usort(
			$out,
			static function ( $a, $b ) {
				return $b['score'] <=> $a['score'];
			}
		);
		return $out;
	}

	/** Başka bir hareketle birleştirilmiş kayıtlar (yeniden önerilmez). @return array<string,bool> */
	private static function taken() {
		global $wpdb;
		$t    = self::table();
		$rows = (array) $wpdb->get_results( "SELECT target_type, target_id FROM {$t} WHERE status = 'accepted'", ARRAY_A ); // phpcs:ignore WordPress.DB
		$out  = array();
		foreach ( $rows as $r ) {
			$out[ $r['target_type'] . ':' . $r['target_id'] ] = true;
		}
		return $out;
	}

	/**
	 * Kural puanı.
	 *
	 * @return array{0:int,1:string[]}
	 */
	public static function score( array $move, array $c, array $ctx ) {
		$s   = 0;
		$why = array();
		$amt = (float) $move['amount'];
		$ca  = (float) $c['amount'];
		if ( $ca > 0 && abs( $ca - $amt ) < 0.01 ) {
			$s    += 45;
			$why[] = __( 'Tutar aynı', 'flx-payment' );
		} elseif ( $ca > 0 && abs( $ca - $amt ) <= max( 1.0, $ca * 0.01 ) ) {
			$s    += 25;
			$why[] = __( 'Tutar çok yakın', 'flx-payment' );
		}
		$name = self::name_score( (string) $move['party'], (string) $c['party'] );
		if ( $name >= 2 ) {
			$s    += 30;
			$why[] = __( 'İsim aynı', 'flx-payment' );
		} elseif ( 1 === $name ) {
			$s    += 15;
			$why[] = __( 'İsim benziyor', 'flx-payment' );
		}
		$hay = FLXPAY_Receipts::key( $move['note'] . ' ' . $move['bank_ref'] . ' ' . $move['party'] );
		foreach ( (array) $c['refs'] as $ref ) {
			$k = FLXPAY_Receipts::key( (string) $ref );
			if ( strlen( $k ) >= 3 && false !== strpos( $hay, $k ) ) {
				$s += 40;
				/* translators: %s: order / record number */
				$why[] = sprintf( __( 'Açıklamada %s geçiyor', 'flx-payment' ), (string) $ref );
				break;
			}
		}
		$staffs = ! empty( $ctx['staffs'] ) ? array_map( 'intval', (array) $ctx['staffs'] ) : ( ! empty( $ctx['staff'] ) ? array( (int) $ctx['staff'] ) : array() );
		if ( $staffs ) {
			if ( in_array( (int) $c['staff'], $staffs, true ) ) {
				$s    += 35;
				$why[] = __( 'Para bu kaydın personelinin IBAN\'ından geldi', 'flx-payment' );
			} else {
				$s -= 10;
			}
		}
		$md = strtotime( (string) $move['happened_at'] );
		$cd = strtotime( substr( (string) $c['date'], 0, 10 ) );
		if ( $md && $cd ) {
			$days = ( $md - $cd ) / DAY_IN_SECONDS;
			if ( $days >= 0 && $days <= 3 ) {
				$s    += 10;
				$why[] = __( 'Tarih yakın', 'flx-payment' );
			} elseif ( $days < -1 ) {
				$s -= 15;
			}
		}
		return array( max( 0, min( 100, $s ) ), $why );
	}

	/** 2 = aynı isim, 1 = ad ya da soyad ortak, 0 = yok. */
	public static function name_score( $a, $b ) {
		$a = array_filter( explode( ' ', flxpay_fold( (string) preg_replace( '/[^\p{L}\s]+/u', ' ', $a ) ) ), static fn( $w ) => mb_strlen( $w ) > 1 );
		$b = array_filter( explode( ' ', flxpay_fold( (string) preg_replace( '/[^\p{L}\s]+/u', ' ', $b ) ) ), static fn( $w ) => mb_strlen( $w ) > 1 );
		if ( ! $a || ! $b ) {
			return 0;
		}
		$common = count( array_intersect( $a, $b ) );
		if ( $common >= min( count( $a ), count( $b ) ) && $common >= 2 ) {
			return 2;
		}
		if ( $common >= 1 && ( end( $a ) === end( $b ) || reset( $a ) === reset( $b ) ) ) {
			return 1;
		}
		return 0;
	}

	/**
	 * Bir hareket için eşleştirmeyi çalıştırır: kural taslakları + gerekirse yapay zekâ önerisi.
	 *
	 * @return int Yazılan taslak sayısı.
	 */
	public static function run( $move_id ) {
		$m = FLXPAY_Moves::get( (int) $move_id );
		if ( ! self::ready() || ! self::open_move( $m ) ) {
			return 0;
		}
		$cands = self::candidates( $m );
		$n     = 0;
		foreach ( array_slice( $cands, 0, 3 ) as $c ) {
			if ( $c['score'] >= self::MIN ) {
				$n += self::write( $m, $c, 'rule' ) ? 1 : 0;
			}
		}
		$best = $cands ? (int) $cands[0]['score'] : 0;
		if ( $cands && $best < self::SURE ) {
			$ai = self::ask_ai( $m, array_slice( $cands, 0, 15 ) );
			if ( $ai ) {
				$n += self::write( $m, $ai, 'ai' ) ? 1 : 0;
			}
		}
		return $n;
	}

	/** Son günlerin eşleşmemiş gelirlerini tarar. @return int taslak sayısı */
	public static function scan( $days = 60, $limit = 40 ) {
		global $wpdb;
		if ( ! self::ready() ) {
			return 0;
		}
		$t   = FLXPAY_Moves::table();
		$ids = (array) $wpdb->get_col( $wpdb->prepare( "SELECT id FROM {$t} WHERE kind = 'in' AND status <> 'void' AND link_type = '' AND happened_at >= %s ORDER BY happened_at DESC LIMIT %d", gmdate( 'Y-m-d', time() - (int) $days * DAY_IN_SECONDS ), (int) $limit ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$n   = 0;
		foreach ( $ids as $id ) {
			$n += self::run( (int) $id );
		}
		return $n;
	}

	/** Taslağı yazar (aynı çift varsa ve karar verilmemişse günceller). */
	private static function write( array $m, array $c, $source ) {
		global $wpdb;
		$t   = self::table();
		$old = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE move_id = %d AND target_type = %s AND target_id = %d", (int) $m['id'], (string) $c['type'], (int) $c['id'] ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		if ( $old && in_array( $old['status'], array( 'accepted', 'rejected', 'asked' ), true ) ) {
			return false;
		}
		$row = array(
			'move_id'      => (int) $m['id'],
			'target_type'  => sanitize_key( (string) $c['type'] ),
			'target_id'    => (int) $c['id'],
			'target_label' => mb_substr( sanitize_text_field( (string) $c['label'] ), 0, 191 ),
			'target_url'   => esc_url_raw( (string) $c['url'] ),
			'amount'       => (float) $c['amount'],
			'currency'     => strtoupper( (string) ( '' !== (string) $c['currency'] ? $c['currency'] : $m['currency'] ) ),
			'party'        => mb_substr( sanitize_text_field( (string) $c['party'] ), 0, 191 ),
			'staff_id'     => (int) $c['staff'],
			'score'        => max( 0, min( 100, (int) $c['score'] ) ),
			'reasons'      => wp_json_encode( array_values( array_map( 'strval', (array) $c['reasons'] ) ) ),
			'source'       => 'ai' === $source ? 'ai' : 'rule',
			'status'       => 'draft',
			'updated_at'   => self::now(),
		);
		if ( $old ) {
			if ( 'rule' === $row['source'] && 'ai' === $old['source'] ) {
				$row['source']  = 'ai';
				$row['reasons'] = $old['reasons'];
				$row['score']   = max( (int) $old['score'], $row['score'] );
			}
			$wpdb->update( $t, $row, array( 'id' => (int) $old['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
			return true;
		}
		$row['created_at'] = $row['updated_at'];
		return false !== $wpdb->insert( $t, $row ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	}

	/**
	 * Yapay zekâya sorar (Flux AI kurulu ve Payment için açıksa). Cevap bir aday ya da null.
	 *
	 * @param array<int,array<string,mixed>> $cands
	 * @return array<string,mixed>|null
	 */
	public static function ask_ai( array $m, array $cands ) {
		if ( ! function_exists( 'flx_ai_available' ) || ! flx_ai_available( 'flx-payment' ) || ! function_exists( 'flx_ai_get' ) || ! flx_ai_get( 'flx-payment', 'match_ai', true ) ) {
			return null;
		}
		$lines = array();
		foreach ( $cands as $i => $c ) {
			$lines[] = sprintf( '%d) %s | %s | %s %s | %s | refs: %s | rule score %d', $i + 1, $c['label'], $c['party'], $c['amount'], $c['currency'], $c['date'], implode( ', ', (array) $c['refs'] ), $c['score'] );
		}
		$prompt = "You match an incoming bank payment to one open (unpaid) record of a charity / shop. Answer ONLY JSON: {\"pick\": <number or 0 when none fits>, \"confidence\": <0-100>, \"reason\": \"<one short sentence in Turkish>\"}.\n\n"
			. sprintf( "Payment: %s %s on %s, sender \"%s\", sender IBAN %s, bank no %s, description \"%s\".\n\nOpen records:\n%s", $m['amount'], $m['currency'], $m['happened_at'], $m['party'], '' !== (string) $m['party_iban'] ? 'known' : 'unknown', $m['bank_ref'], $m['note'], implode( "\n", $lines ) );
		$r      = flx_ai_complete( 'flx-payment', $prompt, array( 'purpose' => 'match', 'max_tokens' => 200 ) );
		if ( is_wp_error( $r ) || ! preg_match( '/\{.*\}/s', (string) $r, $mm ) ) {
			return null;
		}
		$j    = json_decode( $mm[0], true );
		$pick = is_array( $j ) ? (int) ( $j['pick'] ?? 0 ) : 0;
		if ( $pick < 1 || ! isset( $cands[ $pick - 1 ] ) ) {
			return null;
		}
		$c            = $cands[ $pick - 1 ];
		$c['score']   = max( (int) $c['score'], min( 95, (int) ( $j['confidence'] ?? 0 ) ) );
		$c['reasons'] = array_merge( (array) $c['reasons'], array( __( 'Yapay zekâ: ', 'flx-payment' ) . sanitize_text_field( (string) ( $j['reason'] ?? '' ) ) ) );
		return $c['score'] >= self::MIN ? $c : null;
	}

	/**
	 * Birleştirir: hareket kayda bağlanır, aynı hareketin diğer taslakları reddedilir, kaydın sahibi kaydını
	 * ödendi yapar (`flxpay_match_accepted`).
	 *
	 * @return true|WP_Error
	 */
	public static function accept( $id ) {
		global $wpdb;
		$x = self::get( $id );
		if ( ! $x ) {
			return new WP_Error( 'flxpay_match', __( 'Öneri bulunamadı.', 'flx-payment' ) );
		}
		if ( 'accepted' === $x['status'] ) {
			return true;
		}
		$m = FLXPAY_Moves::get( (int) $x['move_id'] );
		if ( ! self::open_move( $m ) ) {
			return new WP_Error( 'flxpay_match', __( 'Bu ödeme zaten bir kayda bağlı ya da iptal edilmiş.', 'flx-payment' ), array( 'graphql_code' => 'CONFLICT' ) );
		}
		$t     = self::table();
		$taken = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$t} WHERE target_type = %s AND target_id = %d AND status = 'accepted'", $x['target_type'], (int) $x['target_id'] ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		if ( $taken ) {
			return new WP_Error( 'flxpay_match', __( 'Bu kayıt başka bir ödemeyle birleştirilmiş.', 'flx-payment' ), array( 'graphql_code' => 'CONFLICT' ) );
		}
		$wpdb->update( $t, array( 'status' => 'accepted', 'decided_by' => get_current_user_id(), 'updated_at' => self::now() ), array( 'id' => (int) $x['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		$wpdb->query( $wpdb->prepare( "UPDATE {$t} SET status = 'rejected', updated_at = %s WHERE move_id = %d AND id <> %d AND status IN ('draft','asked')", self::now(), (int) $x['move_id'], (int) $x['id'] ) ); // phpcs:ignore WordPress.DB
		FLXPAY_Moves::save(
			array(
				'link_type' => (string) $x['target_type'],
				'link_id'   => (int) $x['target_id'],
				'party'     => '' !== (string) $m['party'] ? (string) $m['party'] : (string) $x['party'],
			),
			(int) $m['id']
		);
		$x['status'] = 'accepted';
		do_action( 'flxpay_match_accepted', $x, FLXPAY_Moves::get( (int) $m['id'] ) );
		return true;
	}

	/** Reddeder. */
	public static function reject( $id ) {
		global $wpdb;
		$x = self::get( $id );
		if ( ! $x ) {
			return new WP_Error( 'flxpay_match', __( 'Öneri bulunamadı.', 'flx-payment' ) );
		}
		if ( 'accepted' === $x['status'] ) {
			return new WP_Error( 'flxpay_match', __( 'Birleştirilmiş bir öneri reddedilemez.', 'flx-payment' ), array( 'graphql_code' => 'CONFLICT' ) );
		}
		$wpdb->update( self::table(), array( 'status' => 'rejected', 'decided_by' => get_current_user_id(), 'updated_at' => self::now() ), array( 'id' => (int) $x['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		return true;
	}

	/**
	 * Personele sorar: öneri "soruldu" olur, `flxpay_match_ask` çalışır (Flux Chat / bildirim merkezi mesajı atar),
	 * personel flxpay_match_answer() ya da ekrandan cevaplar.
	 *
	 * @return true|WP_Error
	 */
	public static function ask( $id, $user_id ) {
		global $wpdb;
		$x = self::get( $id );
		$u = get_userdata( (int) $user_id );
		if ( ! $x || ! $u ) {
			return new WP_Error( 'flxpay_match', __( 'Öneri ya da personel bulunamadı.', 'flx-payment' ) );
		}
		if ( ! in_array( $x['status'], array( 'draft', 'asked' ), true ) ) {
			return new WP_Error( 'flxpay_match', __( 'Bu öneri için karar verilmiş.', 'flx-payment' ), array( 'graphql_code' => 'CONFLICT' ) );
		}
		$wpdb->update( self::table(), array( 'status' => 'asked', 'asked_user' => (int) $user_id, 'updated_at' => self::now() ), array( 'id' => (int) $x['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		$x  = self::get( $id );
		$m  = FLXPAY_Moves::get( (int) $x['move_id'] );
		$tx = self::question( (array) $x, (array) $m );
		do_action( 'flxpay_match_ask', $x, $m, (int) $user_id, $tx );
		do_action(
			'flx_notify',
			array(
				'id'          => 'flxpay-match-' . (int) $x['id'],
				'title'       => __( 'Ödeme eşleştirme onayı', 'flx-payment' ),
				'message'     => $tx,
				'type'        => 'info',
				'url'         => admin_url( 'admin.php?page=flx-payment&tab=match' ),
				'source'      => 'flx-payment',
				'source_name' => 'Flux Payment',
				'users'       => array( (int) $user_id ),
			)
		);
		return true;
	}

	/** Personele giden soru. */
	public static function question( array $x, array $m ) {
		/* translators: 1: amount, 2: date, 3: sender, 4: record */
		return sprintf( __( '%1$s tutarındaki %2$s tarihli ödemeyi (%3$s) %4$s ile birleştiriyorum, uygun mu?', 'flx-payment' ), FLXPAY_Accounts::money( (float) ( $m['amount'] ?? 0 ), (string) ( $m['currency'] ?? '' ) ), (string) ( $m['happened_at'] ?? '' ), '' !== (string) ( $m['party'] ?? '' ) ? (string) $m['party'] : '—', (string) $x['target_label'] );
	}

	/**
	 * Personelin cevabı. Evet → birleştirilir, hayır → reddedilir.
	 *
	 * @return true|WP_Error
	 */
	public static function answer( $id, $yes, $user_id = 0 ) {
		$x = self::get( $id );
		if ( ! $x || 'asked' !== $x['status'] ) {
			return new WP_Error( 'flxpay_match', __( 'Cevap bekleyen bir soru yok.', 'flx-payment' ) );
		}
		$user_id = $user_id ? (int) $user_id : get_current_user_id();
		if ( (int) $x['asked_user'] !== $user_id && ! FLXPAY_Ledger::can_manage() ) {
			return new WP_Error( 'flxpay_match', __( 'Bu soru size sorulmadı.', 'flx-payment' ), array( 'graphql_code' => 'FORBIDDEN' ) );
		}
		return $yes ? self::accept( $id ) : self::reject( $id );
	}

	/**
	 * Liste (yeni önce).
	 *
	 * @param array $f status, page, per, user (asked_user).
	 * @return array{rows:array<int,array<string,mixed>>,total:int}
	 */
	public static function query( array $f ) {
		global $wpdb;
		if ( ! self::ready() ) {
			return array( 'rows' => array(), 'total' => 0 );
		}
		$t     = self::table();
		$where = array( '1=1' );
		$args  = array();
		$st    = (string) ( $f['status'] ?? '' );
		if ( in_array( $st, self::STATUSES, true ) ) {
			$where[] = 'status = %s';
			$args[]  = $st;
		} else {
			$where[] = "status IN ('draft','asked')";
		}
		if ( ! empty( $f['user'] ) ) {
			$where[] = 'asked_user = %d';
			$args[]  = (int) $f['user'];
		}
		$w     = implode( ' AND ', $where );
		$per   = max( 1, min( 100, (int) ( $f['per'] ?? 30 ) ) );
		$page  = max( 1, (int) ( $f['page'] ?? 1 ) );
		$rows  = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$t} WHERE {$w} ORDER BY move_id DESC, score DESC LIMIT %d OFFSET %d", array_merge( $args, array( $per, ( $page - 1 ) * $per ) ) ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL
		$csql  = "SELECT COUNT(*) FROM {$t} WHERE {$w}";
		$total = (int) ( $args ? $wpdb->get_var( $wpdb->prepare( $csql, $args ) ) : $wpdb->get_var( $csql ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		return array(
			'rows'  => (array) $rows,
			'total' => $total,
		);
	}

	/**
	 * Dahili aday kaynağı: ödeme bekleyen WooCommerce siparişleri (Flux Donate bağışları dahil).
	 *
	 * @param array<int,array<string,mixed>> $list
	 * @return array<int,array<string,mixed>>
	 */
	public static function order_candidates( $list, $move, $ctx ) {
		unset( $ctx );
		if ( ! function_exists( 'wc_get_orders' ) ) {
			return $list;
		}
		$date   = strtotime( (string) $move['happened_at'] );
		$orders = wc_get_orders(
			array(
				'status'       => array( 'on-hold', 'pending' ),
				'currency'     => (string) $move['currency'],
				'date_created' => '>=' . ( ( $date ? $date : time() ) - 60 * DAY_IN_SECONDS ),
				'limit'        => 200,
				'orderby'      => 'date',
				'order'        => 'DESC',
			)
		);
		foreach ( (array) $orders as $o ) {
			if ( ! $o instanceof WC_Order ) {
				continue;
			}
			$donation = FLXPAY_WC::is_donation( $o );
			$list[]   = array(
				'type'     => 'wc_order',
				'id'       => $o->get_id(),
				/* translators: 1: Donation or Order, 2: order number */
				'label'    => sprintf( '%1$s #%2$s', $donation ? __( 'Bağış', 'flx-payment' ) : __( 'Sipariş', 'flx-payment' ), $o->get_order_number() ),
				'amount'   => (float) $o->get_total(),
				'currency' => (string) $o->get_currency(),
				'party'    => trim( $o->get_formatted_billing_full_name() ),
				'date'     => $o->get_date_created() ? $o->get_date_created()->date( 'Y-m-d' ) : '',
				'refs'     => array_filter( array( (string) $o->get_order_number(), (string) $o->get_meta( '_flxb_ref' ) ) ),
				'staff'    => (int) apply_filters( 'flxpay_order_staff', 0, $o ),
				'url'      => $o->get_edit_order_url(),
			);
		}
		return $list;
	}

	/**
	 * Sipariş birleştirilince: siparişin defterdeki bekleyen hareketi iptal edilir (para artık bu banka hareketinde),
	 * banka hareketi siparişin hareketi olur, sipariş ödendi yapılır.
	 *
	 * @param array<string,mixed>      $x
	 * @param array<string,mixed>|null $m
	 */
	public static function accept_order( $x, $m ) {
		global $wpdb;
		if ( 'wc_order' !== $x['target_type'] || ! $m || ! function_exists( 'wc_get_order' ) ) {
			return;
		}
		$order = wc_get_order( (int) $x['target_id'] );
		if ( ! $order instanceof WC_Order ) {
			return;
		}
		$uniq = 'wc_order:' . $order->get_id();
		$prev = FLXPAY_Moves::by_uniq( $uniq );
		$t    = FLXPAY_Moves::table();
		if ( $prev && (int) $prev['id'] !== (int) $m['id'] ) {
			FLXPAY_Moves::void( (int) $prev['id'] );
			$wpdb->update( $t, array( 'uniq' => $uniq . ':merged:' . (int) $m['id'] ), array( 'id' => (int) $prev['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		}
		if ( '' === (string) $m['uniq'] ) {
			$wpdb->update( $t, array( 'uniq' => $uniq ), array( 'id' => (int) $m['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		}
		/* translators: %s: move reference */
		do_action( 'flx_notify_clear', 'flxpay-match-' . (int) $x['id'] );
		$order->add_order_note( sprintf( __( 'Flux Payment: %s ödemesiyle birleştirildi.', 'flx-payment' ), (string) $m['ref'] ) );
		if ( ! $order->is_paid() ) {
			$order->payment_complete( (string) $m['bank_ref'] );
		}
	}
}
