<?php
/**
 * 3.1.0: "Your details" at the top of the order payment page (order-pay): name, e-mail and phone.
 *
 * Orders opened by staff, Flux Chat or a form may have no e-mail; banks and payment companies (EsnekPOS, iyzico)
 * refuse a payment without one, and the page had no field to write it. The donor writes a name and an e-mail OR a
 * phone number. With only a phone the order gets the same placeholder address as the checkout (FLXB_WC_Contact).
 *
 * The fields stand above WooCommerce's form and belong to it through the HTML "form" attribute.
 *
 * GPL v2 or later.
 *
 * @package FLX_Bagis
 */

defined( 'ABSPATH' ) || exit;

class FLXB_WC_Pay_Contact {

	/** Order meta: the contact was written on the payment page (the fields stay there while it is unpaid). */
	const META = '_flxb_pay_contact';

	public static function init() {
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'enqueue' ), 20 );
		add_action( 'before_woocommerce_pay_form', array( __CLASS__, 'fields' ), 20 );
		add_action( 'woocommerce_before_pay_action', array( __CLASS__, 'save' ), 1 );
		add_filter( 'woocommerce_order_email_verification_required', array( __CLASS__, 'verification' ), 10, 2 );
	}

	/** Orders with a name and a real e-mail already have what a payment needs. */
	public static function needed( WC_Order $order ): bool {
		$need = '' === self::name( $order ) || '' === FLXB_WC_Contact::email( $order ) || $order->get_meta( self::META );
		return (bool) apply_filters( 'flxb_wc_pay_contact', $need, $order );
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

	/** What was sent with the payment form (null: the fields were not on the page). */
	private static function posted(): ?array {
		// phpcs:disable WordPress.Security.NonceVerification.Missing -- WooCommerce verified the pay nonce
		if ( ! isset( $_POST['flxb_pay_name'] ) ) {
			return null;
		}
		$out = array();
		foreach ( array( 'name', 'email', 'phone' ) as $k ) {
			$v         = $_POST[ 'flxb_pay_' . $k ] ?? ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			$out[ $k ] = is_string( $v ) ? mb_substr( trim( sanitize_text_field( wp_unslash( $v ) ) ), 0, 190 ) : '';
		}
		// phpcs:enable
		return $out;
	}

	public static function fields( $order ): void {
		if ( ! $order instanceof WC_Order || ! function_exists( 'flx_field' ) || ! self::needed( $order ) ) {
			return;
		}
		$v    = self::posted() ?? array(
			'name'  => self::name( $order ),
			'email' => FLXB_WC_Contact::email( $order ),
			'phone' => (string) $order->get_billing_phone(),
		);
		$form = array( 'form' => 'order_review' );
		echo '<section class="flxb-pc" aria-labelledby="flxb-pc-title"><h2 class="flxb-pc__title" id="flxb-pc-title">' . esc_html__( 'Your details', 'flx-donate' ) . '</h2><div class="flxb-pc__row">';
		// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- flx_field() escapes
		echo flx_field(
			array(
				'name'     => 'flxb_pay_name',
				'id'       => 'flxb-pc-name',
				'label'    => __( 'First and last name', 'flx-donate' ),
				'icon'     => 'user',
				'value'    => $v['name'],
				'required' => true,
				'wide'     => true,
				'class'    => 'flxb-pc__name',
				'attrs'    => $form + array( 'autocomplete' => 'name', 'maxlength' => 120 ),
			)
		);
		echo flx_field(
			array(
				'name'  => 'flxb_pay_phone',
				'id'    => 'flxb-pc-phone',
				'type'  => 'tel',
				'label' => __( 'Phone', 'flx-donate' ),
				'icon'  => 'phone',
				'value' => $v['phone'],
				'attrs' => $form + array( 'autocomplete' => 'tel', 'inputmode' => 'tel', 'maxlength' => 32, 'placeholder' => '0532 123 45 67' ),
			)
		);
		echo flx_field(
			array(
				'name'  => 'flxb_pay_email',
				'id'    => 'flxb-pc-email',
				'type'  => 'email',
				'label' => __( 'E-mail', 'flx-donate' ),
				'icon'  => 'mail',
				'value' => $v['email'],
				'attrs' => $form + array( 'autocomplete' => 'email', 'inputmode' => 'email', 'maxlength' => 190 ),
			)
		);
		// phpcs:enable
		echo '</div><p class="flxb-pc__help">' . esc_html__( 'Write at least one. We send your receipt and certificate there.', 'flx-donate' ) . '</p></section>';
	}

	/** Runs before the payment starts; an error notice here stops it (WC_Form_Handler::pay_action()). */
	public static function save( $order ): void {
		if ( ! $order instanceof WC_Order ) {
			return;
		}
		$p = self::posted();
		if ( null !== $p ) {
			$email = is_email( $p['email'] ) && ! FLXB_WC_Contact::is_placeholder( $p['email'] ) ? $p['email'] : '';
			$phone = FLXB_WC_Contact::phone_ok( $p['phone'] ) ? $p['phone'] : '';
			$err   = '';
			if ( '' === $p['name'] ) {
				$err = self::name_message();
			} elseif ( '' !== $p['email'] && '' === $email ) {
				$err = __( 'Please enter a valid e-mail address.', 'flx-donate' );
			} elseif ( '' !== $p['phone'] && '' === $phone ) {
				$err = __( 'Please enter a valid phone number.', 'flx-donate' );
			} elseif ( '' === $email && '' === $phone ) {
				$err = FLXB_WC_Contact::message();
			}
			if ( '' !== $err ) {
				wc_add_notice( $err, 'error' );
				return;
			}
			if ( self::name( $order ) !== $p['name'] ) {
				$parts = (array) preg_split( '/\s+/u', $p['name'] );
				$last  = count( $parts ) > 1 ? (string) array_pop( $parts ) : '';
				$order->set_billing_first_name( implode( ' ', $parts ) );
				$order->set_billing_last_name( $last );
			}
			if ( '' !== $phone ) {
				$order->set_billing_phone( $phone );
			}
			if ( '' !== $email ) {
				$order->set_billing_email( $email );
				$order->delete_meta_data( '_flxb_phone_only' );
				/* The same guest may come back to this page (declined card): WooCommerce compares this address. */
				if ( ! is_user_logged_in() && WC()->customer ) {
					WC()->customer->set_billing_email( $email );
				}
			} elseif ( '' === $p['email'] && '' !== $phone ) {
				$order->set_billing_email( FLXB_WC_Contact::placeholder( $phone ) );
				$order->update_meta_data( '_flxb_phone_only', 1 );
			}
			$order->update_meta_data( self::META, 1 );
			$order->save();
			return;
		}
		/* The fields were not on the page (a filter, another template): an order with a phone can still be paid. */
		if ( '' === (string) $order->get_billing_email() && FLXB_WC_Contact::phone_ok( $order->get_billing_phone() ) ) {
			$order->set_billing_email( FLXB_WC_Contact::placeholder( $order->get_billing_phone() ) );
			$order->update_meta_data( '_flxb_phone_only', 1 );
			$order->save();
		}
	}

	/** Nobody can confirm a placeholder address: the order's secret key is the check, as with an empty e-mail. */
	public static function verification( $required, $order = null ) {
		return $order instanceof WC_Order && FLXB_WC_Contact::is_placeholder( $order->get_billing_email() ) ? false : $required;
	}
}
