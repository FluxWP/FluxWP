<?php
/**
 * 3.1.0: "Your details" at the top of the order payment page (order-pay): name, e-mail and phone.
 *
 * Orders opened by staff, Flux Chat or a form may have no e-mail; banks and payment companies (EsnekPOS, iyzico)
 * refuse a payment without one, and the page had no field to write it. A name and an e-mail OR a phone number are
 * needed; 3.1.1: only what the order does not have yet is asked, so a donor who came from WhatsApp (name and phone
 * known) sees one optional e-mail field. What the order already has is never printed: anyone holding the link sees
 * this page. With only a phone the order gets the same placeholder address as the
 * checkout (FLXB_WC_Contact).
 *
 * The fields stand above WooCommerce's form and belong to it through the HTML "form" attribute.
 *
 * GPL v2 or later.
 *
 * @package FLX_Bagis
 */

defined( 'ABSPATH' ) || exit;

class FLXB_WC_Pay_Contact {

	public static function init() {
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'enqueue' ), 20 );
		add_action( 'before_woocommerce_pay_form', array( __CLASS__, 'fields' ), 20 );
		add_action( 'woocommerce_before_pay_action', array( __CLASS__, 'save' ), 1 );
		add_filter( 'woocommerce_order_email_verification_required', array( __CLASS__, 'verification' ), 10, 3 );
	}

	/**
	 * Fields the page asks: only the ones the order lacks. A phone is asked only when there is no way to reach the
	 * donor; the e-mail is optional next to a known phone.
	 *
	 * @return string[] Of name, phone, email; empty = no section.
	 */
	public static function asked( WC_Order $order ): array {
		$email = '' !== FLXB_WC_Contact::email( $order );
		$phone = FLXB_WC_Contact::phone_ok( $order->get_billing_phone() );
		$ask   = array();
		if ( '' === self::name( $order ) ) {
			$ask[] = 'name';
		}
		if ( ! $email ) {
			$ask[] = 'email';
			if ( ! $phone ) {
				$ask[] = 'phone';
			}
		}
		$ask = (array) apply_filters( 'flxb_wc_pay_contact_fields', $ask, $order );
		return array_values( array_intersect( array( 'name', 'phone', 'email' ), $ask ) );
	}

	private static function name( WC_Order $order ): string {
		return trim( $order->get_billing_first_name() . ' ' . $order->get_billing_last_name() );
	}

	public static function enqueue(): void {
		if ( ! function_exists( 'is_checkout_pay_page' ) || ! is_checkout_pay_page() ) {
			return;
		}
		wp_enqueue_style( 'flxb-pay-contact', FLXB_URL . 'assets/wc/pay-contact.css', array(), FLXB_VERSION );
		if ( function_exists( 'flx_field_enqueue' ) ) {
			flx_field_enqueue();
		}
		wp_enqueue_script( 'flxb-pay-contact', FLXB_URL . 'assets/wc/pay-contact.js', array(), FLXB_VERSION, true );
		wp_localize_script(
			'flxb-pay-contact',
			'FLXBPayContact',
			array(
				'name'  => self::name_message(),
				'need'  => FLXB_WC_Contact::message(),
				'email' => __( 'Please enter a valid e-mail address.', 'flx-donate' ),
				'phone' => __( 'Please enter a valid phone number.', 'flx-donate' ),
			)
		);
	}

	private static function name_message(): string {
		return __( 'Please write your first and last name.', 'flx-donate' );
	}

	/** What the order has now ('' for a placeholder e-mail or an unusable phone). */
	private static function stored( WC_Order $order ): array {
		return array(
			'name'  => self::name( $order ),
			'email' => FLXB_WC_Contact::email( $order ),
			'phone' => FLXB_WC_Contact::phone_ok( $order->get_billing_phone() ) ? (string) $order->get_billing_phone() : '',
		);
	}

	/** The asked fields as sent with the payment form (empty: the fields were not on the page). */
	private static function posted( WC_Order $order ): array {
		$out = array();
		// phpcs:disable WordPress.Security.NonceVerification.Missing -- WooCommerce verified the pay nonce
		foreach ( self::asked( $order ) as $k ) {
			if ( ! isset( $_POST[ 'flxb_pay_' . $k ] ) ) {
				continue;
			}
			$v         = $_POST[ 'flxb_pay_' . $k ]; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			$out[ $k ] = is_string( $v ) ? mb_substr( trim( sanitize_text_field( wp_unslash( $v ) ) ), 0, 190 ) : '';
		}
		// phpcs:enable
		return $out;
	}

	public static function fields( $order ): void {
		$ask = $order instanceof WC_Order && function_exists( 'flx_field' ) ? self::asked( $order ) : array();
		if ( ! $ask ) {
			return;
		}
		$v    = self::posted( $order ); // only what this visitor just wrote, never the order's own details
		$opt  = ! in_array( 'phone', $ask, true ) && '' !== self::stored( $order )['phone']; // the phone is known: the e-mail is optional
		$only = array( 'email' ) === $ask;
		$defs = array(
			'name'  => array( 'label' => __( 'First and last name', 'flx-donate' ), 'icon' => 'user', 'required' => true, 'attrs' => array( 'autocomplete' => 'name', 'maxlength' => 120 ) ),
			'phone' => array( 'label' => __( 'Phone', 'flx-donate' ), 'icon' => 'phone', 'type' => 'tel', 'attrs' => array( 'autocomplete' => 'tel', 'inputmode' => 'tel', 'maxlength' => 32, 'placeholder' => '0532 123 45 67' ) ),
			'email' => array( 'label' => $opt ? __( 'E-mail (optional)', 'flx-donate' ) : __( 'E-mail', 'flx-donate' ), 'icon' => 'mail', 'type' => 'email', 'attrs' => array( 'autocomplete' => 'email', 'inputmode' => 'email', 'maxlength' => 190 ) ),
		);
		echo '<section class="flxb-pc" data-optional="' . ( $opt ? '1' : '' ) . '" aria-label="' . esc_attr__( 'Your details', 'flx-donate' ) . '">';
		if ( ! $only ) {
			echo '<h2 class="flxb-pc__title">' . esc_html__( 'Your details', 'flx-donate' ) . '</h2>';
		}
		echo '<div class="flxb-pc__row">';
		foreach ( $ask as $k ) {
			$d          = $defs[ $k ];
			$d['attrs'] = array( 'form' => 'order_review' ) + $d['attrs'];
			// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- flx_field() escapes
			echo flx_field(
				$d + array(
					'name'  => 'flxb_pay_' . $k,
					'id'    => 'flxb-pc-' . $k,
					'value' => $v[ $k ] ?? '',
					'wide'  => 'name' === $k || ! in_array( 'phone', $ask, true ),
					'class' => 'name' === $k || ! in_array( 'phone', $ask, true ) ? 'flxb-pc__wide' : '',
				)
			);
		}
		echo '</div>';
		if ( in_array( 'email', $ask, true ) ) {
			echo '<p class="flxb-pc__help">' . esc_html( $opt ? __( 'We also send your receipt and certificate to this address.', 'flx-donate' ) : __( 'Write at least one. We send your receipt and certificate there.', 'flx-donate' ) ) . '</p>';
		}
		echo '</section>';
	}

	/** Runs before the payment starts; an error notice here stops it (WC_Form_Handler::pay_action()). */
	public static function save( $order ): void {
		if ( ! $order instanceof WC_Order ) {
			return;
		}
		$p = self::posted( $order );
		$v = array_merge( self::stored( $order ), $p );
		if ( $p ) {
			$err = '';
			if ( '' === $v['name'] ) {
				$err = self::name_message();
			} elseif ( '' !== $v['email'] && ( ! is_email( $v['email'] ) || FLXB_WC_Contact::is_placeholder( $v['email'] ) ) ) {
				$err = __( 'Please enter a valid e-mail address.', 'flx-donate' );
			} elseif ( '' !== $v['phone'] && ! FLXB_WC_Contact::phone_ok( $v['phone'] ) ) {
				$err = __( 'Please enter a valid phone number.', 'flx-donate' );
			} elseif ( '' === $v['email'] && '' === $v['phone'] ) {
				$err = FLXB_WC_Contact::message();
			}
			if ( '' !== $err ) {
				wc_add_notice( $err, 'error' );
				return;
			}
			if ( self::name( $order ) !== $v['name'] ) {
				$parts = (array) preg_split( '/\s+/u', $v['name'] );
				$last  = count( $parts ) > 1 ? (string) array_pop( $parts ) : '';
				$order->set_billing_first_name( implode( ' ', $parts ) );
				$order->set_billing_last_name( $last );
			}
			if ( isset( $p['phone'] ) ) {
				$order->set_billing_phone( $v['phone'] );
			}
		}
		if ( '' !== $v['email'] ) {
			$order->set_billing_email( $v['email'] );
			$order->delete_meta_data( '_flxb_phone_only' );
		} elseif ( '' !== $v['phone'] ) {
			/* Only a phone, also when the fields were not on the page: the payment company still needs an address. */
			$order->set_billing_email( FLXB_WC_Contact::placeholder( $v['phone'] ) );
			$order->update_meta_data( '_flxb_phone_only', '1' );
		}
		/* This guest comes back to this page (declined card) and to the thank-you page: WooCommerce compares the address
		   in the session, anyone else is asked for it. */
		if ( $p && ! is_user_logged_in() ) {
			WC()->customer->set_billing_email( $order->get_billing_email() );
		}
		$order->save();
	}

	/** Nobody can confirm a placeholder address: on the payment page (which shows no contact) the order key is enough. */
	public static function verification( $required, $order = null, $context = '' ) {
		return 'order-pay' === $context && $order instanceof WC_Order && FLXB_WC_Contact::is_placeholder( $order->get_billing_email() ) ? false : $required;
	}
}
