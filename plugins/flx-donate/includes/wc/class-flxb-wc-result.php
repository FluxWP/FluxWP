<?php
/**
 * 2.49.0: the page after payment (order received) for a donation order, in one place and in the
 * site theme's colours: a status card (paid / waiting for the bank / failed / cancelled / refunded)
 * with the donation lines and the total taken from the ORDER itself (its own currency, never the
 * visitor's cookie), plus the buttons that make sense for that state. The classic thank-you
 * template and the block "order confirmation status" both use it; the transfer panel, certificate
 * cards and every other `woocommerce_thankyou*` hook keep working under it.
 *
 * Orders that are not donations are left to WooCommerce.
 *
 * @package FLX_Donate
 */

defined( 'ABSPATH' ) || exit;

final class FLXB_WC_Result {

	public static function init() {
		add_filter( 'woocommerce_locate_template', array( __CLASS__, 'locate' ), 20, 2 );
		add_filter( 'render_block_woocommerce/order-confirmation-status', array( __CLASS__, 'block' ), 5 );
		/* The card already shows the number, date, method, lines and total: leave out WooCommerce's second copy. */
		add_filter( 'render_block_woocommerce/order-confirmation-summary', array( __CLASS__, 'block_dup' ), 5 );
		add_filter( 'render_block_woocommerce/order-confirmation-totals', array( __CLASS__, 'block_dup' ), 5 );
		add_filter( 'render_block_woocommerce/order-confirmation-totals-wrapper', array( __CLASS__, 'block_dup' ), 5 );
		/* 2.68.0: the billing / shipping address now sits inside the card as "Donor". */
		add_filter( 'render_block_woocommerce/order-confirmation-billing-address', array( __CLASS__, 'block_dup' ), 5 );
		add_filter( 'render_block_woocommerce/order-confirmation-shipping-address', array( __CLASS__, 'block_dup' ), 5 );
		add_filter( 'render_block_woocommerce/order-confirmation-billing-wrapper', array( __CLASS__, 'block_dup' ), 5 );
		add_filter( 'render_block_woocommerce/order-confirmation-shipping-wrapper', array( __CLASS__, 'block_dup' ), 5 );
	}

