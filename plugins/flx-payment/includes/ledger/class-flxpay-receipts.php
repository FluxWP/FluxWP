<?php
/**
 * Dekont defteri: gelen her dekont (WhatsApp, site, banka ekstresi…) gönderen + dekont no + dosya izi ile yazılır;
 * aynı dekont ikinci kez gelirse kim, ne zaman, nereden yüklediği söylenir. Dekont, banka işlem numarası aynı
 * olan harekete kendiliğinden bağlanır.
 *
 * Ortak sözleşme (Flux Chat ve diğer paketler; Payment kurulu değilse filtre null döner):
 *   $r = apply_filters( 'flx_dekont_register', null, array( 'payer' => ..., 'dekont_no' => ..., 'source' => 'site', ... ) );
 *   $r = apply_filters( 'flx_dekont_seen', null, array( 'payer' => ..., 'dekont_no' => ... ) );
 * Doğrudan: flxpay_receipt_register(), flxpay_receipt_find().
 *
 * Veriler Flux Payment'ın kendi tablosundadır. Başka paketlerin eski kayıtları (Flux Chat'in flxc_dekonts'u) burada
 * otomatik taşınmaz: Flux Migrate, istenince flxpay_receipt_register( ... 'legacy_id' => eski id ... ) ile aktarır
 * (legacy_id aynı kaydı ikinci kez yazmaz).
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Receipts {

	public static function init() {
		add_filter( 'flx_dekont_register', array( __CLASS__, 'filter_register' ), 20, 2 );
		add_filter( 'flx_dekont_seen', array( __CLASS__, 'filter_seen' ), 20, 2 );
		add_action( 'flxpay_move_saved', array( __CLASS__, 'on_move' ), 10, 2 );
	}

	public static function table() {
		return $GLOBALS['wpdb']->prefix . 'flx_receipts';
	}

	/** dbDelta şeması. */
	public static function schema( $charset ) {
		return 'CREATE TABLE ' . self::table() . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  payer varchar(190) NOT NULL DEFAULT '',
  payer_key varchar(120) NOT NULL DEFAULT '',
  dekont_no varchar(80) NOT NULL DEFAULT '',
  no_key varchar(80) NOT NULL DEFAULT '',
  amount decimal(18,4) NULL DEFAULT NULL,
  currency varchar(8) NOT NULL DEFAULT '',
  rdate varchar(20) NOT NULL DEFAULT '',
  recipient varchar(190) NOT NULL DEFAULT '',
  iban varchar(40) NOT NULL DEFAULT '',
  source varchar(20) NOT NULL DEFAULT 'site',
  chat_id bigint(20) unsigned NOT NULL DEFAULT 0,
  message_id bigint(20) unsigned NOT NULL DEFAULT 0,
  donation_id bigint(20) unsigned NOT NULL DEFAULT 0,
  move_id bigint(20) unsigned NOT NULL DEFAULT 0,
  verdict varchar(20) NOT NULL DEFAULT '',
  file_hash varchar(40) NOT NULL DEFAULT '',
  legacy_id bigint(20) unsigned NOT NULL DEFAULT 0,
  created_by bigint(20) unsigned NOT NULL DEFAULT 0,
  created_at bigint(20) NOT NULL DEFAULT 0,
  PRIMARY KEY  (id),
  KEY no_key (no_key),
  KEY file_hash (file_hash),
  KEY message_id (message_id),
  KEY donation_id (donation_id),
  KEY move_id (move_id),
  KEY legacy_id (legacy_id)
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
	public static function source_labels() {
		return array(
			'whatsapp' => __( 'WhatsApp', 'flx-payment' ),
			'site'     => __( 'Site', 'flx-payment' ),
			'bank'     => __( 'Banka ekstresi', 'flx-payment' ),
			'manual'   => __( 'Elle', 'flx-payment' ),
			'chat'     => __( 'Çağrı Merkezi', 'flx-payment' ),
		);
	}

	/**
	 * Karşılaştırma anahtarı: küçük harf, Türkçe karakterler katlanır, harf ve rakam dışı her şey atılır.
	 * Flux Chat'in anahtarıyla aynıdır (taşınan kayıtlar aynı anahtarla bulunur).
	 */
	public static function key( $s ) {
		$s = strtr( (string) $s, array( 'İ' => 'i', 'I' => 'i', 'ı' => 'i', 'Ş' => 's', 'ş' => 's', 'Ğ' => 'g', 'ğ' => 'g', 'Ü' => 'u', 'ü' => 'u', 'Ö' => 'o', 'ö' => 'o', 'Ç' => 'c', 'ç' => 'c' ) );
		$s = mb_strtolower( remove_accents( $s ), 'UTF-8' );
		return substr( (string) preg_replace( '/[^a-z0-9]+/', '', $s ), 0, 120 );
	}

	/**
	 * Daha önce yazılmış aynı dekontlar: aynı dosya ya da aynı dekont no + aynı gönderen (gönderen okunamadıysa
	 * yalnız dekont no).
	 *
	 * @param array $d payer, dekont_no, hash; exclude_id / message_id kendisini dışarıda bırakır; limit.
	 * @return array<int,array<string,mixed>> en yeni önce
	 */
	public static function find( array $d ) {
		global $wpdb;
		if ( ! self::ready() ) {
			return array();
		}
		$t     = self::table();
		$no    = self::key( $d['dekont_no'] ?? '' );
		$payer = self::key( $d['payer'] ?? '' );
		$hash  = (string) preg_replace( '/[^a-f0-9]/', '', (string) ( $d['hash'] ?? '' ) );
		$or    = array();
		$args  = array();
		if ( strlen( $no ) >= 4 ) {
			$or[] = "( no_key = %s AND ( payer_key = %s OR payer_key = '' OR %s = '' ) )";
			array_push( $args, $no, $payer, $payer );
		}
		if ( 40 === strlen( $hash ) ) {
			$or[]   = 'file_hash = %s';
			$args[] = $hash;
		}
		if ( ! $or ) {
			return array();
		}
		$sql = "SELECT * FROM {$t} WHERE ( " . implode( ' OR ', $or ) . ' ) AND id <> %d AND ( message_id = 0 OR message_id <> %d ) ORDER BY id DESC LIMIT %d';
		array_push( $args, (int) ( $d['exclude_id'] ?? 0 ), (int) ( $d['message_id'] ?? 0 ), max( 1, min( 50, (int) ( $d['limit'] ?? 5 ) ) ) );
		$rows = $wpdb->get_results( $wpdb->prepare( $sql, $args ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		return array_map( array( __CLASS__, 'public_row' ), (array) $rows );
	}

	/**
	 * Dışarıya verilen satır (anahtarlar ve dosya izi hariç). Flux Chat'in satırıyla aynı alanlar + move_id.
	 *
	 * @param array<string,mixed> $r
	 * @return array<string,mixed>
	 */
	public static function public_row( array $r ) {
		return array(
			'id'          => (int) $r['id'],
			'payer'       => (string) $r['payer'],
			'dekont_no'   => (string) $r['dekont_no'],
			'amount'      => null === $r['amount'] ? null : (float) $r['amount'],
			'currency'    => (string) $r['currency'],
			'date'        => (string) $r['rdate'],
			'recipient'   => (string) $r['recipient'],
			'iban'        => (string) $r['iban'],
			'source'      => (string) $r['source'],
			'chat_id'     => (int) $r['chat_id'],
			'message_id'  => (int) $r['message_id'],
			'donation_id' => (int) $r['donation_id'],
			'move_id'     => (int) $r['move_id'],
			'verdict'     => (string) $r['verdict'],
			'created_at'  => (int) $r['created_at'],
		);
	}

	/**
	 * Dekontu yazar ve öncekileri döndürür. Aynı mesaj (source + message_id) ya da aynı eski kayıt (legacy_id)
	 * ikinci kez yazılmaz, güncellenir.
	 *
	 * @param array $d payer, dekont_no, amount, currency, date, recipient, iban, source, chat_id, message_id,
	 *                 donation_id, move_id, verdict, file (yol) ya da hash, legacy_id.
	 * @return array{id:int,duplicates:array<int,array<string,mixed>>,move_id:int}
	 */
	public static function register( array $d ) {
		global $wpdb;
		if ( ! self::ready() ) {
			return array( 'id' => 0, 'duplicates' => array(), 'move_id' => 0 );
		}
		$d = (array) apply_filters( 'flxpay_receipt_data', $d );
		if ( empty( $d['hash'] ) && ! empty( $d['file'] ) && is_readable( (string) $d['file'] ) ) {
			$d['hash'] = sha1_file( (string) $d['file'] );
		}
		$s      = static function ( $k, $len ) use ( $d ) {
			return mb_substr( sanitize_text_field( (string) ( $d[ $k ] ?? '' ) ), 0, $len );
		};
		$amount = $d['amount'] ?? null;
		$row    = array(
			'payer'       => $s( 'payer', 190 ),
			'payer_key'   => self::key( $d['payer'] ?? '' ),
			'dekont_no'   => $s( 'dekont_no', 80 ),
			'no_key'      => substr( self::key( $d['dekont_no'] ?? '' ), 0, 80 ),
			'amount'      => null === $amount || '' === $amount ? null : FLXPAY_Moves::amount( $amount ),
			'currency'    => strtoupper( $s( 'currency', 8 ) ),
			'rdate'       => $s( 'date', 20 ),
			'recipient'   => $s( 'recipient', 190 ),
			'iban'        => substr( FLXPAY_Accounts::iban_clean( (string) ( $d['iban'] ?? '' ) ), 0, 40 ),
			'source'      => '' !== $s( 'source', 20 ) ? sanitize_key( (string) $d['source'] ) : 'site',
			'chat_id'     => (int) ( $d['chat_id'] ?? 0 ),
			'message_id'  => (int) ( $d['message_id'] ?? 0 ),
			'donation_id' => (int) ( $d['donation_id'] ?? 0 ),
			'verdict'     => sanitize_key( (string) ( $d['verdict'] ?? '' ) ),
			'file_hash'   => (string) preg_replace( '/[^a-f0-9]/', '', (string) ( $d['hash'] ?? '' ) ),
		);
		$t      = self::table();
		$legacy = (int) ( $d['legacy_id'] ?? 0 );
		$id     = 0;
		if ( $legacy ) {
			$id = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$t} WHERE legacy_id = %d", $legacy ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		} elseif ( $row['message_id'] ) {
			$id = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$t} WHERE message_id = %d AND source = %s", $row['message_id'], $row['source'] ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		}
		$dups = self::find( $d + array( 'hash' => $row['file_hash'], 'exclude_id' => $id ) );
		$move = (int) ( $d['move_id'] ?? 0 );
		if ( ! $move && '' !== $row['dekont_no'] ) {
			$m    = FLXPAY_Moves::by_bank_ref( $row['dekont_no'] );
			$move = $m ? (int) $m['id'] : 0;
		}
		if ( $move ) {
			$row['move_id'] = $move;
		}
		if ( $id ) {
			$wpdb->update( $t, $row, array( 'id' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		} else {
			$created = (int) ( $d['created_at'] ?? 0 );
			$wpdb->insert( // phpcs:ignore WordPress.DB.DirectDatabaseQuery
				$t,
				$row + array(
					'legacy_id'  => $legacy,
					'created_by' => get_current_user_id(),
					'created_at' => $created > 0 ? $created : time(),
				)
			);
			$id = (int) $wpdb->insert_id;
		}
		do_action( 'flxpay_receipt_saved', $id, $row, $dups );
		return array(
			'id'         => $id,
			'duplicates' => $dups,
			'move_id'    => $move,
		);
	}

	/** Bir dekontun ilişkilerini günceller (sonradan bağışa ya da harekete bağlanınca). */
	public static function update( $id, array $f ) {
		global $wpdb;
		$ok = array_intersect_key( $f, array_flip( array( 'donation_id', 'move_id', 'verdict', 'chat_id' ) ) );
		return $ok && self::ready() ? (bool) $wpdb->update( self::table(), $ok, array( 'id' => (int) $id ) ) : false; // phpcs:ignore WordPress.DB.DirectDatabaseQuery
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

	/** flx_dekont_register: Chat cevapladıysa (ve kopyası buraya geldiyse) onunkini bırakır, yoksa burada yazar. */
	public static function filter_register( $r, $d ) {
		if ( is_array( $r ) && isset( $r['id'] ) ) {
			return $r;
		}
		return self::register( (array) $d );
	}

	/** flx_dekont_seen: tüm defterde (taşınan Chat kayıtları dahil) arar. */
	public static function filter_seen( $r, $d ) {
		if ( ! self::ready() ) {
			return $r;
		}
		$mine = self::find( (array) $d );
		return $mine ? $mine : ( is_array( $r ) ? $r : array() );
	}

	/** Hareket banka işlem no ile yazılınca aynı numaralı dekontlar ona bağlanır. */
	public static function on_move( $id, $row ) {
		global $wpdb;
		$ref = isset( $row['bank_ref'] ) ? self::key( (string) $row['bank_ref'] ) : '';
		if ( strlen( $ref ) < 4 || ! self::ready() || ( isset( $row['status'] ) && 'void' === $row['status'] ) ) {
			return;
		}
		$wpdb->query( $wpdb->prepare( 'UPDATE ' . self::table() . ' SET move_id = %d WHERE no_key = %s AND move_id = 0', (int) $id, $ref ) ); // phpcs:ignore WordPress.DB
	}

	/**
	 * Liste, en yeni önce.
	 *
	 * @param array $f s, source, linked (yes|no), page, per.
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
		if ( ! empty( $f['source'] ) ) {
			$where[] = 'source = %s';
			$args[]  = sanitize_key( (string) $f['source'] );
		}
		if ( isset( $f['linked'] ) && in_array( $f['linked'], array( 'yes', 'no' ), true ) ) {
			$where[] = 'yes' === $f['linked'] ? '(move_id > 0 OR donation_id > 0)' : '(move_id = 0 AND donation_id = 0)';
		}
		if ( ! empty( $f['s'] ) ) {
			$like    = '%' . $wpdb->esc_like( trim( (string) $f['s'] ) ) . '%';
			$key     = '%' . $wpdb->esc_like( self::key( (string) $f['s'] ) ) . '%';
			$where[] = '(payer LIKE %s OR dekont_no LIKE %s OR no_key LIKE %s OR recipient LIKE %s OR iban LIKE %s)';
			array_push( $args, $like, $like, $key, $like, $like );
		}
		$w     = implode( ' AND ', $where );
		$per   = max( 1, min( 100, (int) ( $f['per'] ?? 30 ) ) );
		$page  = max( 1, (int) ( $f['page'] ?? 1 ) );
		$rows  = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$t} WHERE {$w} ORDER BY id DESC LIMIT %d OFFSET %d", array_merge( $args, array( $per, ( $page - 1 ) * $per ) ) ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL
		$csql  = "SELECT COUNT(*) FROM {$t} WHERE {$w}";
		$total = (int) ( $args ? $wpdb->get_var( $wpdb->prepare( $csql, $args ) ) : $wpdb->get_var( $csql ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		return array(
			'rows'  => (array) $rows,
			'total' => $total,
		);
	}

	/** Bu dekontla aynı olan kayıtların sayısı (listede "tekrar" işareti için). */
	public static function twins( array $r ) {
		return count(
			self::find(
				array(
					'dekont_no'  => $r['dekont_no'],
					'payer'      => $r['payer'],
					'hash'       => $r['file_hash'],
					'exclude_id' => (int) $r['id'],
					'limit'      => 20,
				)
			)
		);
	}
}

/**
 * Dekontu deftere yazar, aynı dekontun önceki kayıtlarını döndürür.
 *
 * @param array $d payer, dekont_no, amount, currency, date, recipient, iban, source, chat_id, message_id,
 *                 donation_id, move_id, verdict, file / hash.
 * @return array{id:int,duplicates:array<int,array<string,mixed>>,move_id:int}
 */
function flxpay_receipt_register( array $d ) {
	return FLXPAY_Receipts::register( $d );
}

/**
 * Aynı dekont daha önce yazılmış mı.
 *
 * @param array $d payer, dekont_no, hash, exclude_id, message_id.
 * @return array<int,array<string,mixed>>
 */
function flxpay_receipt_find( array $d ) {
	return FLXPAY_Receipts::find( $d );
}
