<?php
/**
 * Flux Payment 1.0.0 ledger: one place for every payment of the site, whichever package takes the money.
 *
 * Accounts (FLXPAY_Accounts) with Excel download, template and upload; moves between them (FLXPAY_Moves:
 * income, expense, transfer) with balances; WooCommerce orders (Flux Donate donations included) and refunds
 * are written by FLXPAY_WC. Other packages write with flxpay_record_move(). Receipts (FLXPAY_Receipts) answer
 * flx_dekont_register / flx_dekont_seen; FLXPAY_Match suggests which open order / donation a payment belongs to.
 * Bank statements (FLXPAY_Statement) are uploaded into moves.
 *
 * Rights: flx_ledger_view sees the screen, flx_ledger_manage adds, edits, deletes and uploads. Administrators
 * have both; Flux Roles shows them in its permission table (Director and Accounting get them once).
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

/** The shop's currency, else TRY. */
function flxpay_currency() {
	$c = function_exists( 'get_woocommerce_currency' ) ? strtoupper( (string) get_woocommerce_currency() ) : '';
	if ( ! preg_match( '/^[A-Z]{3}$/', $c ) && function_exists( 'flxb_default_currency' ) ) {
		$c = (string) flxb_default_currency();
	}
	return preg_match( '/^[A-Z]{3}$/', $c ) ? $c : 'TRY';
}

/** Amount with its currency ("1.250,00 ₺"). */
function flxpay_money( $amount, $currency ) {
	$cur = strtoupper( (string) $currency );
	$sym = array(
		'TRY' => '₺',
		'USD' => '$',
		'EUR' => '€',
		'GBP' => '£',
	);
	if ( function_exists( 'get_woocommerce_currency_symbol' ) ) {
		$s = html_entity_decode( (string) get_woocommerce_currency_symbol( $cur ), ENT_QUOTES, 'UTF-8' );
		if ( '' !== $s ) {
			$sym[ $cur ] = $s;
		}
	}
	$n = number_format_i18n( (float) $amount, 2 );
	return isset( $sym[ $cur ] ) ? $n . ' ' . $sym[ $cur ] : $n . ' ' . $cur;
}

/** Y-m-d from Y-m-d, d.m.Y, d/m/Y or an Excel serial day; '' when unreadable. */
function flxpay_date( $v ) {
	$v = trim( (string) $v );
	if ( '' === $v ) {
		return '';
	}
	if ( is_numeric( $v ) && (float) $v > 20000 && (float) $v < 80000 ) {
		return gmdate( 'Y-m-d', (int) round( ( (float) $v - 25569 ) * 86400 ) );
	}
	if ( preg_match( '/^(\d{4})-(\d{1,2})-(\d{1,2})/', $v, $m ) && checkdate( (int) $m[2], (int) $m[3], (int) $m[1] ) ) {
		return sprintf( '%04d-%02d-%02d', $m[1], $m[2], $m[3] );
	}
	if ( preg_match( '#^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$#', $v, $m ) && checkdate( (int) $m[2], (int) $m[1], (int) $m[3] ) ) {
		return sprintf( '%04d-%02d-%02d', $m[3], $m[2], $m[1] );
	}
	return '';
}

/** Lower case without accents (Turkish aware): "İŞ ORTAĞI" and "is ortagi" match. */
function flxpay_fold( $s ) {
	$s = str_replace( array( 'I', 'İ', 'ı' ), array( 'ı', 'i', 'i' ), trim( (string) $s ) );
	$s = remove_accents( mb_strtolower( $s, 'UTF-8' ) );
	return preg_replace( '/\s+/', ' ', $s );
}

final class FLXPAY_Ledger {

	const DB_VERSION = '1.4.0';
	const DB_OPTION  = 'flxpay_db';
	const CAP_VIEW   = 'flx_ledger_view';
	const CAP_MANAGE = 'flx_ledger_manage';

	public static function can_view(): bool {
		return is_user_logged_in() && ( current_user_can( self::CAP_VIEW ) || current_user_can( self::CAP_MANAGE ) || current_user_can( 'manage_options' ) );
	}

