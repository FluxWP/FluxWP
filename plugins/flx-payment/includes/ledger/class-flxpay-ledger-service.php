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
			return new WP_Error( $r->get_error_code(), $r->get_error_message(), array_merge( array( 'graphql_code' => 'INVALID_INPUT' ), is_array( $data ) ? $data : array() ) );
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
		if ( 0 === strpos( $src, 'gw:' ) ) {
			return __( 'WooCommerce ödeme yönteminden', 'flx-payment' );
		}
		if ( 0 === strpos( $src, 'user:' ) ) {
			return __( 'Personel bilgilerinden (IBAN)', 'flx-payment' );
		}
		return '';
	}

	/**
	 * One account for the screen.
	 *
	 * @param array<string,mixed>           $a   Account.
	 * @param array{balance:float,pending:float}|null $bal Balance (FLXPAY_Moves::balances()).
	 */
	public static function row( array $a, $bal = null ) {
		$bal = is_array( $bal ) ? $bal : array(
			'balance' => (float) $a['opening'],
			'pending' => 0.0,
		);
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
			'balance'        => round( (float) $bal['balance'], 4 ),
			'balanceLabel'   => FLXPAY_Accounts::money( (float) $bal['balance'], (string) $a['currency'] ),
			'pendingLabel'   => 0.0 !== round( (float) $bal['pending'], 4 ) ? FLXPAY_Accounts::money( (float) $bal['pending'], (string) $a['currency'] ) : '',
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
		$bal   = FLXPAY_Moves::balances();
		foreach ( FLXPAY_Accounts::all() as $id => $a ) {
			$items[] = self::row( $a, $bal[ (int) $id ] ?? null );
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
			'categories'  => FLXPAY_Moves::categories(),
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
				'active'     => isset( $in['active'] ) ? ! empty( $in['active'] ) : true,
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

	/* ---------- Moves ---------- */

	/**
	 * One move for the screen.
	 *
	 * @param array<string,mixed>                    $m    Move row.
	 * @param array<int,array<string,mixed>>         $accs Accounts by id.
	 * @return array<string,mixed>
	 */
	public static function move_row( array $m, array $accs ) {
		$kinds    = FLXPAY_Moves::kind_labels();
		$statuses = FLXPAY_Moves::status_labels();
		$links    = FLXPAY_Moves::link_labels();
		$name     = static fn( $id ) => isset( $accs[ (int) $id ] ) ? (string) $accs[ (int) $id ]['name'] : '';
		$url      = '';
		$label    = '';
		if ( 'wc_order' === $m['link_type'] && (int) $m['link_id'] ) {
			/* translators: %d: order number */
			$label = sprintf( __( 'Sipariş #%d', 'flx-payment' ), (int) $m['link_id'] );
			$order = function_exists( 'wc_get_order' ) ? wc_get_order( (int) $m['link_id'] ) : null;
			$url   = $order && current_user_can( 'edit_shop_orders' ) ? (string) $order->get_edit_order_url() : '';
		} elseif ( '' !== (string) $m['link_type'] ) {
			$label = ( $links[ $m['link_type'] ] ?? (string) $m['link_type'] ) . ( (int) $m['link_id'] ? ' #' . (int) $m['link_id'] : '' );
		}
		$by = (int) $m['created_by'] ? get_userdata( (int) $m['created_by'] ) : null;
		return array(
			'databaseId'    => (int) $m['id'],
			'ref'           => (string) $m['ref'],
			'kind'          => (string) $m['kind'],
			'kindLabel'     => (string) ( $kinds[ $m['kind'] ] ?? $m['kind'] ),
			'status'        => (string) $m['status'],
			'statusLabel'   => (string) ( $statuses[ $m['status'] ] ?? $m['status'] ),
			'fromAccount'   => (int) $m['from_account'],
			'fromName'      => $name( $m['from_account'] ),
			'toAccount'     => (int) $m['to_account'],
			'toName'        => $name( $m['to_account'] ),
			'amount'        => rtrim( rtrim( number_format( (float) $m['amount'], 4, '.', '' ), '0' ), '.' ),
			'amountLabel'   => FLXPAY_Accounts::money( (float) $m['amount'], (string) $m['currency'] ),
			'toAmount'      => rtrim( rtrim( number_format( (float) $m['to_amount'], 4, '.', '' ), '0' ), '.' ),
			'toAmountLabel' => (string) $m['to_currency'] !== (string) $m['currency'] ? FLXPAY_Accounts::money( (float) $m['to_amount'], (string) $m['to_currency'] ) : '',
			'currency'      => (string) $m['currency'],
			'date'          => (string) $m['happened_at'],
			'bankRef'       => (string) $m['bank_ref'],
			'category'      => (string) $m['category'],
			'party'         => (string) $m['party'],
			'linkLabel'     => $label,
			'linkUrl'       => $url,
			'handover'      => (bool) (int) $m['handover'],
			'note'          => (string) $m['note'],
			'auto'          => '' !== (string) $m['uniq'],
			'createdBy'     => $by ? (string) $by->display_name : '',
		);
	}

	/**
	 * Moves tab: a page of moves.
	 *
	 * @param array<string,mixed> $f account, kind, status, search, from, to, page.
	 * @return array<string,mixed>
	 */
	public static function moves( array $f ): array {
		$per  = 30;
		$page = max( 1, (int) ( $f['page'] ?? 1 ) );
		$q    = FLXPAY_Moves::query(
			array(
				'account' => (int) ( $f['account'] ?? 0 ),
				'kind'    => (string) ( $f['kind'] ?? '' ),
				'status'  => (string) ( $f['status'] ?? '' ),
				's'       => (string) ( $f['search'] ?? '' ),
				'from'    => (string) ( $f['from'] ?? '' ),
				'to'      => (string) ( $f['to'] ?? '' ),
				'page'    => $page,
				'per'     => $per,
			)
		);
		$accs  = FLXPAY_Accounts::all();
		$nodes = array();
		foreach ( $q['rows'] as $m ) {
			$nodes[] = self::move_row( $m, $accs );
		}
		return array(
			'nodes' => $nodes,
			'total' => $q['total'],
			'page'  => $page,
			'pages' => max( 1, (int) ceil( $q['total'] / $per ) ),
		);
	}

	/**
	 * @param array<mixed> $in Screen input.
	 * @return array{message:string,databaseId:int,ref:string}|WP_Error
	 */
	public static function save_move( array $in ) {
		$id  = max( 0, (int) ( $in['id'] ?? 0 ) );
		$old = $id ? FLXPAY_Moves::get( $id ) : null;
		$d   = array(
			'kind'         => (string) ( $in['kind'] ?? 'in' ),
			'status'       => ! empty( $in['pending'] ) ? 'pending' : 'confirmed',
			'from_account' => (int) ( $in['fromAccount'] ?? 0 ),
			'to_account'   => (int) ( $in['toAccount'] ?? 0 ),
			'amount'       => (string) ( $in['amount'] ?? '' ),
			'to_amount'    => (string) ( $in['toAmount'] ?? '' ),
			'date'         => (string) ( $in['date'] ?? '' ),
			'bank_ref'     => (string) ( $in['bankRef'] ?? '' ),
			'category'     => (string) ( $in['category'] ?? '' ),
			'party'        => (string) ( $in['party'] ?? '' ),
			'note'         => (string) ( $in['note'] ?? '' ),
		);
		if ( $old && '' !== (string) $old['uniq'] ) {
			/* A move another package wrote (an order, a refund): only its description changes here. */
			$d = array_intersect_key( $d, array_flip( array( 'bank_ref', 'category', 'party', 'note' ) ) );
		}
		if ( $old && 'void' === $old['status'] ) {
			return self::input_error( new WP_Error( 'flxpay_move', __( 'İptal edilmiş hareket değiştirilemez.', 'flx-payment' ) ) );
		}
		$r = FLXPAY_Moves::save( $d, $id );
		if ( is_wp_error( $r ) ) {
			return self::input_error( $r );
		}
		$m = FLXPAY_Moves::get( (int) $r );
		return array(
			'message'    => $id ? __( 'Hareket kaydedildi.', 'flx-payment' ) : sprintf( /* translators: %s: move reference */ __( 'Hareket eklendi: %s', 'flx-payment' ), (string) ( $m['ref'] ?? '' ) ),
			'databaseId' => (int) $r,
			'ref'        => (string) ( $m['ref'] ?? '' ),
		);
	}

	/** @return array{message:string}|WP_Error */
	public static function void_move( $id ) {
		$r = FLXPAY_Moves::void( (int) $id );
		return is_wp_error( $r ) ? self::input_error( $r ) : array( 'message' => __( 'Hareket iptal edildi.', 'flx-payment' ) );
	}
}
