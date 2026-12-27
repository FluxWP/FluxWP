<?php
/**
 * 3.1.0: a WooCommerce order as the subject of a receipt (FLXPAY_Slip). Flux Donate starts from this and puts the
 * donation's own titles and names in (flxpay_slip_subject).
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Slip_Order {

	/** @return array<string,mixed> */
	public static function subject( WC_Order $order ): array {
		$rows = array();
		foreach ( $order->get_items() as $id => $item ) {
			if ( $item instanceof WC_Order_Item_Product ) {
				$n                 = max( 1, (int) $item->get_quantity() );
				$amount            = (float) $order->get_line_total( $item, true );
				$rows[ 'i' . $id ] = self::row( (string) $item->get_name(), $amount, $n );
			}
		}
		foreach ( $order->get_fees() as $fee ) {
			$rows[] = self::row( (string) $fee->get_name(), (float) $fee->get_total() + (float) $fee->get_total_tax() );
		}
		$ship = (float) $order->get_shipping_total() + (float) $order->get_shipping_tax();
		if ( $ship > 0 ) {
			$rows[] = self::row( (string) $order->get_shipping_method(), $ship );
		}
		$back = (float) $order->get_total_refunded();
		if ( $back > 0 ) {
			$rows[] = self::row( __( 'İade edilen', 'flx-payment' ), -$back );
		}
		$name    = trim( $order->get_billing_first_name() . ' ' . $order->get_billing_last_name() );
		$company = trim( (string) $order->get_billing_company() );
		$when    = $order->get_date_paid() ?? $order->get_date_created();
		$total   = (float) $order->get_total() - $back;
		$phone   = (string) $order->get_billing_phone();
		return array(
			'state'    => $order->has_status( 'refunded' ) || ( $back > 0 && $total <= 0.004 ) ? 'refunded' : ( $order->is_paid() ? 'paid' : 'unpaid' ),
			'donor'    => '' !== $name ? $name : $company,
			'under'    => '' !== $name && '' !== $company ? array( $company ) : array(),
			'date'     => $when ? flx_date( $when->getTimestamp() ) : '',
			'method'   => wp_strip_all_tags( (string) $order->get_payment_method_title() ),
			'ref'      => (string) $order->get_order_number(),
			'rows'     => $rows,
			'total'    => $total,
			'currency' => (string) $order->get_currency(),
			'contact'  => array(
				'name'  => $name,
				'phone' => '' !== $phone ? (string) flx_phone_normalize( $phone, strtolower( $order->get_billing_country() ? $order->get_billing_country() : 'tr' ) ) : '',
				'email' => (string) $order->get_billing_email(),
			),
			'order_id' => $order->get_id(),
		);
	}

	/** @return array{title:string,count:int,unit:float,amount:float,names:list<string>} */
	public static function row( string $title, float $amount, int $count = 0 ): array {
		return array(
			'title'  => wp_strip_all_tags( $title ),
			'count'  => $count,
			'unit'   => $count > 0 ? $amount / $count : 0.0,
			'amount' => $amount,
			'names'  => array(),
		);
	}
}
