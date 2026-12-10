<?php
/**
 * Order received page of a donation order (classic checkout). Replaces WooCommerce's checkout/thankyou.php:
 * the status card (FLXB_WC_Result), then the same hooks WooCommerce fires (transfer panel, certificates,
 * order details table), so other plugins keep working.
 *
 * @var WC_Order $order
 * @package FLX_Donate
 */

defined( 'ABSPATH' ) || exit;
?>
<div class="woocommerce-order flxwb-order">
		<?php do_action( 'woocommerce_before_thankyou', $order->get_id() ); ?>
		<?php
		$flxb_card = FLXB_WC_Result::split( $order );
		if ( '' === $flxb_card ) {
			$flxb_card = FLXB_WC_Result::card( $order );
		}
		if ( '' !== $flxb_card ) {
			remove_action( 'woocommerce_thankyou', 'woocommerce_order_details_table', 10 ); // the card has the lines and the total
		}
		echo $flxb_card; // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in the class
		?>
		<?php do_action( 'woocommerce_thankyou_' . $order->get_payment_method(), $order->get_id() ); ?>
		<?php do_action( 'woocommerce_thankyou', $order->get_id() ); ?>
</div>
