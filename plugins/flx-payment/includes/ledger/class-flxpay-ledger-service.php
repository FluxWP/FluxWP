<?php
/**
 * Payments screen › Accounts (GraphQL, includes/graphql/ledger.php): the list with everything the form needs,
 * save, delete, the Excel file and the Excel upload. Reading needs flx_ledger_view; writing flx_ledger_manage.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Ledger_Service {

	const CACHE_TAG = 'flx-payment:accounts';

	public static function init() {
		add_action( 'flxpay_account_saved', array( __CLASS__, 'purge' ) );
		add_action( 'flxpay_account_deleted', array( __CLASS__, 'purge' ) );
	}

	public static function purge() {
		if ( function_exists( 'flx_gql_purge' ) ) {
			flx_gql_purge( array( self::CACHE_TAG ) );
		}
	}

	/** A service error becomes a form error (shown next to the form), not a crash. */
	private static function input_error( $r ) {
		if ( $r instanceof WP_Error ) {
			$data = $r->get_error_data();
			return new WP_Error( $r->get_error_code(), $r->get_error_message(), array_merge( is_array( $data ) ? $data : array(), array( 'graphql_code' => 'INVALID_INPUT' ) ) );
		}
		return $r;
	}

	/** @return array<int,array{value:string,label:string}> */
	private static function options( array $map ) {
		$out = array();
		foreach ( $map as $v => $l ) {
			$out[] = array(
				'value' => (string) $v,
				'label' => (string) $l,
			);
		}
		return $out;
	}

	/** Where an account came from, as people read it; empty when it was added here. */
	private static function source( array $a ) {
		$src = (string) $a['src'];
		if ( 0 === strpos( $src, 'pos:' ) ) {
			return __( 'Sanal POS ayarlarından', 'flx-payment' );
		}
		if ( 0 === strpos( $src, 'bank:' ) ) {
			return __( 'WooCommerce havale hesaplarından', 'flx-payment' );
		}
		if ( 0 === strpos( $src, 'user:' ) ) {
			return __( 'Personel bilgilerinden (IBAN)', 'flx-payment' );
		}
		return '';
	}

	/** One account for the screen. */
	public static function row( array $a ) {
		$kinds  = FLXPAY_Accounts::kinds();
		$owners = FLXPAY_Accounts::owner_types();
		return array(
			'databaseId'     => (int) $a['id'],
			'kind'           => (string) $a['kind'],
			'kindLabel'      => (string) ( $kinds[ $a['kind'] ] ?? $a['kind'] ),
			'name'           => (string) $a['name'],
			'currency'       => (string) $a['currency'],
			'iban'           => (string) $a['iban'],
			'ibanDisplay'    => '' !== (string) $a['iban'] ? FLXPAY_Accounts::iban_display( (string) $a['iban'] ) : '',
			'bank'           => (string) $a['bank'],
			'holder'         => (string) $a['holder'],
			'ownerType'      => (string) $a['owner_type'],
			'ownerTypeLabel' => (string) ( $owners[ $a['owner_type'] ] ?? $a['owner_type'] ),
			'ownerId'        => (int) $a['owner_id'],
			'ownerName'      => FLXPAY_Accounts::owner_name( $a ),
			'opening'        => 0.0 !== (float) $a['opening'] ? rtrim( rtrim( number_format( (float) $a['opening'], 4, '.', '' ), '0' ), '.' ) : '',
			'openingLabel'   => FLXPAY_Accounts::money( (float) $a['opening'], (string) $a['currency'] ),
			'openingAt'      => (string) $a['opening_at'],
			'active'         => (bool) (int) $a['active'],
			'note'           => (string) $a['note'],
			'source'         => self::source( $a ),
		);
	}

	/** Staff to choose as owners: users with a Flux role, shop managers and administrators. */
	private static function users() {
		$roles = array( 'administrator', 'shop_manager', 'flx_yonetici', 'flx_idareci', 'flx_mesul', 'flx_muhasebe', 'flx_personel', 'flx_is_ortagi' );
		if ( function_exists( 'flxr_roles' ) ) {
			$roles = array_values( array_unique( array_merge( $roles, array_keys( (array) flxr_roles() ) ) ) );
		}
		$out = array();
		foreach ( get_users(
			array(
				'role__in' => $roles,
				'fields'   => array( 'ID', 'display_name', 'user_email' ),
				'orderby'  => 'display_name',
				'number'   => 1000,
			)
		) as $u ) {
			$out[ (int) $u->ID ] = (string) $u->display_name;
		}
		return $out;
	}

	/** Organizations and partners (Flux Donate). */
	private static function partners() {
		$out = array();
		if ( class_exists( 'FLXB_Partners' ) ) {
			foreach ( FLXB_Partners::all() as $id => $p ) {
				$out[ (int) $id ] = (string) $p['name'];
			}
		}
		return $out;
	}

	/**
	 * The Accounts tab: every account and the choices of the form.
	 *
	 * @return array<string,mixed>
	 */
	public static function screen(): array {
		$items = array();
		foreach ( FLXPAY_Accounts::all() as $a ) {
			$items[] = self::row( $a );
		}
		return array(
			'canManage'   => FLXPAY_Ledger::can_manage(),
			'canPartners' => class_exists( 'FLXB_Partners' ),
			'canPos'      => current_user_can( 'manage_woocommerce' ) || current_user_can( 'manage_options' ),
			'kinds'       => self::options( FLXPAY_Accounts::active_kinds() ),
			'kindDefs'    => self::kind_defs(),
			'ownerTypes'  => self::options( class_exists( 'FLXB_Partners' ) ? FLXPAY_Accounts::owner_types() : array_diff_key( FLXPAY_Accounts::owner_types(), array( 'partner' => 1 ) ) ),
			'currencies'  => FLXPAY_Accounts::currencies(),
			'users'       => self::options( self::users() ),
			'partners'    => self::options( self::partners() ),
			'items'       => $items,
		);
	}

	/** @return array<int,array<string,mixed>> Every kind for the Account types editor. */
	public static function kind_defs() {
		$used = array();
		foreach ( FLXPAY_Accounts::all() as $a ) {
			$used[ $a['kind'] ] = ( $used[ $a['kind'] ] ?? 0 ) + 1;
		}
		$out = array();
		foreach ( FLXPAY_Accounts::kind_defs() as $key => $d ) {
			$out[] = array(
				'key'       => (string) $key,
				'label'     => (string) $d['label'],
				'unit'      => (string) $d['unit'],
				'unitLabel' => (string) $d['unit_label'],
				'iban'      => (bool) $d['iban'],
				'active'    => (bool) $d['active'],
				'builtin'   => (bool) $d['builtin'],
				'accounts'  => (int) ( $used[ $key ] ?? 0 ),
			);
		}
		return $out;
	}

	/**
	 * @param array<int,mixed> $list Kinds of the editor.
	 * @return array{message:string}|WP_Error
	 */
	public static function save_kinds( array $list ) {
		$rows = array();
		foreach ( $list as $k ) {
			$k      = is_array( $k ) ? $k : array();
			$rows[] = array(
				'key'        => (string) ( $k['key'] ?? '' ),
				'label'      => (string) ( $k['label'] ?? '' ),
				'unit'       => (string) ( $k['unit'] ?? '' ),
				'unit_label' => (string) ( $k['unitLabel'] ?? '' ),
				'iban'       => ! empty( $k['iban'] ),
				'active'     => ! empty( $k['active'] ),
			);
		}
		$r = FLXPAY_Accounts::save_kinds( $rows );
		return is_wp_error( $r ) ? self::input_error( $r ) : array( 'message' => __( 'Hesap türleri kaydedildi.', 'flx-payment' ) );
	}

	/**
	 * @param array<mixed> $in Screen input.
	 * @return array{message:string,databaseId:int}|WP_Error
	 */
	public static function save( array $in ) {
		$id  = max( 0, (int) ( $in['id'] ?? 0 ) );
		$res = FLXPAY_Accounts::save(
			array(
				'kind'       => (string) ( $in['kind'] ?? 'bank' ),
				'name'       => (string) ( $in['name'] ?? '' ),
				'currency'   => (string) ( $in['currency'] ?? '' ),
				'iban'       => (string) ( $in['iban'] ?? '' ),
				'bank'       => (string) ( $in['bank'] ?? '' ),
				'holder'     => (string) ( $in['holder'] ?? '' ),
				'owner_type' => (string) ( $in['ownerType'] ?? 'site' ),
				'owner_id'   => (int) ( $in['ownerId'] ?? 0 ),
				'opening'    => (string) ( $in['opening'] ?? '' ),
				'opening_at' => (string) ( $in['openingAt'] ?? '' ),
				'active'     => ! empty( $in['active'] ),
				'note'       => (string) ( $in['note'] ?? '' ),
			),
			$id
		);
		if ( is_wp_error( $res ) ) {
			return self::input_error( $res );
		}
		return array(
			'message'    => $id ? __( 'Hesap kaydedildi.', 'flx-payment' ) : __( 'Hesap eklendi.', 'flx-payment' ),
			'databaseId' => (int) $res,
		);
	}

	/** @return array{message:string}|WP_Error */
	public static function delete( $id ) {
		$r = FLXPAY_Accounts::delete( (int) $id );
		if ( is_wp_error( $r ) ) {
			return self::input_error( $r );
		}
		return array( 'message' => 'archived' === $r ? __( 'Hesapta ödemeler olduğu için silinmedi, pasife alındı.', 'flx-payment' ) : __( 'Hesap silindi.', 'flx-payment' ) );
	}

	/** @return array{filename:string,data:string}|WP_Error */
	public static function sheet( $template ) {
		return FLXPAY_Accounts_Import::sheet( (bool) $template );
	}

	/**
	 * @return array<string,mixed>|WP_Error
	 */
	public static function import( $file, $name, $apply ) {
		$bytes = base64_decode( (string) $file, true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
		if ( false === $bytes || '' === $bytes ) {
			return self::input_error( new WP_Error( 'flxpay_import', __( 'Dosya okunamadı.', 'flx-payment' ) ) );
		}
		if ( strlen( $bytes ) > 5 * MB_IN_BYTES ) {
			return self::input_error( new WP_Error( 'flxpay_import', __( 'Dosya 5 MB\'tan büyük.', 'flx-payment' ) ) );
		}
		$r = FLXPAY_Accounts_Import::run( $bytes, (string) $name, (bool) $apply );
		if ( is_wp_error( $r ) ) {
			return self::input_error( $r );
		}
		return array(
			'applied' => (bool) $r['applied'],
			'created' => (int) $r['counts']['new'],
			'updated' => (int) $r['counts']['update'],
			'same'    => (int) $r['counts']['same'],
			'failed'  => (int) $r['counts']['error'],
			'rows'    => $r['rows'],
		);
	}
}
