<?php
/**
 * Hareketler: paranın nereden gelip nereye gittiği. Her hareket bir hesaptan (ya da dışarıdan) bir hesaba (ya da
 * dışarıya) gider:
 *
 * - in       (gelir):  dışarıdan → to_account
 * - out      (gider):  from_account → dışarıya
 * - transfer (virman): from_account → to_account; para birimi farklıysa to_amount karşı tutardır.
 *
 * Her hareketin benzersiz bir referansı (ref, "PAY-000123") vardır; banka işlem numarası (bank_ref) aynı hesapta
 * ikinci kez yazılamaz. Başka eklentiler hareketi uniq anahtarıyla yazar (wc_order:123): aynı anahtar ikinci kez
 * yeni kayıt açmaz, var olanı günceller. Bakiye = açılış + onaylı giriş − onaylı çıkış; kur çevirisi yoktur.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Moves {

	const KINDS    = array( 'in', 'out', 'transfer' );
	const STATUSES = array( 'pending', 'confirmed', 'void' );

	public static function init() {
		add_filter( 'flxpay_account_used', array( __CLASS__, 'account_used' ), 10, 2 );
	}

	public static function table() {
		return $GLOBALS['wpdb']->prefix . 'flx_moves';
	}

	/** dbDelta şeması. */
	public static function schema( $charset ) {
		return 'CREATE TABLE ' . self::table() . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  ref varchar(32) NULL DEFAULT NULL,
  uniq varchar(100) NULL DEFAULT NULL,
  kind varchar(16) NOT NULL DEFAULT 'in',
  status varchar(16) NOT NULL DEFAULT 'confirmed',
  from_account bigint(20) unsigned NOT NULL DEFAULT 0,
  to_account bigint(20) unsigned NOT NULL DEFAULT 0,
  amount decimal(18,4) NOT NULL DEFAULT 0,
  currency varchar(8) NOT NULL DEFAULT 'TRY',
  to_amount decimal(18,4) NOT NULL DEFAULT 0,
  to_currency varchar(8) NOT NULL DEFAULT 'TRY',
  happened_at date NULL DEFAULT NULL,
  bank_ref varchar(100) NOT NULL DEFAULT '',
  category varchar(64) NOT NULL DEFAULT '',
  party varchar(191) NOT NULL DEFAULT '',
  party_iban varchar(40) NOT NULL DEFAULT '',
  link_type varchar(32) NOT NULL DEFAULT '',
  link_id bigint(20) unsigned NOT NULL DEFAULT 0,
  handover tinyint(1) NOT NULL DEFAULT 0,
  note text NULL,
  created_by bigint(20) unsigned NOT NULL DEFAULT 0,
  created_at datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  updated_at datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  PRIMARY KEY  (id),
  UNIQUE KEY ref (ref),
  UNIQUE KEY uniq (uniq),
  KEY from_account (from_account),
  KEY to_account (to_account),
  KEY happened_at (happened_at),
  KEY bank_ref (bank_ref),
  KEY party_iban (party_iban),
  KEY link (link_type,link_id)
) {$charset};";
	}

	/** @return array<string,string> */
	public static function kind_labels() {
		return array(
			'in'       => __( 'Gelir', 'flx-payment' ),
			'out'      => __( 'Gider', 'flx-payment' ),
			'transfer' => __( 'Virman', 'flx-payment' ),
		);
	}

	/** @return array<string,string> */
	public static function status_labels() {
		return array(
			'pending'   => __( 'Bekliyor', 'flx-payment' ),
			'confirmed' => __( 'Onaylı', 'flx-payment' ),
			'void'      => __( 'İptal', 'flx-payment' ),
		);
	}

	/** @return array<string,string> */
	public static function link_labels() {
		return array(
			'wc_order'  => __( 'Sipariş', 'flx-payment' ),
			'wc_refund' => __( 'İade', 'flx-payment' ),
			'pos_txn'   => __( 'POS işlemi', 'flx-payment' ),
			'donation'  => __( 'Bağış', 'flx-payment' ),
			'partner'   => __( 'Kurum ödemesi', 'flx-payment' ),
			'receipt'   => __( 'Dekont', 'flx-payment' ),
		);
	}

	public static function ready() {
		return FLXPAY_Accounts::ready();
	}

	public static function get( $id ) {
		global $wpdb;
		if ( ! (int) $id ) {
			return null;
		}
		$t = self::table();
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE id = %d", (int) $id ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	public static function by_uniq( $uniq ) {
		global $wpdb;
		if ( '' === (string) $uniq ) {
			return null;
		}
		$t = self::table();
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE uniq = %s", (string) $uniq ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	public static function by_ref( $ref ) {
		global $wpdb;
		$t = self::table();
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE ref = %s", strtoupper( trim( (string) $ref ) ) ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	/**
	 * Aynı banka işlem numarası başka bir (iptal edilmemiş) harekette var mı.
	 *
	 * @return array<string,mixed>|null
	 */
	public static function by_bank_ref( $bank_ref, $exclude = 0 ) {
		global $wpdb;
		$bank_ref = trim( (string) $bank_ref );
		if ( '' === $bank_ref ) {
			return null;
		}
		$t = self::table();
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE bank_ref = %s AND status <> 'void' AND id <> %d ORDER BY id ASC LIMIT 1", $bank_ref, (int) $exclude ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	/** Hesabın hareketi var mı (varsa hesap silinmez, pasife alınır). */
	public static function account_used( $used, $id ) {
		if ( $used || ! self::ready() ) {
			return $used;
		}
		global $wpdb;
		$t = self::table();
		return (bool) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$t} WHERE from_account = %d OR to_account = %d LIMIT 1", (int) $id, (int) $id ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	}

	/** "1.250,50" / "1250.50" / "1,250.50" → 1250.5 */
	public static function amount( $v ) {
		if ( is_int( $v ) || is_float( $v ) ) {
			return (float) $v;
		}
		$v = preg_replace( '/[^\d.,\-]/', '', (string) $v );
		if ( '' === $v ) {
			return 0.0;
		}
		$dot   = strrpos( $v, '.' );
		$comma = strrpos( $v, ',' );
		if ( false !== $dot && false !== $comma ) {
			$dec = $dot > $comma ? '.' : ',';
			$v   = str_replace( '.' === $dec ? ',' : '.', '', $v );
			$v   = str_replace( ',', '.', $v );
		} elseif ( false !== $comma ) {
			$v = substr_count( $v, ',' ) > 1 ? str_replace( ',', '', $v ) : str_replace( ',', '.', $v );
		} elseif ( substr_count( $v, '.' ) > 1 || preg_match( '/^-?\d{1,3}\.\d{3}$/', $v ) ) {
			$v = str_replace( '.', '', $v ); // 1.250 / 1.250.000 (Turkish thousands)
		}
		return round( (float) $v, 4 );
	}

	private static function now() {
		return current_time( 'mysql', true );
	}

	/**
	 * Hareket ekler ya da günceller. uniq verilirse ve o anahtarla kayıt varsa onu günceller (idempotent).
	 *
	 * @param array $d  kind, status, from_account, to_account, amount, to_amount, date, bank_ref, category, party,
	 *                  party_iban (parayı gönderenin / alanın IBAN'ı), link_type, link_id, note, uniq.
	 * @param int   $id Hareket; 0 = yeni.
	 * @return int|WP_Error
	 */
	public static function save( array $d, $id = 0 ) {
		global $wpdb;
		if ( ! self::ready() ) {
			return new WP_Error( 'flxpay_move', __( 'Ödeme defteri hazır değil.', 'flx-payment' ) );
		}
		$id   = (int) $id;
		$uniq = isset( $d['uniq'] ) ? substr( sanitize_text_field( (string) $d['uniq'] ), 0, 100 ) : '';
		if ( ! $id && '' !== $uniq ) {
			$old = self::by_uniq( $uniq );
			$id  = $old ? (int) $old['id'] : 0;
		}
		$old = $id ? self::get( $id ) : null;
		if ( $id && ! $old ) {
			return new WP_Error( 'flxpay_move', __( 'Hareket bulunamadı.', 'flx-payment' ) );
		}
		$get = static function ( $k, $def ) use ( $d, $old ) {
			if ( array_key_exists( $k, $d ) ) {
				return $d[ $k ];
			}
			return $old ? ( $old[ $k ] ?? $def ) : $def;
		};

		$kind = (string) $get( 'kind', 'in' );
		if ( ! in_array( $kind, self::KINDS, true ) ) {
			return new WP_Error( 'flxpay_move', __( 'Hareket türü gelir, gider ya da virman olmalı.', 'flx-payment' ) );
		}
		$status = (string) $get( 'status', 'confirmed' );
		$status = in_array( $status, self::STATUSES, true ) ? $status : 'confirmed';
		$from   = 'in' === $kind ? 0 : (int) $get( 'from_account', 0 );
		$to     = 'out' === $kind ? 0 : (int) $get( 'to_account', 0 );
		$fa     = $from ? FLXPAY_Accounts::get( $from ) : null;
		$ta     = $to ? FLXPAY_Accounts::get( $to ) : null;
		if ( 'in' !== $kind && ! $fa ) {
			return new WP_Error( 'flxpay_move', __( 'Paranın çıktığı hesabı seçin.', 'flx-payment' ), array( 'field' => 'fromAccount' ) );
		}
		if ( 'out' !== $kind && ! $ta ) {
			return new WP_Error( 'flxpay_move', __( 'Paranın girdiği hesabı seçin.', 'flx-payment' ), array( 'field' => 'toAccount' ) );
		}
		if ( 'transfer' === $kind && $from === $to ) {
			return new WP_Error( 'flxpay_move', __( 'Virmanda iki ayrı hesap seçin.', 'flx-payment' ), array( 'field' => 'toAccount' ) );
		}
		foreach ( array( $fa, $ta ) as $a ) {
			$was = $old && $a && ( (int) $a['id'] === (int) $old['from_account'] || (int) $a['id'] === (int) $old['to_account'] );
			if ( $a && ! (int) $a['active'] && ! $was ) {
				/* translators: %s: account name */
				return new WP_Error( 'flxpay_move', sprintf( __( '"%s" hesabı pasif.', 'flx-payment' ), (string) $a['name'] ) );
			}
		}
		$amount = self::amount( $get( 'amount', 0 ) );
		if ( $amount <= 0 ) {
			return new WP_Error( 'flxpay_move', __( 'Tutar sıfırdan büyük olmalı.', 'flx-payment' ), array( 'field' => 'amount' ) );
		}
		$cur    = $fa ? (string) $fa['currency'] : (string) $ta['currency'];
		$to_cur = $ta ? (string) $ta['currency'] : $cur;
		$to_amt = $amount;
		if ( $to_cur !== $cur ) {
			$to_amt = self::amount( $get( 'to_amount', 0 ) );
			if ( $to_amt <= 0 ) {
				/* translators: 1: from currency, 2: to currency */
				return new WP_Error( 'flxpay_move', sprintf( __( 'Hesapların birimi farklı (%1$s → %2$s); karşı hesaba geçen tutarı yazın.', 'flx-payment' ), $cur, $to_cur ), array( 'field' => 'toAmount' ) );
			}
		}
		$bank_ref = substr( sanitize_text_field( (string) $get( 'bank_ref', '' ) ), 0, 100 );
		if ( '' !== $bank_ref && 'void' !== $status ) {
			$dup = self::by_bank_ref( $bank_ref, $id );
			if ( $dup ) {
				/* translators: 1: bank transaction number, 2: move reference */
				return new WP_Error( 'flxpay_move_dup', sprintf( __( 'Banka işlem no %1$s zaten %2$s hareketinde kayıtlı.', 'flx-payment' ), $bank_ref, (string) $dup['ref'] ), array( 'field' => 'bankRef', 'graphql_code' => 'CONFLICT' ) );
			}
		}
		$date = isset( $d['date'] ) ? flxpay_date( (string) $d['date'] ) : '';
		if ( '' === $date ) {
			$date = flxpay_date( (string) $get( 'happened_at', '' ) );
		}
		$date     = '' !== $date ? $date : current_time( 'Y-m-d' );
		$category = mb_substr( sanitize_text_field( (string) $get( 'category', '' ) ), 0, 64 );
		$handover = 0;
		if ( 'transfer' === $kind && 'user' === $ta['owner_type'] && self::is_accounting( (int) $ta['owner_id'] ) && ! ( 'user' === $fa['owner_type'] && self::is_accounting( (int) $fa['owner_id'] ) ) ) {
			$handover = 1;
			$category = '' !== $category ? $category : __( 'Muhasebeye teslim', 'flx-payment' );
		}
		$row = array(
			'kind'         => $kind,
			'status'       => $status,
			'from_account' => $from,
			'to_account'   => $to,
			'amount'       => $amount,
			'currency'     => $cur,
			'to_amount'    => $to_amt,
			'to_currency'  => $to_cur,
			'happened_at'  => $date,
			'bank_ref'     => $bank_ref,
			'category'     => $category,
			'party'        => mb_substr( sanitize_text_field( (string) $get( 'party', '' ) ), 0, 191 ),
			'party_iban'   => substr( FLXPAY_Accounts::iban_clean( (string) $get( 'party_iban', '' ) ), 0, 40 ),
			'link_type'    => sanitize_key( (string) $get( 'link_type', '' ) ),
			'link_id'      => (int) $get( 'link_id', 0 ),
			'handover'     => $handover,
			'note'         => sanitize_textarea_field( (string) $get( 'note', '' ) ),
			'updated_at'   => self::now(),
		);
		$t = self::table();
		if ( $old ) {
			$wpdb->update( $t, $row, array( 'id' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		} else {
			$row['uniq']       = '' !== $uniq ? $uniq : null;
			$row['created_by'] = get_current_user_id();
			$row['created_at'] = $row['updated_at'];
			if ( false === $wpdb->insert( $t, $row ) ) { // phpcs:ignore WordPress.DB.DirectDatabaseQuery
				/* Same uniq written at the same moment by another request: the other one won. */
				$again = '' !== $uniq ? self::by_uniq( $uniq ) : null;
				if ( $again ) {
					return (int) $again['id'];
				}
				return new WP_Error( 'flxpay_move', __( 'Hareket kaydedilemedi.', 'flx-payment' ) );
			}
			$id = (int) $wpdb->insert_id;
			$wpdb->update( $t, array( 'ref' => sprintf( 'PAY-%06d', $id ) ), array( 'id' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		}
		do_action( 'flxpay_move_saved', $id, $row, $old );
		do_action( 'flxpay_account_saved', 0, array(), null );
		return $id;
	}

	/** Hareketi iptal eder (silinmez; bakiyeden düşer). */
	public static function void( $id ) {
		$m = self::get( $id );
		if ( ! $m ) {
			return new WP_Error( 'flxpay_move', __( 'Hareket bulunamadı.', 'flx-payment' ) );
		}
		if ( 'void' === $m['status'] ) {
			return true;
		}
		global $wpdb;
		$wpdb->update( self::table(), array( 'status' => 'void', 'updated_at' => self::now() ), array( 'id' => (int) $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		do_action( 'flxpay_move_saved', (int) $id, array( 'status' => 'void' ), $m );
		do_action( 'flxpay_account_saved', 0, array(), null );
		return true;
	}

	/** Kullanıcı Muhasebe rolünde mi (Flux Roles). */
	public static function is_accounting( $user_id ) {
		$u = $user_id ? get_userdata( (int) $user_id ) : null;
		return $u && ( in_array( 'flx_muhasebe', (array) $u->roles, true ) || (bool) apply_filters( 'flxpay_is_accounting', false, (int) $user_id ) );
	}

	/**
	 * Her hesabın bakiyesi: açılış + onaylı giriş − onaylı çıkış, ayrıca bekleyen giriş/çıkış.
	 *
	 * @return array<int,array{balance:float,pending:float}>
	 */
	public static function balances() {
		global $wpdb;
		$out = array();
		foreach ( FLXPAY_Accounts::all() as $id => $a ) {
			$out[ (int) $id ] = array(
				'balance' => (float) $a['opening'],
				'pending' => 0.0,
			);
		}
		if ( ! self::ready() ) {
			return $out;
		}
		$t    = self::table();
		$rows = $wpdb->get_results( "SELECT to_account AS a, status, SUM(to_amount) AS s FROM {$t} WHERE to_account > 0 AND status <> 'void' GROUP BY to_account, status UNION ALL SELECT from_account AS a, status, -SUM(amount) AS s FROM {$t} WHERE from_account > 0 AND status <> 'void' GROUP BY from_account, status", ARRAY_A ); // phpcs:ignore WordPress.DB
		foreach ( (array) $rows as $r ) {
			$a = (int) $r['a'];
			if ( ! isset( $out[ $a ] ) ) {
				continue;
			}
			$out[ $a ][ 'confirmed' === $r['status'] ? 'balance' : 'pending' ] += (float) $r['s'];
		}
		return $out;
	}

	/**
	 * Hareket listesi, en yeni önce.
	 *
	 * @param array $f account, kind, status, s, from, to, page, per.
	 * @return array{rows:array<int,array<string,mixed>>,total:int}
	 */
	public static function query( array $f ) {
		global $wpdb;
		$t     = self::table();
		$where = array( '1=1' );
		$args  = array();
		if ( ! empty( $f['account'] ) ) {
			$where[] = '(from_account = %d OR to_account = %d)';
			$args[]  = (int) $f['account'];
			$args[]  = (int) $f['account'];
		}
		if ( ! empty( $f['kind'] ) && in_array( $f['kind'], self::KINDS, true ) ) {
			$where[] = 'kind = %s';
			$args[]  = (string) $f['kind'];
		}
		if ( ! empty( $f['status'] ) && in_array( $f['status'], self::STATUSES, true ) ) {
			$where[] = 'status = %s';
			$args[]  = (string) $f['status'];
		} else {
			$where[] = "status <> 'void'";
		}
		foreach ( array( 'from' => '>=', 'to' => '<=' ) as $k => $op ) {
			$v = isset( $f[ $k ] ) ? flxpay_date( (string) $f[ $k ] ) : '';
			if ( '' !== $v ) {
				$where[] = "happened_at {$op} %s";
				$args[]  = $v;
			}
		}
		if ( ! empty( $f['s'] ) ) {
			$like    = '%' . $wpdb->esc_like( trim( (string) $f['s'] ) ) . '%';
			$where[] = '(ref LIKE %s OR bank_ref LIKE %s OR party LIKE %s OR party_iban LIKE %s OR category LIKE %s OR note LIKE %s)';
			array_push( $args, $like, $like, $like, $like, $like, $like );
		}
		$w     = implode( ' AND ', $where );
		$per   = max( 1, min( 100, (int) ( $f['per'] ?? 25 ) ) );
		$page  = max( 1, (int) ( $f['page'] ?? 1 ) );
		$sql   = "SELECT * FROM {$t} WHERE {$w} ORDER BY happened_at DESC, id DESC LIMIT %d OFFSET %d";
		$rows  = $wpdb->get_results( $wpdb->prepare( $sql, array_merge( $args, array( $per, ( $page - 1 ) * $per ) ) ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		$csql  = "SELECT COUNT(*) FROM {$t} WHERE {$w}";
		$total = (int) ( $args ? $wpdb->get_var( $wpdb->prepare( $csql, $args ) ) : $wpdb->get_var( $csql ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		return array(
			'rows'  => (array) $rows,
			'total' => $total,
		);
	}

	/** @return string[] Daha önce yazılan kategoriler (öneri için). */
	public static function categories() {
		global $wpdb;
		if ( ! self::ready() ) {
			return array();
		}
		$t    = self::table();
		$list = (array) $wpdb->get_col( "SELECT category FROM {$t} WHERE category <> '' GROUP BY category ORDER BY COUNT(*) DESC LIMIT 50" ); // phpcs:ignore WordPress.DB
		$base = array( __( 'Bağış', 'flx-payment' ), __( 'Satış', 'flx-payment' ), __( 'Muhasebeye teslim', 'flx-payment' ), __( 'Kurum ödemesi', 'flx-payment' ), __( 'Masraf', 'flx-payment' ), __( 'Maaş', 'flx-payment' ) );
		return array_values( array_unique( array_merge( array_map( 'strval', $list ), $base ) ) );
	}
}

/**
 * Başka eklentiler için: bir para hareketini deftere yazar. uniq aynıysa yeni kayıt açılmaz, güncellenir.
 *
 * @param array $m kind (in|out|transfer), from_account, to_account, amount, to_amount, currency (bilgi), date,
 *                 status, bank_ref, category, party, party_iban, link_type, link_id, note, uniq.
 * @return int|WP_Error Hareket id.
 */
function flxpay_record_move( array $m ) {
	return FLXPAY_Moves::save( $m );
}

/** uniq anahtarlı hareketi iptal eder; yoksa bir şey yapmaz. */
function flxpay_void_move( $uniq ) {
	$m = FLXPAY_Moves::by_uniq( (string) $uniq );
	return $m ? FLXPAY_Moves::void( (int) $m['id'] ) : false;
}
