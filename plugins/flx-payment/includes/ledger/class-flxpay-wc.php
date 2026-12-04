<?php
/**
 * WooCommerce → defter. WooCommerce'a dokunmaz; yalnız sipariş durumunu dinler (Flux Donate bağışları da
 * WooCommerce siparişidir):
 *
 * - Ödendi (processing/completed): sipariş tutarı ödemenin girdiği hesaba "gelir" olarak, onaylı yazılır.
 * - Havale bekliyor (on-hold): aynı hareket "bekliyor" olarak yazılır; ödeme onaylanınca onaylıya döner.
 * - İptal / başarısız: hareket iptal edilir.
 * - İade: iade tutarı aynı hesaptan "gider" olarak yazılır.
 *
 * Hesap: kart (Flux POS) → o POS hesabı; Flux Donate havalesi / WooCommerce havalesi → sitenin banka hesabı
 * (aynı para biriminde); kapıda ödeme → sitenin nakit kasası; diğer ödeme yöntemleri → yöntem adına açılan
 * "diğer" hesap. `flxpay_order_account` filtresi hesabı değiştirir.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_WC {

	public static function init() {
		add_action( 'woocommerce_order_status_changed', array( __CLASS__, 'status' ), 20, 4 );
		add_action( 'woocommerce_order_refunded', array( __CLASS__, 'refunded' ), 20, 2 );
	}

	/** @param WC_Order|null $order */
	public static function status( $order_id, $from, $to, $order = null ) {
		unset( $from );
		if ( ! FLXPAY_Moves::ready() || ! function_exists( 'wc_get_order' ) ) {
			return;
		}
		$order = $order instanceof WC_Order ? $order : wc_get_order( $order_id );
		if ( ! $order instanceof WC_Order ) {
			return;
		}
		$uniq = 'wc_order:' . $order->get_id();
		if ( in_array( $to, array( 'cancelled', 'failed' ), true ) ) {
			flxpay_void_move( $uniq );
			return;
		}
		$paid    = in_array( $to, (array) wc_get_is_paid_statuses(), true );
		$waiting = 'on-hold' === $to;
		if ( ! $paid && ! $waiting ) {
			return;
		}
		self::record( $order, $paid ? 'confirmed' : 'pending' );
	}

	/** Siparişi deftere yazar (uniq ile; ikinci kez yazmaz, günceller). */
	public static function record( WC_Order $order, $status ) {
		$total = (float) $order->get_total();
		if ( $total <= 0 ) {
			return 0;
		}
		$old     = FLXPAY_Moves::by_uniq( 'wc_order:' . $order->get_id() );
		$kept    = $old && 'confirmed' === $old['status'];
		$account = $kept ? (int) $old['to_account'] : self::account_for( $order );
		if ( ! $account ) {
			return 0;
		}
		/* A confirmed move (paid, or a bank move merged with this order) keeps its account, amount and date. */
		$total = $kept ? (float) $old['amount'] : $total;
		$name  = trim( $order->get_formatted_billing_full_name() );
		$m     = array(
			'uniq'       => 'wc_order:' . $order->get_id(),
			'kind'       => 'in',
			'status'     => (string) $status,
			'to_account' => $account,
			'amount'     => $total,
			'date'       => $order->get_date_paid() ? $order->get_date_paid()->date( 'Y-m-d' ) : ( $order->get_date_created() ? $order->get_date_created()->date( 'Y-m-d' ) : '' ),
			'bank_ref'   => (string) apply_filters( 'flxpay_order_bank_ref', '', $order ),
			'category'   => (string) apply_filters( 'flxpay_order_category', self::is_donation( $order ) ? __( 'Bağış', 'flx-payment' ) : __( 'Satış', 'flx-payment' ), $order ),
			'party'      => '' !== $name ? $name : (string) $order->get_billing_email(),
			'link_type'  => 'wc_order',
			'link_id'    => $order->get_id(),
			'note'       => (string) $order->get_payment_method_title(),
		);
		if ( $kept ) {
			unset( $m['date'], $m['bank_ref'], $m['party'], $m['note'] );
		}
		$r = flxpay_record_move( $m );
		return is_wp_error( $r ) ? 0 : (int) $r;
	}

	public static function refunded( $order_id, $refund_id ) {
		if ( ! FLXPAY_Moves::ready() || ! function_exists( 'wc_get_order' ) ) {
			return;
		}
		$order  = wc_get_order( $order_id );
		$refund = wc_get_order( $refund_id );
		if ( ! $order instanceof WC_Order || ! $refund instanceof WC_Order_Refund ) {
			return;
		}
		$paid    = FLXPAY_Moves::by_uniq( 'wc_order:' . $order->get_id() );
		$account = $paid ? (int) $paid['to_account'] : self::account_for( $order );
		$amount  = abs( (float) $refund->get_amount() );
		if ( ! $account || $amount <= 0 ) {
			return;
		}
		flxpay_record_move(
			array(
				'uniq'         => 'wc_refund:' . $refund->get_id(),
				'kind'         => 'out',
				'from_account' => $account,
				'amount'       => $amount,
				'date'         => $refund->get_date_created() ? $refund->get_date_created()->date( 'Y-m-d' ) : '',
				'category'     => __( 'İade', 'flx-payment' ),
				'party'        => trim( $order->get_formatted_billing_full_name() ),
				'link_type'    => 'wc_order',
				'link_id'      => $order->get_id(),
				'note'         => (string) $refund->get_reason(),
			)
		);
	}

	/** Flux Donate bağışı mı (yalnız bağış satırları). */
	public static function is_donation( WC_Order $order ) {
		return class_exists( 'FLXB_WC_Cart' ) && method_exists( 'FLXB_WC_Cart', 'order_is_donation_only' ) && FLXB_WC_Cart::order_is_donation_only( $order );
	}

	/** Siparişin parasının girdiği hesap. */
	public static function account_for( WC_Order $order ) {
		$method = (string) $order->get_payment_method();
		$cur    = strtoupper( (string) $order->get_currency() );
		$id     = 0;
		if ( 0 === strpos( $method, 'flxpos' ) && class_exists( 'FLXPOS_Txn' ) ) {
			$txn = FLXPOS_Txn::paid_for_order( $order->get_id() );
			$pos = $txn ? FLXPAY_Accounts::by_src( 'pos:' . $txn['account'] ) : null;
			if ( ! $pos && $txn && class_exists( 'FLXPOS_Accounts' ) ) {
				FLXPAY_Accounts::sync_sources();
				$pos = FLXPAY_Accounts::by_src( 'pos:' . $txn['account'] );
			}
			$id = $pos ? (int) $pos['id'] : 0;
		} elseif ( in_array( $method, array( 'flxb_havale', 'bacs' ), true ) ) {
			$a  = 'flxb_havale' === $method ? FLXPAY_Accounts::by_src( 'bank:havale' ) : null;
			$a  = $a && $cur === $a['currency'] ? $a : FLXPAY_Accounts::find_one( array( 'kind' => 'bank', 'owner_type' => 'site', 'currency' => $cur, 'active' => 1 ) );
			$id = $a ? (int) $a['id'] : 0;
		} elseif ( 'cod' === $method ) {
			$id = FLXPAY_Accounts::cash_of( 'site', 0, $cur );
		}
		if ( ! $id && '' !== $method ) {
			$src = 'gw:' . sanitize_key( $method ) . ':' . strtolower( $cur );
			$a   = FLXPAY_Accounts::by_src( $src );
			if ( ! $a ) {
				$made = FLXPAY_Accounts::save(
					array(
						'kind'       => 'other',
						'name'       => trim( wp_strip_all_tags( (string) $order->get_payment_method_title() ) . ' ' . $cur ),
						'currency'   => $cur,
						'owner_type' => 'site',
						'src'        => $src,
					)
				);
				$a = is_wp_error( $made ) ? null : FLXPAY_Accounts::get( (int) $made );
			}
			$id = $a ? (int) $a['id'] : 0;
		}
		return (int) apply_filters( 'flxpay_order_account', $id, $order );
	}
}
