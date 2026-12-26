<?php
/**
 * 3.2.0: the order payment page (order-pay link) of a donation order.
 *
 * To be paid: two columns, centred: the donor's details and the payment on the left, the donation with its total and
 * names on the right (first on phones), and who secures the card payment at the bottom. WooCommerce's own form,
 * hooks and payment methods stay; its order table is replaced by the summary.
 *
 * Nothing to pay (paid, cancelled, refunded, waiting): the status card of the result page instead of WooCommerce's
 * "this order cannot be paid for" sentence: a paid donation shows its certificates (link and PDF), a cancelled one
 * that was opened again in the chat leads to the new one. Contact details are never on this page: anyone holding the
 * link sees it.
 *
 * Orders that are not donations are left to WooCommerce.
 *
 * GPL v2 or later.
 *
 * @package FLX_Bagis
 */

defined( 'ABSPATH' ) || exit;

final class FLXB_WC_Pay_Page {

	/** Order meta: the order opened in place of this cancelled one (Flux Chat writes it). */
	const REPLACED = '_flxb_replaced_by';

	/** The wrapper is open (before the form … after the page). */
	private static $open = false;

	/** Who secures the card payment on the open page. */
	private static $by = '';

	public static function init(): void {
		add_filter( 'body_class', array( __CLASS__, 'body_class' ) );
		add_filter( 'pre_do_shortcode_tag', array( __CLASS__, 'closed' ), 10, 2 );
		add_action( 'before_woocommerce_pay_form', array( __CLASS__, 'open' ), 5, 3 );
		add_action( 'woocommerce_pay_order_before_payment', array( __CLASS__, 'payment_title' ), 5 );
		add_action( 'after_woocommerce_pay', array( __CLASS__, 'close' ), 5 );
		add_filter( 'woocommerce_pay_order_button_text', array( __CLASS__, 'button' ), 20 );
	}

