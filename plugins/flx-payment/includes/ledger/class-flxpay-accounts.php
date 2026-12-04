<?php
/**
 * Flux Payment 1.0.0 ledger: money accounts, the first half of the single payments ledger (Donate, WooCommerce,
 * Flux POS and Flux Chat write to it).
 *
 * An account is where money sits: a bank account (IBAN, unique across the site), cash in someone's hand
 * (one per person and currency), a virtual POS (one per Flux POS account), gold (grams, currency XAU) or
 * anything else. Each has an owner: the site itself, a partner (an organization that brings gifts in or a
 * place that carries the work out) or a user (staff). Payments between accounts come with the ledger.
 *
 * The accounts that already existed elsewhere are read in and kept in step, the old places keep working:
 * - WooCommerce bank transfer accounts and the Flux Donate bank transfer method (owner: the site),
 * - Flux POS accounts (kind pos),
 * - the staff IBAN of Flux Roles (user meta flx_iban / flx_iban_holder): an account of a user mirrors back
 *   into that meta and a change of the meta updates the account.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Accounts {

	const OWNERS = array( 'site', 'partner', 'user' );

	/** @var bool Set while an account writes the user meta, so the meta hook does not echo it back. */
	private static $mirroring = false;

	public static function init() {
		add_action( 'added_user_meta', array( __CLASS__, 'on_user_meta' ), 10, 3 );
		add_action( 'updated_user_meta', array( __CLASS__, 'on_user_meta' ), 10, 3 );
		add_action( 'deleted_user_meta', array( __CLASS__, 'on_user_meta' ), 10, 3 );
		foreach ( array( 'woocommerce_bacs_accounts', 'flxpos_accounts', 'woocommerce_flxb_havale_settings' ) as $opt ) {
			add_action( 'update_option_' . $opt, array( __CLASS__, 'sync_sources_later' ) );
			add_action( 'add_option_' . $opt, array( __CLASS__, 'sync_sources_later' ) );
		}
	}

	public static function table() {
		return $GLOBALS['wpdb']->prefix . 'flx_accounts';
	}

	/** Schema (FLXPAY_Ledger::install()). */
	public static function schema( $charset ) {
		return 'CREATE TABLE ' . self::table() . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  kind varchar(32) NOT NULL DEFAULT 'bank',
  name varchar(191) NOT NULL DEFAULT '',
  currency varchar(8) NOT NULL DEFAULT 'TRY',
  iban varchar(34) NULL DEFAULT NULL,
  bank varchar(191) NOT NULL DEFAULT '',
  holder varchar(191) NOT NULL DEFAULT '',
  owner_type varchar(12) NOT NULL DEFAULT 'site',
  owner_id bigint(20) unsigned NOT NULL DEFAULT 0,
  src varchar(64) NOT NULL DEFAULT '',
  opening decimal(20,4) NOT NULL DEFAULT 0,
  opening_at date NULL DEFAULT NULL,
  active tinyint(1) NOT NULL DEFAULT 1,
  note text NULL,
  meta longtext NULL,
  created_at datetime NOT NULL,
  updated_at datetime NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY iban (iban),
  KEY owner (owner_type, owner_id),
  KEY kind (kind),
  KEY src (src)
) {$charset};";
	}

	/** Co-owners: one IBAN is one account, but more than one person or partner may own it (a shared account). */
	public static function owners_table() {
		return $GLOBALS['wpdb']->prefix . 'flx_account_owners';
	}

	/** Schema of the co-owners (FLXPAY_Ledger::install()). */
	public static function owners_schema( $charset ) {
		return 'CREATE TABLE ' . self::owners_table() . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  account_id bigint(20) unsigned NOT NULL DEFAULT 0,
  owner_type varchar(12) NOT NULL DEFAULT 'user',
  owner_id bigint(20) unsigned NOT NULL DEFAULT 0,
  created_at datetime NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY account_owner (account_id, owner_type, owner_id),
  KEY owner (owner_type, owner_id)
) {$charset};";
	}

	/**
	 * Co-owners of an account (the owner on the account row is not repeated).
	 *
	 * @return array<int,array{owner_type:string,owner_id:int}>
	 */
	public static function co_owners( $id ) {
		global $wpdb;
		$t   = self::owners_table();
		$out = array();
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT owner_type, owner_id FROM {$t} WHERE account_id = %d ORDER BY id ASC", (int) $id ), ARRAY_A ) as $r ) { // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			$out[] = array(
				'owner_type' => (string) $r['owner_type'],
				'owner_id'   => (int) $r['owner_id'],
			);
		}
		return $out;
	}

	/** Adds a co-owner; the account's own owner is not added twice. */
	public static function add_owner( $id, $owner_type, $owner_id ) {
		global $wpdb;
		$a = self::get( (int) $id );
		if ( ! $a || ! in_array( (string) $owner_type, self::OWNERS, true ) || ( (string) $a['owner_type'] === (string) $owner_type && (int) $a['owner_id'] === (int) $owner_id ) ) {
			return false;
		}
		$t = self::owners_table();
		$wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO {$t} (account_id, owner_type, owner_id, created_at) VALUES (%d, %s, %d, %s)", (int) $id, (string) $owner_type, (int) $owner_id, current_time( 'mysql', true ) ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return true;
	}

	/** Removes a co-owner. */
	public static function remove_owner( $id, $owner_type, $owner_id ) {
		global $wpdb;
		$wpdb->delete( self::owners_table(), array( 'account_id' => (int) $id, 'owner_type' => (string) $owner_type, 'owner_id' => (int) $owner_id ) );
	}

	/**
	 * Users who own an account: its owner and its co-owners.
	 *
	 * @return int[]
	 */
	public static function user_owners( array $a ) {
		$out = 'user' === (string) $a['owner_type'] ? array( (int) $a['owner_id'] ) : array();
		foreach ( self::co_owners( (int) $a['id'] ) as $o ) {
			if ( 'user' === $o['owner_type'] ) {
				$out[] = (int) $o['owner_id'];
			}
		}
		return array_values( array_unique( array_filter( $out ) ) );
	}

	/** Partners (organizations that bring gifts in, places that carry the work out) live in Flux Donate. */
	public static function partner_name( $id ) {
		$n = class_exists( 'FLXB_Partners' ) ? (string) FLXB_Partners::name( (int) $id ) : '';
		return (string) apply_filters( 'flxpay_account_partner_name', $n, (int) $id );
	}

	/* ---------- Labels ---------- */

	const KINDS_OPTION = 'flxpay_kinds';

	/**
	 * Built-in kinds. unit: '' = the account picks its currency; a code (XAU) = that unit for every account
	 * of the kind. iban: the account needs an IBAN.
	 *
	 * @return array<string,array{label:string,unit:string,unit_label:string,iban:bool,active:bool,builtin:bool}>
	 */
	public static function builtin_kinds() {
		$k = static fn( $label, $unit = '', $unit_label = '', $iban = false ) => array(
			'label'      => $label,
			'unit'       => $unit,
			'unit_label' => $unit_label,
			'iban'       => $iban,
			'active'     => true,
			'builtin'    => true,
		);
		return array(
			'bank'  => $k( __( 'Banka hesabı', 'flx-payment' ), '', '', true ),
			'cash'  => $k( __( 'Nakit', 'flx-payment' ) ),
			'pos'   => $k( __( 'Sanal POS', 'flx-payment' ) ),
			'gold'  => $k( __( 'Altın', 'flx-payment' ), 'XAU', __( 'gr altın', 'flx-payment' ) ),
			'other' => $k( __( 'Diğer', 'flx-payment' ) ),
		);
	}

	/**
	 * Every kind: the built-in ones (label, switch changeable) and the ones added on the screen
	 * (silver, cheque, crypto…). Option flxpay_kinds: key => same shape.
	 *
	 * @return array<string,array{label:string,unit:string,unit_label:string,iban:bool,active:bool,builtin:bool}>
	 */
	public static function kind_defs() {
		$out   = self::builtin_kinds();
		$saved = get_option( self::KINDS_OPTION, array() );
		foreach ( is_array( $saved ) ? $saved : array() as $key => $d ) {
			$key = sanitize_key( (string) $key );
			if ( '' === $key || ! is_array( $d ) ) {
				continue;
			}
			$base         = $out[ $key ] ?? array( 'label' => $key, 'unit' => '', 'unit_label' => '', 'iban' => false, 'active' => true, 'builtin' => false );
			$out[ $key ] = array(
				'label'      => '' !== trim( (string) ( $d['label'] ?? '' ) ) ? (string) $d['label'] : $base['label'],
				'unit'       => $base['builtin'] ? $base['unit'] : (string) ( $d['unit'] ?? '' ),
				'unit_label' => $base['builtin'] && '' !== $base['unit'] ? (string) ( $d['unit_label'] ?? $base['unit_label'] ) : (string) ( $d['unit_label'] ?? '' ),
				'iban'       => $base['builtin'] ? $base['iban'] : ! empty( $d['iban'] ),
				'active'     => ! array_key_exists( 'active', $d ) || ! empty( $d['active'] ),
				'builtin'    => $base['builtin'],
			);
		}
		return $out;
	}

	/**
	 * Save the kinds of the screen. Built-in kinds keep their key, unit and IBAN rule (label and switch change);
	 * an added kind left out is removed when no account uses it, otherwise switched off.
	 *
	 * @param array<int,array<string,mixed>> $list key (empty = new), label, unit, unit_label, iban, active.
	 * @return true|WP_Error
	 */
	public static function save_kinds( array $list ) {
		$builtin = self::builtin_kinds();
		$old     = self::kind_defs();
		$out     = array();
		foreach ( $list as $d ) {
			$label = mb_substr( sanitize_text_field( (string) ( $d['label'] ?? '' ) ), 0, 60 );
			$key   = sanitize_key( (string) ( $d['key'] ?? '' ) );
			if ( '' === $label ) {
				if ( '' === $key ) {
					continue;
				}
				return new WP_Error( 'flxpay_kind', __( 'Her türün bir adı olmalı.', 'flx-payment' ) );
			}
			if ( '' === $key ) {
				$key = substr( sanitize_key( str_replace( '-', '_', sanitize_title( remove_accents( str_replace( array( 'ı', 'İ' ), array( 'i', 'I' ), $label ) ) ) ) ), 0, 28 );
				$key = '' === $key ? 'kind' : $key;
				for ( $try = $key, $i = 2; isset( $out[ $try ] ) || isset( $old[ $try ] ); $i++ ) {
					$try = $key . '_' . $i;
				}
				$key = $try;
			}
			$unit = strtoupper( preg_replace( '/[^A-Za-z]/', '', (string) ( $d['unit'] ?? '' ) ) );
			if ( '' !== $unit && ! preg_match( '/^[A-Z]{3,8}$/', $unit ) ) {
				/* translators: %s: kind name */
				return new WP_Error( 'flxpay_kind', sprintf( __( '"%s" türünün birim kodu 3–8 harf olmalı (ör. XAG, ADET).', 'flx-payment' ), $label ) );
			}
			$out[ $key ] = array(
				'label'      => $label,
				'unit'       => isset( $builtin[ $key ] ) ? $builtin[ $key ]['unit'] : $unit,
				'unit_label' => mb_substr( sanitize_text_field( (string) ( $d['unit_label'] ?? '' ) ), 0, 30 ),
				'iban'       => isset( $builtin[ $key ] ) ? $builtin[ $key ]['iban'] : ! empty( $d['iban'] ),
				'active'     => ! empty( $d['active'] ),
			);
		}
		foreach ( $old as $key => $d ) {
			if ( isset( $out[ $key ] ) ) {
				continue;
			}
			if ( $d['builtin'] || self::find_one( array( 'kind' => $key ) ) ) {
				$out[ $key ] = array( 'label' => $d['label'], 'unit' => $d['unit'], 'unit_label' => $d['unit_label'], 'iban' => $d['iban'], 'active' => false );
			}
		}
		update_option( self::KINDS_OPTION, $out, false );
		do_action( 'flxpay_account_saved', 0, array(), null );
		return true;
	}

	/** @return array<string,string> kind => label (every kind, for reading). */
	public static function kinds() {
		return array_map( static fn( $d ) => (string) $d['label'], self::kind_defs() );
	}

	/** @return array<string,string> kind => label (switched on ones, for a new account). */
	public static function active_kinds() {
		return array_map( static fn( $d ) => (string) $d['label'], array_filter( self::kind_defs(), static fn( $d ) => $d['active'] ) );
	}

	/** @return array<string,string> owner type => label */
	public static function owner_types() {
		return array(
			'site'    => __( 'Ana hesap', 'flx-payment' ),
			'partner' => __( 'Kurum / iş ortağı', 'flx-payment' ),
			'user'    => __( 'Personel', 'flx-payment' ),
		);
	}

	/** Currencies an account can hold: the shop's, the common ones and gold (XAU, in grams). */
	public static function currencies() {
		$out = array( flxpay_currency(), 'TRY', 'EUR', 'USD', 'GBP' );
		foreach ( function_exists( 'get_woocommerce_currencies' ) ? array_keys( (array) get_woocommerce_currencies() ) : array() as $code ) {
			$out[] = (string) $code;
		}
		$out = array_values( array_unique( array_filter( array_map( 'strtoupper', $out ), static fn( $c ) => (bool) preg_match( '/^[A-Z]{3}$/', $c ) ) ) );
		foreach ( self::kind_defs() as $d ) {
			if ( '' !== $d['unit'] && ! in_array( $d['unit'], $out, true ) ) {
				$out[] = $d['unit'];
			}
		}
		return $out;
	}

	/** The label of a kind's own unit ("gr altın"); '' for a currency. */
	public static function unit_label( $unit ) {
		$unit = strtoupper( (string) $unit );
		foreach ( self::kind_defs() as $d ) {
			if ( '' !== $d['unit'] && $d['unit'] === $unit ) {
				return '' !== $d['unit_label'] ? $d['unit_label'] : $unit;
			}
		}
		return '';
	}

	/** Amount with its unit; a kind's own unit is written out (12,50 gr altın). */
	public static function money( $amount, $currency ) {
		$u = self::unit_label( $currency );
		if ( '' !== $u ) {
			return number_format_i18n( (float) $amount, 2 ) . ' ' . $u;
		}
		return flxpay_money( (float) $amount, (string) $currency );
	}

	/* ---------- IBAN ---------- */

	public static function iban_clean( $v ) {
		return strtoupper( preg_replace( '/[^A-Za-z0-9]/', '', (string) $v ) );
	}

	/** Shape and checksum (ISO 13616, mod 97). Turkish IBANs are 26 characters. */
	public static function iban_valid( $iban ) {
		$iban = self::iban_clean( $iban );
		if ( ! preg_match( '/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/', $iban ) || ( 'TR' === substr( $iban, 0, 2 ) && 26 !== strlen( $iban ) ) ) {
			return false;
		}
		$s = substr( $iban, 4 ) . substr( $iban, 0, 4 );
		$n = '';
		foreach ( str_split( $s ) as $ch ) {
			$n .= ctype_alpha( $ch ) ? (string) ( ord( $ch ) - 55 ) : $ch;
		}
		$r = 0;
		foreach ( str_split( $n, 7 ) as $part ) {
			$r = (int) ( $r . $part ) % 97;
		}
		return 1 === $r;
	}

	public static function iban_display( $iban ) {
		return trim( chunk_split( self::iban_clean( $iban ), 4, ' ' ) );
	}

	/* ---------- Reading ---------- */

	public static function get( $id ) {
		global $wpdb;
		if ( ! (int) $id ) {
			return null;
		}
		$t = self::table();
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE id = %d", (int) $id ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	public static function by_iban( $iban ) {
		global $wpdb;
		$iban = self::iban_clean( $iban );
		if ( '' === $iban ) {
			return null;
		}
		$t = self::table();
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE iban = %s", $iban ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	public static function by_src( $src ) {
		global $wpdb;
		if ( '' === (string) $src ) {
			return null;
		}
		$t = self::table();
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE src = %s ORDER BY id ASC LIMIT 1", (string) $src ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	/**
	 * Accounts, ordered by kind and name.
	 *
	 * @param array $f kind, owner_type, owner_id, currency, active (1|0), s (search).
	 * @return array<int,array<string,mixed>>
	 */
	public static function all( array $f = array() ) {
		global $wpdb;
		$t     = self::table();
		$where = array( '1=1' );
		$args  = array();
		$pair = isset( $f['owner_id'], $f['owner_type'] ) && '' !== (string) $f['owner_type'];
		foreach ( array( 'kind', 'owner_type', 'currency' ) as $k ) {
			if ( isset( $f[ $k ] ) && '' !== (string) $f[ $k ] && ! ( $pair && 'owner_type' === $k ) ) {
				$where[] = "{$k} = %s";
				$args[]  = (string) $f[ $k ];
			}
		}
		if ( $pair ) {
			/* An owner sees the accounts they own and the shared ones they co-own. */
			$o       = self::owners_table();
			$where[] = "((owner_type = %s AND owner_id = %d) OR id IN (SELECT account_id FROM {$o} WHERE owner_type = %s AND owner_id = %d))";
			array_push( $args, (string) $f['owner_type'], (int) $f['owner_id'], (string) $f['owner_type'], (int) $f['owner_id'] );
		} elseif ( isset( $f['owner_id'] ) ) {
			$where[] = 'owner_id = %d';
			$args[]  = (int) $f['owner_id'];
		}
		if ( isset( $f['active'] ) && '' !== (string) $f['active'] ) {
			$where[] = 'active = %d';
			$args[]  = (int) $f['active'];
		}
		if ( ! empty( $f['s'] ) ) {
			$like    = '%' . $wpdb->esc_like( (string) $f['s'] ) . '%';
			$where[] = '(name LIKE %s OR iban LIKE %s OR bank LIKE %s OR holder LIKE %s)';
			array_push( $args, $like, '%' . $wpdb->esc_like( self::iban_clean( (string) $f['s'] ) ) . '%', $like, $like );
		}
		$sql = "SELECT * FROM {$t} WHERE " . implode( ' AND ', $where ) . " ORDER BY active DESC, FIELD(kind,'bank','cash','pos','gold','other'), kind ASC, name ASC, id ASC";
		$out = array();
		foreach ( (array) $wpdb->get_results( $args ? $wpdb->prepare( $sql, $args ) : $sql, ARRAY_A ) as $r ) { // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
			$out[ (int) $r['id'] ] = $r;
		}
		return $out;
	}

	/** Who owns an account, as people read it; co-owners follow, comma separated. */
	public static function owner_name( array $a ) {
		$names = array( self::one_owner_name( (string) $a['owner_type'], (int) $a['owner_id'] ) );
		if ( ! empty( $a['id'] ) ) {
			foreach ( self::co_owners( (int) $a['id'] ) as $o ) {
				$names[] = self::one_owner_name( $o['owner_type'], $o['owner_id'] );
			}
		}
		return implode( ', ', array_unique( $names ) );
	}

	/** One owner's name. */
	private static function one_owner_name( $type, $id ) {
		$a = array(
			'owner_type' => (string) $type,
			'owner_id'   => (int) $id,
		);
		switch ( (string) $a['owner_type'] ) {
			case 'user':
				$u = get_userdata( (int) $a['owner_id'] );
				return $u ? (string) $u->display_name : __( '(silinmiş kullanıcı)', 'flx-payment' );
			case 'partner':
				$n = self::partner_name( (int) $a['owner_id'] );
				return '' !== $n ? $n : __( '(silinmiş kurum)', 'flx-payment' );
		}
		$n = trim( (string) get_bloginfo( 'name' ) );
		return '' !== $n ? $n : __( 'Ana hesap', 'flx-payment' );
	}

	/** The name shown when none is entered: "Cash TRY · Ali", "Ziraat EUR", "PayTR". */
	public static function auto_name( array $a ) {
		$kinds = self::kinds();
		$cur   = '' !== self::unit_label( (string) $a['currency'] ) ? '' : (string) $a['currency'];
		$base  = 'bank' === $a['kind'] && '' !== (string) $a['bank'] ? (string) $a['bank'] : ( $kinds[ $a['kind'] ] ?? '' );
		$name  = 'pos' === $a['kind'] ? $base : trim( $base . ' ' . $cur );
		return 'site' === $a['owner_type'] ? $name : $name . ' · ' . self::owner_name( $a );
	}

	/* ---------- Writing ---------- */

	/**
	 * Create or update an account.
	 *
	 * @param array $d  kind, name, currency, iban, bank, holder, owner_type, owner_id, src, opening, opening_at,
	 *                  active, note.
	 * @param int   $id Account id; 0 = new.
	 * @return int|WP_Error
	 */
	public static function save( array $d, $id = 0 ) {
		global $wpdb;
		$old  = $id ? self::get( (int) $id ) : null;
		if ( $id && ! $old ) {
			return new WP_Error( 'flxpay_account', __( 'Hesap bulunamadı.', 'flx-payment' ) );
		}
		$base = $old ? $old : array(
			'kind'       => 'bank',
			'name'       => '',
			'currency'   => flxpay_currency(),
			'iban'       => null,
			'bank'       => '',
			'holder'     => '',
			'owner_type' => 'site',
			'owner_id'   => 0,
			'src'        => '',
			'opening'    => 0,
			'opening_at' => null,
			'active'     => 1,
			'note'       => '',
		);
		$v    = static fn( $k ) => array_key_exists( $k, $d ) ? $d[ $k ] : $base[ $k ];
		$kind = sanitize_key( (string) $v( 'kind' ) );
		$defs = self::kind_defs();
		if ( ! isset( $defs[ $kind ] ) ) {
			/* translators: %s: kind */
			return new WP_Error( 'flxpay_account', sprintf( __( 'Bilinmeyen hesap türü "%s".', 'flx-payment' ), $kind ) );
		}
		if ( ! $defs[ $kind ]['active'] && ( ! $old || $old['kind'] !== $kind ) ) {
			/* translators: %s: kind */
			return new WP_Error( 'flxpay_account', sprintf( __( '"%s" türü kapalı; Hesap türleri\'nden açın.', 'flx-payment' ), $defs[ $kind ]['label'] ) );
		}
		$cur = strtoupper( preg_replace( '/[^A-Za-z]/', '', (string) $v( 'currency' ) ) );
		$cur = '' !== $defs[ $kind ]['unit'] ? $defs[ $kind ]['unit'] : ( preg_match( '/^[A-Z]{3,8}$/', $cur ) ? $cur : flxpay_currency() );
		$ot   = sanitize_key( (string) $v( 'owner_type' ) );
		$ot   = in_array( $ot, self::OWNERS, true ) ? $ot : 'site';
		$oid  = 'site' === $ot ? 0 : absint( $v( 'owner_id' ) );
		if ( 'user' === $ot && ! get_userdata( $oid ) ) {
			return new WP_Error( 'flxpay_account', __( 'Bu hesabın sahibi olan personeli seçin.', 'flx-payment' ) );
		}
		if ( 'partner' === $ot && '' === self::partner_name( $oid ) ) {
			return new WP_Error( 'flxpay_account', __( 'Bu hesabın sahibi olan kurumu ya da iş ortağını seçin.', 'flx-payment' ) );
		}
		$iban = self::iban_clean( (string) $v( 'iban' ) );
		if ( '' !== $iban ) {
			if ( ! self::iban_valid( $iban ) ) {
				/* translators: %s: IBAN */
				return new WP_Error( 'flxpay_account_iban', sprintf( __( '%s IBAN\'ı geçerli değil; rakamları kontrol edin.', 'flx-payment' ), self::iban_display( $iban ) ) );
			}
			$other = self::by_iban( $iban );
			if ( $other && (int) $other['id'] !== (int) $id ) {
				/* translators: 1: IBAN, 2: account name */
				return new WP_Error( 'flxpay_account_iban', sprintf( __( '%1$s IBAN\'ı zaten "%2$s" hesabında kayıtlı.', 'flx-payment' ), self::iban_display( $iban ), (string) $other['name'] ) );
			}
		} elseif ( $defs[ $kind ]['iban'] ) {
			/* translators: %s: kind */
			return new WP_Error( 'flxpay_account_iban', sprintf( __( '%s için IBAN yazın.', 'flx-payment' ), $defs[ $kind ]['label'] ) );
		}
		if ( 'cash' === $kind ) {
			$twin = self::find_one( array( 'kind' => 'cash', 'owner_type' => $ot, 'owner_id' => $oid, 'currency' => $cur ) );
			if ( $twin && (int) $twin['id'] !== (int) $id && 'site' !== $ot ) {
				/* translators: 1: currency, 2: owner */
				return new WP_Error( 'flxpay_account', sprintf( __( '%2$s için zaten bir %1$s nakit hesabı var.', 'flx-payment' ), $cur, self::owner_name( $twin ) ) );
			}
		}
		$opening_at = flxpay_date( (string) $v( 'opening_at' ) );
		$row        = array(
			'kind'       => $kind,
			'name'       => mb_substr( sanitize_text_field( (string) $v( 'name' ) ), 0, 191 ),
			'currency'   => $cur,
			'iban'       => '' !== $iban ? $iban : null,
			'bank'       => mb_substr( sanitize_text_field( (string) $v( 'bank' ) ), 0, 191 ),
			'holder'     => mb_substr( sanitize_text_field( (string) $v( 'holder' ) ), 0, 191 ),
			'owner_type' => $ot,
			'owner_id'   => $oid,
			'src'        => mb_substr( sanitize_text_field( (string) $v( 'src' ) ), 0, 64 ),
			'opening'    => round( (float) str_replace( ',', '.', (string) $v( 'opening' ) ), 4 ),
			'opening_at' => $opening_at ? $opening_at : null,
			'active'     => empty( $v( 'active' ) ) ? 0 : 1,
			'note'       => sanitize_textarea_field( (string) $v( 'note' ) ),
			'updated_at' => current_time( 'mysql', true ),
		);
		if ( '' === $row['name'] ) {
			$row['name'] = mb_substr( self::auto_name( $row ), 0, 191 );
		}
		$t = self::table();
		if ( $old ) {
			$ok = $wpdb->update( $t, $row, array( 'id' => (int) $id ) );
		} else {
			$row['created_at'] = current_time( 'mysql', true );
			$ok                = $wpdb->insert( $t, $row );
			$id                = (int) $wpdb->insert_id;
		}
		if ( false === $ok ) {
			return new WP_Error( 'flxpay_account', __( 'Hesap kaydedilemedi.', 'flx-payment' ) );
		}
		self::mirror_user( $old, $row );
		do_action( 'flxpay_account_saved', (int) $id, $row, $old );
		return (int) $id;
	}

	/** First account matching every given column. */
	public static function find_one( array $f ) {
		global $wpdb;
		$t     = self::table();
		$where = array();
		$args  = array();
		foreach ( $f as $k => $val ) {
			if ( ! in_array( $k, array( 'kind', 'owner_type', 'owner_id', 'currency', 'src', 'active' ), true ) ) {
				continue;
			}
			$where[] = in_array( $k, array( 'owner_id', 'active' ), true ) ? "{$k} = %d" : "{$k} = %s";
			$args[]  = $val;
		}
		if ( ! $where ) {
			return null;
		}
		$r = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$t} WHERE " . implode( ' AND ', $where ) . ' ORDER BY active DESC, id ASC LIMIT 1', $args ), ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		return $r ? $r : null;
	}

	/** Whether payments point at an account (the ledger answers; nothing does before it). */
	public static function used( $id ) {
		return (bool) apply_filters( 'flxpay_account_used', false, (int) $id );
	}

	/**
	 * Delete an account; one with payments is only switched off.
	 *
	 * @return string|WP_Error 'deleted' or 'archived'.
	 */
	public static function delete( $id ) {
		global $wpdb;
		$a = self::get( (int) $id );
		if ( ! $a ) {
			return new WP_Error( 'flxpay_account', __( 'Hesap bulunamadı.', 'flx-payment' ) );
		}
		if ( self::used( (int) $id ) ) {
			$wpdb->update( self::table(), array( 'active' => 0, 'updated_at' => current_time( 'mysql', true ) ), array( 'id' => (int) $id ) );
			return 'archived';
		}
		$wpdb->delete( self::table(), array( 'id' => (int) $id ) );
		$wpdb->delete( self::owners_table(), array( 'account_id' => (int) $id ) );
		if ( 'user' === $a['owner_type'] && 'bank' === $a['kind'] ) {
			self::mirror_user( $a, null );
		}
		do_action( 'flxpay_account_deleted', (int) $id, $a );
		return 'deleted';
	}

	/**
	 * The cash account of a person in a currency, made on first use ("Cash TRY · Ali").
	 *
	 * @param string $owner_type user | partner | site.
	 * @return int Account id; 0 when it could not be made.
	 */
	public static function cash_of( $owner_type, $owner_id, $currency ) {
		$cur = strtoupper( (string) $currency );
		$a   = self::find_one( array( 'kind' => 'cash', 'owner_type' => (string) $owner_type, 'owner_id' => (int) $owner_id, 'currency' => $cur ) );
		if ( $a ) {
			return (int) $a['id'];
		}
		$id = self::save(
			array(
				'kind'       => 'cash',
				'currency'   => $cur,
				'owner_type' => (string) $owner_type,
				'owner_id'   => (int) $owner_id,
			)
		);
		return is_wp_error( $id ) ? 0 : (int) $id;
	}

	/* ---------- Staff IBAN (Flux Roles user meta) ---------- */

	/** A bank account of a user writes the IBAN back to the user meta the other packages read. */
	private static function mirror_user( $old, $row ) {
		$was = is_array( $old ) && 'user' === $old['owner_type'] && 'bank' === $old['kind'] ? (int) $old['owner_id'] : 0;
		$now = is_array( $row ) && 'user' === $row['owner_type'] && 'bank' === $row['kind'] ? (int) $row['owner_id'] : 0;
		self::$mirroring = true;
		if ( $was && $was !== $now && self::iban_clean( get_user_meta( $was, 'flx_iban', true ) ) === self::iban_clean( (string) $old['iban'] ) ) {
			$next = self::find_one( array( 'kind' => 'bank', 'owner_type' => 'user', 'owner_id' => $was ) );
			if ( $next ) {
				update_user_meta( $was, 'flx_iban', (string) $next['iban'] );
				update_user_meta( $was, 'flx_iban_holder', (string) $next['holder'] );
			} else {
				delete_user_meta( $was, 'flx_iban' );
				delete_user_meta( $was, 'flx_iban_holder' );
			}
		}
		if ( $now ) {
			$cur = self::iban_clean( get_user_meta( $now, 'flx_iban', true ) );
			if ( '' === $cur || ( is_array( $old ) && $cur === self::iban_clean( (string) $old['iban'] ) ) || $cur === (string) $row['iban'] ) {
				update_user_meta( $now, 'flx_iban', (string) $row['iban'] );
				update_user_meta( $now, 'flx_iban_holder', (string) $row['holder'] );
			}
		}
		self::$mirroring = false;
	}

	/** Flux Roles (or anything else) changed a staff IBAN: the account follows. */
	public static function on_user_meta( $meta_id, $user_id, $key ) {
		unset( $meta_id );
		if ( self::$mirroring || ! in_array( $key, array( 'flx_iban', 'flx_iban_holder' ), true ) || ! self::ready() ) {
			return;
		}
		self::sync_user( (int) $user_id );
	}

	/** Drops the user's co-ownership of bank accounts whose IBAN is no longer theirs. */
	private static function unlink_user( $user_id, $iban ) {
		global $wpdb;
		$o   = self::owners_table();
		$t   = self::table();
		$ids = $wpdb->get_col( $wpdb->prepare( "SELECT o.account_id FROM {$o} o JOIN {$t} a ON a.id = o.account_id WHERE o.owner_type = 'user' AND o.owner_id = %d AND a.kind = 'bank' AND ( a.iban IS NULL OR a.iban <> %s )", (int) $user_id, (string) $iban ) ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		foreach ( (array) $ids as $id ) {
			self::remove_owner( (int) $id, 'user', (int) $user_id );
		}
	}

	/** One user's IBAN meta → their bank account (made, updated, or removed when unused). */
	public static function sync_user( $user_id ) {
		$iban   = self::iban_clean( get_user_meta( (int) $user_id, 'flx_iban', true ) );
		$holder = trim( (string) get_user_meta( (int) $user_id, 'flx_iban_holder', true ) );
		$mine   = self::all( array( 'kind' => 'bank', 'owner_type' => 'user', 'owner_id' => (int) $user_id ) );
		self::$mirroring = true;
		self::unlink_user( (int) $user_id, $iban );
		if ( '' === $iban ) {
			/* The meta was cleared: the account that mirrored it goes (or is switched off when used). */
			foreach ( $mine as $a ) {
				if ( 'user:' . (int) $user_id === (string) $a['src'] ) {
					self::delete( (int) $a['id'] );
				}
			}
			self::$mirroring = false;
			return;
		}
		$have = self::by_iban( $iban );
		if ( $have ) {
			if ( 'user' === $have['owner_type'] && (int) $have['owner_id'] === (int) $user_id ) {
				if ( $holder !== (string) $have['holder'] ) {
					self::save( array( 'holder' => $holder ), (int) $have['id'] );
				}
			} else {
				/* The same IBAN is someone else's account already: one account (IBAN unique), this user co-owns it. */
				self::add_owner( (int) $have['id'], 'user', (int) $user_id );
			}
			self::$mirroring = false;
			return;
		}
		$from = null;
		foreach ( $mine as $a ) {
			if ( 'user:' . (int) $user_id === (string) $a['src'] ) {
				$from = $a;
				break;
			}
		}
		self::save(
			array(
				'kind'       => 'bank',
				'iban'       => $iban,
				'holder'     => $holder,
				'currency'   => $from ? (string) $from['currency'] : 'TRY',
				'owner_type' => 'user',
				'owner_id'   => (int) $user_id,
				'src'        => 'user:' . (int) $user_id,
				'name'       => $from ? (string) $from['name'] : '',
			),
			$from ? (int) $from['id'] : 0
		);
		self::$mirroring = false;
	}

	/* ---------- Sources: WooCommerce, Flux POS ---------- */

	/** The table exists (the plugin may run before its upgrade on the very first request). */
	public static function ready() {
		return version_compare( (string) get_option( FLXPAY_Ledger::DB_OPTION, '' ), FLXPAY_Ledger::DB_VERSION, '>=' );
	}

	public static function sync_sources_later() {
		if ( ! has_action( 'shutdown', array( __CLASS__, 'sync_sources_now' ) ) ) {
			add_action( 'shutdown', array( __CLASS__, 'sync_sources_now' ) );
		}
	}

	/** sync_sources() as an action (actions return nothing). */
	public static function sync_sources_now(): void {
		self::sync_sources();
	}

	/**
	 * Bank transfer accounts and POS accounts → accounts. Adds what is missing; never overwrites what was
	 * edited here, never deletes.
	 *
	 * @return int Accounts added.
	 */
	public static function sync_sources() {
		if ( ! self::ready() ) {
			return 0;
		}
		$added = 0;
		$cur   = flxpay_currency();
		$banks = function_exists( 'flxb_bank_accounts' ) ? (array) flxb_bank_accounts() : array();
		if ( ! $banks ) {
			foreach ( (array) get_option( 'woocommerce_bacs_accounts', array() ) as $i => $b ) {
				if ( is_array( $b ) ) {
					$banks[ 'wc' . $i ] = array( 'iban' => $b['iban'] ?? '', 'holder' => $b['account_name'] ?? '', 'bank' => $b['bank_name'] ?? '' );
				}
			}
		}
		$banks = (array) apply_filters( 'flxpay_ledger_bank_sources', $banks );
		if ( class_exists( 'FLXB_WC_Havale' ) ) {
			$banks['havale'] = array(
				'iban'   => (string) FLXB_WC_Havale::option( 'iban' ),
				'holder' => (string) FLXB_WC_Havale::option( 'holder' ),
				'bank'   => (string) FLXB_WC_Havale::option( 'bank' ),
			);
		}
		foreach ( $banks as $k => $b ) {
			$iban = is_array( $b ) ? self::iban_clean( (string) ( $b['iban'] ?? '' ) ) : '';
			if ( '' === $iban || ! self::iban_valid( $iban ) || self::by_iban( $iban ) ) {
				continue;
			}
			$id = self::save(
				array(
					'kind'       => 'bank',
					'iban'       => $iban,
					'holder'     => (string) ( $b['holder'] ?? '' ),
					'bank'       => (string) ( $b['bank'] ?? '' ),
					'currency'   => preg_match( '/^[A-Z]{3}$/', (string) ( $b['currency'] ?? '' ) ) ? (string) $b['currency'] : $cur,
					'owner_type' => 'site',
					'src'        => 'bank:' . sanitize_key( (string) $k ),
				)
			);
			$added += is_wp_error( $id ) ? 0 : 1;
		}
		if ( class_exists( 'FLXPOS_Accounts' ) ) {
			foreach ( FLXPOS_Accounts::all() as $pid => $p ) {
				if ( self::by_src( 'pos:' . $pid ) ) {
					continue;
				}
				$curs  = array_values( array_filter( (array) ( $p['currencies'] ?? array() ) ) );
				$label = trim( (string) ( $p['label'] ?? '' ) );
				$id    = self::save(
					array(
						'kind'       => 'pos',
						'name'       => '' !== $label ? $label : ucfirst( (string) ( $p['provider'] ?? 'POS' ) ),
						'currency'   => $curs ? strtoupper( (string) $curs[0] ) : $cur,
						'owner_type' => 'site',
						'src'        => 'pos:' . $pid,
						'active'     => empty( $p['enabled'] ) ? 0 : 1,
					)
				);
				$added += is_wp_error( $id ) ? 0 : 1;
			}
		}
		return $added;
	}

	/** Every staff IBAN already entered → an account (migration). */
	public static function sync_users() {
		$ids = get_users(
			array(
				'meta_key'     => 'flx_iban', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
				'meta_compare' => 'EXISTS',
				'fields'       => 'ID',
				'number'       => 2000,
			)
		);
		foreach ( (array) $ids as $uid ) {
			self::sync_user( (int) $uid );
		}
		return count( (array) $ids );
	}
}