	public static function can_manage(): bool {
		return is_user_logged_in() && ( current_user_can( self::CAP_MANAGE ) || current_user_can( 'manage_options' ) );
	}

	public static function maybe_upgrade() {
		$v = (string) get_option( self::DB_OPTION, '' );
		if ( version_compare( $v, self::DB_VERSION, '>=' ) ) {
			return;
		}
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		dbDelta( FLXPAY_Accounts::schema( $wpdb->get_charset_collate() ) );
		dbDelta( FLXPAY_Accounts::owners_schema( $wpdb->get_charset_collate() ) );
		dbDelta( FLXPAY_Moves::schema( $wpdb->get_charset_collate() ) );
		dbDelta( FLXPAY_Receipts::schema( $wpdb->get_charset_collate() ) );
		dbDelta( FLXPAY_Match::schema( $wpdb->get_charset_collate() ) );
		dbDelta( FLXPAY_Slip::schema( $wpdb->get_charset_collate() ) );
		update_option( self::DB_OPTION, self::DB_VERSION, true );
		if ( '' === $v ) {
			self::grant_caps();
			/* The accounts that already exist elsewhere, once (later changes follow through the hooks). */
			add_action(
				'init',
				static function () {
					FLXPAY_Accounts::sync_sources();
					FLXPAY_Accounts::sync_users();
				},
				99
			);
		}
	}

	/** Flux AI: Payment's own switch for AI matching suggestions. */
	public static function ai() {
		if ( ! function_exists( 'flx_ai_plugin' ) ) {
			return;
		}
		flx_ai_plugin(
			'flx-payment',
			array(
				'label'       => 'Flux Payment',
				'prefix'      => 'flxpay',
				'plugin'      => plugin_basename( FLXPOS_FILE ),
				'page'        => 'admin.php?page=flx-payment&tab=match',
				'description' => __( 'Gelen ödemeleri açık bağış ve siparişlerle eşleştirme önerileri.', 'flx-payment' ),
			)
		);
		flx_ai_settings(
			'flx-payment',
			array(
				'match_ai' => array(
					'type'    => 'toggle',
					'label'   => __( 'Yapay zekâ ile eşleştirme önerisi', 'flx-payment' ),
					'help'    => __( 'Kurallar emin olamadığında yapay zekâ adaylar arasından seçer; öneri yine taslaktır, muhasebe onaylar.', 'flx-payment' ),
					'default' => true,
				),
				'model'    => array(
					'type'  => 'model',
					'label' => __( 'Model', 'flx-payment' ),
				),
			)
		);
	}

	/** Director and Accounting (Flux Roles) get the ledger once, the shop manager sees it; the permission table changes it later. */
	private static function grant_caps() {
		foreach ( array( 'administrator', 'flx_yonetici', 'flx_muhasebe', 'shop_manager' ) as $r ) {
			$role = get_role( $r );
			if ( $role ) {
				$role->add_cap( self::CAP_VIEW );
				if ( 'shop_manager' !== $r ) {
					$role->add_cap( self::CAP_MANAGE );
				}
			}
		}
	}

	/** @param array<string,mixed> $groups Flux Roles permission groups. */
	public static function role_catalog( $groups ) {
		$groups          = (array) $groups;
		$groups['odeme'] = array(
			'label'  => __( 'Ödemeler', 'flx-payment' ),
			'plugin' => 'Flux Payment',
			'active' => true,
			'caps'   => array(
				self::CAP_VIEW   => array( 'label' => __( 'Ödemeleri ve hesapları (banka, nakit, POS) bakiyeleriyle görür', 'flx-payment' ), 'new' => true ),
				self::CAP_MANAGE => array( 'label' => __( 'Hesap ve ödeme ekler, düzenler, Excel\'den aktarır', 'flx-payment' ), 'new' => true, 'warn' => true ),
			),
		);
		return $groups;
	}

	public static function role_caps( $caps ) {
		return array_merge( (array) $caps, array( self::CAP_VIEW, self::CAP_MANAGE ) );
	}
}