	/** Donation order of the order-received page being drawn (key checked), or null. */
	public static function current_order() {
		if ( ! function_exists( 'is_order_received_page' ) || ! is_order_received_page() ) {
			return null;
		}
		$order = wc_get_order( absint( get_query_var( 'order-received' ) ) );
		$key   = isset( $_GET['key'] ) ? sanitize_text_field( wp_unslash( $_GET['key'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		if ( ! $order || ! hash_equals( (string) $order->get_order_key(), $key ) || ! FLXB_WC_Cart::order_lines( $order ) ) {
			return null;
		}
		return $order;
	}

	/** Card state of an order: paid | waiting | failed | cancelled | refunded | transfer | other. */
	public static function state( WC_Order $order ) {
		if ( $order->has_status( 'failed' ) ) {
			return 'failed';
		}
		if ( $order->has_status( 'cancelled' ) ) {
			return 'cancelled';
		}
		if ( $order->has_status( 'refunded' ) ) {
			return 'refunded';
		}
		if ( FLXB_WC_Havale::awaiting( $order ) ) {
			return 'transfer';
		}
		if ( $order->has_status( array( 'processing', 'completed' ) ) ) {
			return 'paid';
		}
		if ( $order->has_status( array( 'pending', 'on-hold' ) ) ) {
			return 'waiting';
		}
		return 'other';
	}

	/** Money of this order in ITS currency. */
	public static function money( $amount, WC_Order $order ) {
		return wc_price( (float) $amount, array( 'currency' => $order->get_currency() ) );
	}

	/**
	 * The status card.
	 *
	 * @param bool $split  Beside the transfer panel.
	 * @param bool $public 3.2.0: on the payment link: without the donor's contact details and the account button.
	 */
	public static function card( WC_Order $order, $split = false, $public = false ) {
		$st = self::state( $order );
		if ( 'other' === $st || ( 'transfer' === $st && ! $split ) ) {
			return '';
		}
		FLXB_WC_Form::enqueue();
		$copy = array(
			'paid'      => array( 'check', 'ok', __( 'Thank you for your donation', 'flx-donate' ), __( 'Your payment has been received.', 'flx-donate' ) ),
			'waiting'   => array( 'clock', 'info', __( 'We are waiting for the payment result', 'flx-donate' ), __( 'If you have completed the payment it will appear here in a few minutes. You can refresh this page.', 'flx-donate' ) ),
			'failed'    => array( 'x', 'err', __( 'The payment could not be completed', 'flx-donate' ), __( 'Your donation was not completed. You can try again or use another card. If an amount was taken from your card, please write to us.', 'flx-donate' ) ),
			'cancelled' => array( 'x', 'info', __( 'This donation was cancelled', 'flx-donate' ), __( 'No payment was taken. You can make a new donation at any time.', 'flx-donate' ) ),
			'transfer'  => array( 'bank', 'warn', __( 'Your order is received', 'flx-donate' ), __( 'Complete your donation by bank transfer with the details in the transfer panel. We confirm it as soon as the payment arrives.', 'flx-donate' ) ),
			'refunded'  => array( 'repeat', 'info', __( 'This donation was refunded', 'flx-donate' ), __( 'The amount is on its way back to your card or account.', 'flx-donate' ) ),
		);
		list( $icon, $tone, $title, $lead ) = $copy[ $st ];

		$lines = '';
		foreach ( $order->get_items() as $item ) {
			if ( ! $item instanceof WC_Order_Item_Product ) {
				continue;
			}
			$l    = FLXB_WC_Cart::item_line( $item );
			$name = $l ? FLXB_WC_Cart::line_title( $l, (int) $item->get_quantity() ) : $item->get_name();
			$meta = '';
			if ( $l ) {
				$sum = FLXB_WC_Cart::summary( $l, (int) $item->get_quantity() );
				$q   = reset( $sum );
				if ( false !== $q && '' !== (string) $q ) {
					$meta = '<small>' . esc_html( (string) $q ) . '</small>';
				}
			}
			$lines .= '<li><span class="flxwb-result__what">' . esc_html( wp_strip_all_tags( (string) $name ) ) . $meta . '</span><strong>' . wp_kses_post( self::money( $order->get_line_total( $item, true ), $order ) ) . '</strong></li>';
		}
		foreach ( $order->get_fees() as $fee ) {
			$lines .= '<li><span class="flxwb-result__what">' . esc_html( $fee->get_name() ) . '</span><strong>' . wp_kses_post( self::money( (float) $fee->get_total() + (float) $fee->get_total_tax(), $order ) ) . '</strong></li>';
		}

		$when = $order->get_date_created();
		$facts = array(
			__( 'Donation no.', 'flx-donate' ) => (string) $order->get_order_number(),
			__( 'Date', 'flx-donate' )         => $when ? wc_format_datetime( $when ) : '',
			__( 'Payment', 'flx-donate' )      => (string) $order->get_payment_method_title(),
		);

		$donor = trim( (string) preg_replace( '#\s*<br\s*/?>\s*#i', ' · ', (string) $order->get_formatted_billing_address() ) );
		$donor = $public ? '' : trim( wp_strip_all_tags( $donor ), ' ·' );

		$acts = '';
		if ( 'failed' === $st || ( 'waiting' === $st && $order->has_status( 'pending' ) && $order->needs_payment() ) ) {
			$acts .= '<a class="flxwb-btn flxwb-btn--primary" href="' . esc_url( $order->get_checkout_payment_url() ) . '">' . esc_html__( 'Try again', 'flx-donate' ) . '</a>';
		}
		if ( 'cancelled' === $st || 'failed' === $st ) {
			$acts .= '<a class="flxwb-btn' . ( 'cancelled' === $st ? ' flxwb-btn--primary' : '' ) . '" href="' . esc_url( home_url( '/' ) ) . '">' . esc_html__( 'Make a new donation', 'flx-donate' ) . '</a>';
		}
		if ( 'paid' === $st ) {
			$acts .= FLXB_Slip::buttons( $order ); // 3.4.0
		}
		if ( ! $public && is_user_logged_in() ) {
			$acts .= '<a class="flxwb-btn" href="' . esc_url( wc_get_page_permalink( 'myaccount' ) ) . '">' . esc_html__( 'My account', 'flx-donate' ) . '</a>';
		}

		ob_start();
		?>
<section class="flxwb-result<?php echo $split ? ' flxwb-result--split' : ''; ?> flxwb-result--<?php echo esc_attr( $st ); ?> flxwb-result--<?php echo esc_attr( $tone ); ?>" aria-live="polite">
	<header class="flxwb-result__head">
		<span class="flxwb-result__icon"><?php echo FLXB_WC::icon( $icon ); // phpcs:ignore WordPress.Security.EscapeOutput ?></span>
		<div>
			<h2 class="flxwb-result__title"><?php echo esc_html( $title ); ?></h2>
			<p class="flxwb-result__lead"><?php echo esc_html( $lead ); ?></p>
		</div>
	</header>
	<?php if ( '' !== $lines ) : ?>
	<ul class="flxwb-result__lines"><?php echo $lines; // phpcs:ignore WordPress.Security.EscapeOutput -- built above, escaped ?>
		<li class="flxwb-result__total"><span><?php esc_html_e( 'Total', 'flx-donate' ); ?></span><strong><?php echo wp_kses_post( self::money( $order->get_total(), $order ) ); ?></strong></li>
	</ul>
	<?php endif; ?>
	<dl class="flxwb-result__facts">
		<?php foreach ( $facts as $k => $v ) : ?>
			<?php if ( '' !== $v ) : ?>
		<div><dt><?php echo esc_html( $k ); ?></dt><dd><?php echo esc_html( $v ); ?></dd></div>
			<?php endif; ?>
		<?php endforeach; ?>
	</dl>
	<?php if ( '' !== $donor ) : ?>
	<p class="flxwb-result__donor"><span><?php esc_html_e( 'Donor', 'flx-donate' ); ?></span><?php echo esc_html( $donor ); ?></p>
	<?php endif; ?>
	<?php if ( '' !== $acts ) : ?>
	<p class="flxwb-result__acts"><?php echo $acts; // phpcs:ignore WordPress.Security.EscapeOutput -- built above, escaped ?></p>
	<?php endif; ?>
</section>
		<?php
		return (string) ob_get_clean();
	}

	/**
	 * Transfer state, wide screens: the thank-you card on the left and the transfer panel on the
	 * right (it scrolls on its own); one column on small screens. Empty for any other state.
	 */
	public static function split( WC_Order $order, $public = false ) {
		if ( 'transfer' !== self::state( $order ) ) {
			return '';
		}
		$GLOBALS['flxb_ty_done'] = true; // the panel is drawn here, not again by the thank-you hooks
		return '<div class="flxwb-ty"><div class="flxwb-ty__main">' . self::card( $order, true, $public ) . '</div><aside class="flxwb-ty__side" aria-label="' . esc_attr__( 'Bank transfer details', 'flx-donate' ) . '">' . FLXB_WC_Havale::panel( $order, 'split' ) . '</aside></div>';
	}

	/** Block page: the card instead of WooCommerce's status block (transfer / other states keep it). */
	public static function block( $html ) {
		$order = self::current_order();
		if ( ! $order ) {
			return $html;
		}
		$split = self::split( $order );
		if ( '' !== $split ) {
			return $split;
		}
		$card = self::card( $order );
		return '' === $card ? $html : $card;
	}

	public static function block_dup( $html ) {
		$order = self::current_order();
		return $order && ( 'transfer' === self::state( $order ) || '' !== self::card( $order ) ) ? '' : $html;
	}

	/** Classic page: our thank-you template for donation orders. */
	public static function locate( $template, $name ) {
		if ( 'checkout/thankyou.php' !== $name ) {
			return $template;
		}
		return self::current_order() ? FLXB_DIR . 'templates/thankyou.php' : $template;
	}
}