	/** Donation order of the payment link being shown (key checked), or null. */
	public static function current(): ?WC_Order {
		if ( ! function_exists( 'is_checkout_pay_page' ) || ! is_checkout_pay_page() || ! isset( $_GET['pay_for_order'], $_GET['key'] ) || ! is_string( $_GET['key'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			return null;
		}
		$order = wc_get_order( absint( get_query_var( 'order-pay' ) ) );
		$key   = sanitize_text_field( wp_unslash( $_GET['key'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		return $order instanceof WC_Order && hash_equals( $order->get_order_key(), $key ) && FLXB_WC_Cart::order_lines( $order ) ? $order : null;
	}

	public static function body_class( $classes ): array {
		$classes = (array) $classes;
		if ( self::current() ) {
			$classes[] = 'flxb-paypage';
		}
		return $classes;
	}

	/** Plain text in the order's currency, without ",00". */
	private static function money( float $amount, WC_Order $order ): string {
		$args = array( 'currency' => $order->get_currency() );
		if ( abs( $amount - round( $amount ) ) < 0.005 ) {
			$args['decimals'] = 0;
		}
		return trim( html_entity_decode( wp_strip_all_tags( wc_price( $amount, $args ) ), ENT_QUOTES, 'UTF-8' ) );
	}

	/** "Pay ₺900": the donor sees the amount on the button. */
	public static function button( $text ): string {
		$order = self::current();
		/* translators: %s: amount */
		return $order ? sprintf( __( 'Pay %s', 'flx-donate' ), self::money( (float) $order->get_total(), $order ) ) : (string) $text;
	}

	/* ------------------------------------------------------------------
	 * To be paid
	 * ------------------------------------------------------------------ */

	/** @param array<string,WC_Payment_Gateway>|mixed $gateways Payment methods on the page. */
	public static function open( $order, $text = '', $gateways = array() ): void {
		if ( ! $order instanceof WC_Order || ! FLXB_WC_Cart::order_lines( $order ) ) {
			return;
		}
		self::$open = true;
		self::$by   = self::secured_by( $order, is_array( $gateways ) ? array_map( 'strval', array_keys( $gateways ) ) : array() );
		echo '<div class="flxb-pay">';
		echo '<header class="flxb-pay__head"><h1 class="flxb-pay__title">' . esc_html__( 'Complete your donation', 'flx-donate' ) . '</h1></header>';
		echo self::summary( $order ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in summary()
	}

	public static function payment_title(): void {
		if ( self::$open ) {
			echo '<h2 class="flxb-pay__h">' . esc_html__( 'Payment', 'flx-donate' ) . '</h2>';
		}
	}

	public static function close(): void {
		if ( ! self::$open ) {
			return;
		}
		self::$open = false;
		if ( '' !== self::$by ) {
			/* translators: %s: payment company, e.g. "EsnekPOS" */
			echo '<p class="flxb-pay__by">' . FLXB_WC::icon( 'lock' ) . '<span>' . esc_html( sprintf( __( 'Secured by %s', 'flx-donate' ), self::$by ) ) . '</span></p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo '</div>';
	}

	/**
	 * Name of the bank or payment company that takes the card on this page ('' = unknown: no line).
	 *
	 * @param string[] $gateways Ids of the payment methods on the page.
	 */
	public static function secured_by( WC_Order $order, array $gateways ): string {
		$name = '';
		if ( in_array( 'flxpos_card', $gateways, true ) && class_exists( 'FLXPOS_Accounts' ) && class_exists( 'FLXPOS_Providers' ) ) {
			$a    = FLXPOS_Accounts::for_card( $order->get_currency() );
			$p    = $a ? FLXPOS_Providers::get( (string) $a['provider'] ) : null;
			$name = $p ? (string) $p['name'] : '';
		}
		return (string) apply_filters( 'flxb_wc_pay_secured_by', $name, $order, $gateways );
	}

	/**
	 * Names of a line and how many units each stands for.
	 *
	 * @return array<int,array{name:string,count:int}>
	 */
	public static function names( WC_Order_Item_Product $item, int $units ): array {
		$out = array();
		foreach ( array( 'flxb_names', 'flxb_on_behalf', 'flxb_people' ) as $key ) {
			$v = $item->get_meta( $key );
			if ( ! is_string( $v ) || '' === trim( $v ) || ( 'flxb_on_behalf' === $key && $out ) ) {
				continue;
			}
			foreach ( FLXB_WC_Cart::item_names( $item, $key, $v ) as $n ) {
				$k = flxb_fold( $n );
				if ( isset( $out[ $k ] ) ) {
					++$out[ $k ]['count'];
				} else {
					$out[ $k ] = array( 'name' => $n, 'count' => 1 );
				}
			}
		}
		$out = array_values( $out );
		if ( 1 === count( $out ) ) {
			$out[0]['count'] = max( 1, $units );
		}
		return $out;
	}

	/** The donation: total, lines, names. */
	private static function summary( WC_Order $order ): string {
		$html = '<aside class="flxb-pay__sum" aria-label="' . esc_attr__( 'Your donation', 'flx-donate' ) . '"><p class="flxb-pay__total"><span>' . esc_html__( 'Total', 'flx-donate' ) . '</span><strong>' . esc_html( self::money( (float) $order->get_total(), $order ) ) . '</strong></p>';
		$many = count( $order->get_items() ) > 1;
		foreach ( $order->get_items() as $item ) {
			if ( ! $item instanceof WC_Order_Item_Product ) {
				continue;
			}
			$line  = FLXB_WC_Cart::item_line( $item );
			$qty   = max( 1, (int) $item->get_quantity() );
			$units = $line ? (int) FLXB_WC_Cart::units( $line, $qty )[0] : $qty;
			$units = max( 1, $units );
			$price = (float) $order->get_line_total( $item, true );
			$title = $line ? FLXB_WC_Cart::line_title( $line, $qty ) : '';
			$title = '' !== $title ? $title : $item->get_name();
			$names = $line ? self::names( $item, $units ) : array();
			$sub   = array();
			if ( $units > 1 ) {
				/* translators: %s: price of one */
				$sub[] = sprintf( __( '%s each', 'flx-donate' ), self::money( $price / $units, $order ) );
			}
			if ( $line && ! empty( $line['monthly'] ) ) {
				$sub[] = __( 'Every month', 'flx-donate' );
			}
			if ( $line && count( $names ) > 1 && FLXB_WC::certificates_available() && FLXB_WC_Certificates::line_wants( $item, $line ) ) {
				$sub[] = __( 'A separate certificate is made for each name.', 'flx-donate' );
			}
			$html .= '<section class="flxb-pay__line"><h2 class="flxb-pay__what">' . esc_html( wp_strip_all_tags( (string) $title ) ) . ( $many ? '<strong>' . esc_html( self::money( $price, $order ) ) . '</strong>' : '' ) . '</h2>';
			$html .= $sub ? '<p class="flxb-pay__sub">' . esc_html( implode( ' · ', $sub ) ) . '</p>' : '';
			if ( $names ) {
				$html .= '<ol class="flxb-pay__names">';
				foreach ( $names as $n ) {
					/* translators: %s: number of saplings, shares… in this name */
					$html .= '<li><span>' . esc_html( $n['name'] ) . '</span><em>' . esc_html( sprintf( __( '× %s pcs', 'flx-donate' ), number_format_i18n( $n['count'] ) ) ) . '</em></li>';
				}
				$html .= '</ol>';
			}
			$html .= '</section>';
		}
		/* Fees, discount, delivery, tax: only when the total is more than the lines. */
		$rows = array_diff_key( (array) $order->get_order_item_totals(), array_flip( array( 'cart_subtotal', 'order_total', 'payment_method' ) ) );
		if ( $rows ) {
			$html .= '<dl class="flxb-pay__rows">';
			foreach ( $rows as $r ) {
				$html .= '<div><dt>' . esc_html( rtrim( wp_strip_all_tags( (string) $r['label'] ), ': ' ) ) . '</dt><dd>' . wp_kses_post( (string) $r['value'] ) . '</dd></div>';
			}
			$html .= '</dl>';
		}
		return $html . '</aside>';
	}

	/* ------------------------------------------------------------------
	 * Nothing to pay
	 * ------------------------------------------------------------------ */

	/** The status card in place of the checkout shortcode (the block prints the same shortcode on this page). */
	public static function closed( $out, $tag ) {
		if ( false !== $out || 'woocommerce_checkout' !== $tag ) {
			return $out;
		}
		$order = self::current();
		if ( ! $order || $order->needs_payment() ) {
			return $out;
		}
		$html = self::closed_html( $order );
		return '' === $html ? $out : '<div class="woocommerce flxb-done">' . $html . '</div>';
	}

	private static function closed_html( WC_Order $order ): string {
		$state = FLXB_WC_Result::state( $order );
		if ( 'transfer' === $state ) {
			return FLXB_WC_Result::split( $order, true );
		}
		$new  = 'cancelled' === $state ? self::replaced_by( $order ) : null;
		$html = $new ? self::replaced_card( $new ) : FLXB_WC_Result::card( $order, false, true );
		if ( '' === $html ) {
			return '';
		}
		if ( 'paid' === $state ) {
			FLXB_WC_Certificates::issue( $order ); // when the payment notice came without them
			$cards = FLXB_WC_Certificates::cards_html( $order, 'thankyou' );
			$html .= '' === $cards && FLXB_WC_Certificates::expects( $order ) ? FLXB_WC_Certificates::pending_html() : $cards;
		}
		return $html . FLXB_WC::support_html();
	}

	/** The newest order opened in place of a cancelled one. */
	public static function replaced_by( WC_Order $order ): ?WC_Order {
		$found = null;
		$seen  = array( $order->get_id() );
		$next  = (int) $order->get_meta( self::REPLACED );
		while ( $next && ! in_array( $next, $seen, true ) && count( $seen ) < 20 ) {
			$seen[] = $next;
			$o      = wc_get_order( $next );
			if ( ! $o instanceof WC_Order ) {
				break;
			}
			$found = $o;
			$next  = $o->has_status( 'cancelled' ) ? (int) $o->get_meta( self::REPLACED ) : 0;
		}
		return $found && ! $found->has_status( 'cancelled' ) ? $found : null;
	}

	private static function replaced_card( WC_Order $order ): string {
		FLXB_WC_Form::enqueue();
		$pay   = $order->needs_payment();
		$lines = '';
		foreach ( $order->get_items() as $item ) {
			$l      = FLXB_WC_Cart::item_line( $item );
			$lines .= '<li><span class="flxwb-result__what">' . esc_html( wp_strip_all_tags( $l ? FLXB_WC_Cart::line_title( $l, (int) $item->get_quantity() ) : $item->get_name() ) ) . '</span></li>';
		}
		return '<section class="flxwb-result flxwb-result--info"><header class="flxwb-result__head"><span class="flxwb-result__icon">' . FLXB_WC::icon( 'repeat' ) . '</span><div><h2 class="flxwb-result__title">' . esc_html__( 'Your donation was updated', 'flx-donate' ) . '</h2><p class="flxwb-result__lead">' . esc_html( $pay ? __( 'This link belongs to the earlier version. Continue with the updated donation below.', 'flx-donate' ) : __( 'This link belongs to the earlier version. You can see the updated donation below.', 'flx-donate' ) ) . '</p></div></header>'
			. '<ul class="flxwb-result__lines">' . $lines . '<li class="flxwb-result__total"><span>' . esc_html__( 'Total', 'flx-donate' ) . '</span><strong>' . esc_html( self::money( (float) $order->get_total(), $order ) ) . '</strong></li></ul>'
			. '<p class="flxwb-result__acts"><a class="flxwb-btn flxwb-btn--primary" href="' . esc_url( $order->get_checkout_payment_url() ) . '">' . esc_html( $pay ? __( 'Continue to payment', 'flx-donate' ) : __( 'View the donation', 'flx-donate' ) ) . '</a></p></section>';
	}
}