add_action( 'plugins_loaded', array( 'FLXPAY_Ledger', 'maybe_upgrade' ), 6 );
add_filter( 'flxr_catalog', array( 'FLXPAY_Ledger', 'role_catalog' ) );
add_filter( 'flx_role_caps_supported', array( 'FLXPAY_Ledger', 'role_caps' ) );
add_action( 'added_user_meta', array( 'FLXPAY_Accounts', 'on_user_meta' ), 10, 3 );
add_action( 'updated_user_meta', array( 'FLXPAY_Accounts', 'on_user_meta' ), 10, 3 );
add_action( 'deleted_user_meta', array( 'FLXPAY_Accounts', 'on_user_meta' ), 10, 3 );
foreach ( array( 'woocommerce_bacs_accounts', 'flxpos_accounts', 'woocommerce_flxb_havale_settings' ) as $opt ) {
	add_action( 'update_option_' . $opt, array( 'FLXPAY_Accounts', 'sync_sources_later' ) );
	add_action( 'add_option_' . $opt, array( 'FLXPAY_Accounts', 'sync_sources_later' ) );
}
add_filter( 'flxpay_account_used', array( 'FLXPAY_Moves', 'account_used' ), 10, 2 );
add_action( 'woocommerce_order_status_changed', array( 'FLXPAY_WC', 'status' ), 20, 4 );
add_action( 'woocommerce_order_refunded', array( 'FLXPAY_WC', 'refunded' ), 20, 2 );
add_filter( 'flx_dekont_register', array( 'FLXPAY_Receipts', 'filter_register' ), 20, 2 );
add_filter( 'flx_dekont_seen', array( 'FLXPAY_Receipts', 'filter_seen' ), 20, 2 );
add_action( 'flxpay_move_saved', array( 'FLXPAY_Receipts', 'on_move' ), 10, 2 );
add_action( 'flxpay_move_saved', array( 'FLXPAY_Match', 'on_move' ), 20, 3 );
add_action( 'flxpay_match_run', array( 'FLXPAY_Match', 'run_later' ) );
add_filter( 'flxpay_match_candidates', array( 'FLXPAY_Match', 'order_candidates' ), 5, 3 );
add_action( 'flxpay_match_accepted', array( 'FLXPAY_Match', 'accept_order' ), 5, 2 );
add_action( 'flxpay_account_saved', array( 'FLXPAY_Ledger_Service', 'purge' ) );
add_action( 'flxpay_account_deleted', array( 'FLXPAY_Ledger_Service', 'purge' ) );
add_action( 'flx_ai_register', array( 'FLXPAY_Ledger', 'ai' ) );

/* 3.1.0: the receipt ("makbuz") of a payment (includes/slip). */
foreach ( array( 'woocommerce_payment_complete', 'woocommerce_order_status_processing', 'woocommerce_order_status_completed' ) as $hook ) {
	add_action( $hook, array( 'FLXPAY_Slip', 'on_paid' ), 40 );
}
add_action( 'flxpay_slip_send', array( 'FLXPAY_Slip', 'auto' ) );
add_action( 'woocommerce_thankyou', array( 'FLXPAY_Slip', 'thankyou' ), 20 );
add_filter( 'woocommerce_my_account_my_orders_actions', array( 'FLXPAY_Slip', 'account_action' ), 20, 2 );
add_filter( 'flxi_email_types', array( 'FLXPAY_Slip', 'email_types' ) );
add_action( 'rest_api_init', array( 'FLXPAY_Slip_Box', 'routes' ) );
add_action( 'add_meta_boxes', array( 'FLXPAY_Slip_Box', 'meta_box' ), 30 );
add_action( 'admin_post_flxpay_slip_sample', array( 'FLXPAY_Slip', 'sample' ) );
add_action(
	'woocommerce_before_delete_order',
	static function ( $order_id ) {
		FLXPAY_Slip::forget( 'order', (int) $order_id );
	}
);
add_action(
	'wp_loaded',
	static function () {
		$uri = isset( $_SERVER['REQUEST_URI'] ) ? (string) $_SERVER['REQUEST_URI'] : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- only searched
		if ( isset( $_GET['flxpay_slip'] ) || preg_match( '~/(?:makbuz|payment-receipt)/[a-f0-9]{24}~', $uri ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			FLXPAY_Slip::serve();
		}
	},
	1
);
