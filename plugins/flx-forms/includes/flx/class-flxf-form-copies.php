<?php
/**
 * More than one form on a page.
 *
 * The first form keeps the markup it always had. What follows must not repeat an `id`:
 *  - A name every form uses ("efbform", "title_efb"…) becomes "title_efb--2", with data-efb-id="title_efb" for the
 *    scripts and stylesheets.
 *  - The same form printed again also gets a form number and field ids of its own, so the scripts treat it as a form
 *    like any other. The requests it sends are put back to the real ids before anything reads them.
 *
 * @package FluxForms
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FLXF_Form_Copies {

	/** Added to the form number once per copy. Real form numbers stay far below. */
	const STEP = 10000000;

	/** Ids that belong to the form's frame and not to one of its fields. */
	const NAMES = 'efbform|view-efb|title_efb|desc_efb|alert_efb|steps-efb|f-progress-efb|step-\d+-efb(?:-msg)?|efb-final-step|uploadFilePreEfb|efbNotingSelected|f_btn_send_efb|btn_send_efb|f_button_form_np|prev_efb|next_efb|button_group_\w+|gRecaptcha|recaptcha-message|copyrightEfb|stripeCardSectionEfb|btnStripeEfb|statusStripEfb|payPriceEfb|chargeEfb|currencyPayEfb|cardnoEfb|cardexpEfb|cardcvcEfb|beforePay|afterPayefb|paypalEfb|paypal-button-container|persiaPayEfb|efbPayBy';

	/** @var array<int,int> Real form number → times printed. */
	private static $printed = array();

	/** @var array<string,int> Frame id → times printed. */
	private static $names = array();

	public static function init(): void {
		add_filter( 'rest_request_before_callbacks', array( __CLASS__, 'request' ), 1, 3 );
		add_filter( 'flx_captcha_contexts', array( __CLASS__, 'captcha' ) );
	}

	/**
	 * Flux reCAPTCHA puts its box before the send button: by its class, which every form on the page has.
	 *
	 * @param mixed $contexts Places of the box.
	 * @return mixed
	 */
	public static function captcha( $contexts ) {
		if ( is_array( $contexts ) && isset( $contexts['forms']['before'] ) ) {
			$contexts['forms']['before'] = '.btn_send_efb';
		}
		return $contexts;
	}

	/**
	 * Which printing of this form it is: 1, 2, 3…
	 *
	 * @param int $id Form.
	 */
	public static function next( int $id ): int {
		// A plugin that reads the content for a description prints nothing.
		if ( $id < 1 || $id >= self::STEP || doing_action( 'wp_head' ) ) {
			return 1;
		}
		self::$printed[ $id ] = ( self::$printed[ $id ] ?? 0 ) + 1;
		return self::$printed[ $id ];
	}

	/**
	 * Form number of a copy.
	 *
	 * @param int $id   Form.
	 * @param int $copy 1 = the form itself.
	 */
	public static function number( int $id, int $copy ): int {
		return $copy > 1 ? $id + self::STEP * ( $copy - 1 ) : $id;
	}

	/**
	 * End of every field id in a copy.
	 *
	 * @param int $id   Form.
	 * @param int $copy 1 = the form itself.
	 */
	public static function mark( int $id, int $copy ): string {
		return $copy > 1 ? 'x' . $id . 'c' . $copy . 'efb' : '';
	}

	/**
	 * The form's structure with the field ids of a copy.
	 *
	 * @param string $json Structure as saved (its quotes may carry backslashes).
	 * @param string $mark From mark().
	 */
	public static function structure( string $json, string $mark ): string {
		if ( '' === $mark || ! preg_match_all( '/"id_\\\\*":\\\\*"([\w-]*[A-Za-z][\w-]*)\\\\*"/', $json, $m ) ) {
			return $json;
		}
		foreach ( array_unique( $m[1] ) as $id ) {
			// A long id is a random one. A short one can also be a word of the form: only where an id is expected.
			$before = strlen( $id ) >= 8 ? '' : '(?:id_|id_op|id_ob|parents?|parent_id|field_id|email_to|dataId)\\\\*":\\\\*';
			$json   = (string) preg_replace( '/(' . $before . '")' . preg_quote( $id, '/' ) . '(?=\\\\*"(?!\\\\*:))/', '${1}' . $id . $mark, $json );
		}
		return $json;
	}

	/**
	 * Give the frame ids that are on the page already a name of their own.
	 *
	 * @param string $html One form.
	 */
	public static function names( string $html ): string {
		if ( doing_action( 'wp_head' ) ) {
			return $html;
		}
		$parts = preg_split( '#(<script\b.*?</script>)#is', $html, -1, PREG_SPLIT_DELIM_CAPTURE );
		if ( ! is_array( $parts ) ) {
			return $html;
		}
		foreach ( $parts as $i => $part ) {
			if ( $i % 2 ) {
				continue;
			}
			// `name` values stay the form's own: each form is a <form>, so its radio buttons do not mix with the other's.
			$part        = (string) preg_replace( '/(\sname=["\'][\w-]+?)x\d+c\d+efb/', '$1', $part );
			$parts[ $i ] = (string) preg_replace_callback(
				'/(?<=\s)id=(["\'])(' . self::NAMES . ')\1/',
				static function ( $m ) {
					self::$names[ $m[2] ] = ( self::$names[ $m[2] ] ?? 0 ) + 1;
					return self::$names[ $m[2] ] < 2 ? $m[0] : 'id=' . $m[1] . $m[2] . '--' . self::$names[ $m[2] ] . $m[1] . ' data-efb-id=' . $m[1] . $m[2] . $m[1];
				},
				$part
			);
		}
		return implode( '', $parts );
	}

	/**
	 * The finished page. A theme or a plugin can print the content more than once and throw one away: what is left
	 * then takes the plain ids.
	 *
	 * @param string $html Page.
	 */
	public static function settle( string $html ): string {
		foreach ( self::$printed as $id => $times ) {
			if ( $times < 2 || false !== strpos( $html, 'id="body_efb_' . $id . '"' ) ) {
				continue;
			}
			for ( $copy = 2; $copy <= $times; $copy++ ) {
				$number = (string) self::number( $id, $copy );
				if ( false !== strpos( $html, 'id="body_efb_' . $number . '"' ) ) {
					$html = str_replace( array( $number, self::mark( $id, $copy ) ), array( (string) $id, '' ), $html );
					break;
				}
			}
		}
		foreach ( self::$names as $name => $times ) {
			if ( $times < 2 || preg_match( '/\sid=["\']' . preg_quote( $name, '/' ) . '["\']/', $html ) ) {
				continue;
			}
			$html = (string) preg_replace( '/(\sid=(["\']))' . preg_quote( $name, '/' ) . '--\d+\2 data-efb-id=\2' . preg_quote( $name, '/' ) . '\2/', '${1}' . $name . '${2}', $html, 1 );
		}
		return $html;
	}

	/**
	 * A request from a copy: back to the ids of the form, before the permission check.
	 *
	 * @param mixed                $response Passed on.
	 * @param array<string,mixed>  $handler  Unused.
	 * @param WP_REST_Request      $request  Request.
	 * @return mixed
	 */
	public static function request( $response, $handler, $request ) {
		if ( ! $request instanceof WP_REST_Request || 0 !== strpos( (string) $request->get_route(), '/Emsfb/v1/' ) ) {
			return $response;
		}
		foreach ( array( 'form_id' => 'HTTP_FORM_ID', 'x_efb_form_id' => 'HTTP_X_EFB_FORM_ID' ) as $header => $server ) {
			$sent = (string) $request->get_header( $header );
			if ( self::is_copy( $sent ) ) {
				$request->set_header( $header, self::original( $sent ) );
				$_SERVER[ $server ] = self::original( $sent );
			}
		}
		$json = $request->get_json_params();
		if ( is_array( $json ) && $json ) {
			$plain = self::back( $json );
			if ( $plain !== $json ) {
				$request->set_body( (string) wp_json_encode( $plain, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) );
			}
		}
		$post = $request->get_body_params();
		if ( $post ) {
			$plain = self::back( $post );
			if ( $plain !== $post ) {
				$request->set_body_params( $plain );
				foreach ( array_keys( $_POST ) as $key ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- The route checks it next.
					$_POST[ $key ] = self::back( $_POST[ $key ], $key ); // phpcs:ignore WordPress.Security -- Only ids are shortened.
				}
			}
		}
		return $response;
	}

	/** @param string $number Form number as sent. */
	private static function is_copy( string $number ): bool {
		return ctype_digit( $number ) && strlen( $number ) < 12 && (int) $number > self::STEP;
	}

	private static function original( string $number ): string {
		return (string) ( (int) $number % self::STEP );
	}

	/**
	 * @param mixed      $value Value or list of values.
	 * @param int|string $key   Its key.
	 * @return mixed
	 */
	private static function back( $value, $key = '' ) {
		if ( is_array( $value ) ) {
			$out = array();
			foreach ( $value as $k => $v ) {
				$out[ is_string( $k ) ? self::plain( $k ) : $k ] = self::back( $v, $k );
			}
			return $out;
		}
		if ( in_array( $key, array( 'id', 'fid', 'form_id', 'formId' ), true ) && is_scalar( $value ) && self::is_copy( (string) $value ) ) {
			return is_int( $value ) ? (int) self::original( (string) $value ) : self::original( (string) $value );
		}
		if ( ! is_string( $value ) ) {
			return $value;
		}
		// The answers come as JSON in a string.
		if ( preg_match( '/^\s*[\[{]/', $value ) ) {
			$value = (string) preg_replace( '/(?<=")([\w-]+?)x\d+c\d+efb(?=[\w-]*\\\\*")/', '$1', $value );
			return (string) preg_replace_callback(
				'/("form_?[iI]d\\\\*":\\\\*"?)(\d{8,11})(?!\d)/',
				static function ( $m ) {
					return $m[1] . ( self::is_copy( $m[2] ) ? self::original( $m[2] ) : $m[2] );
				},
				$value
			);
		}
		return self::plain( $value );
	}

	private static function plain( string $id ): string {
		return (string) preg_replace( '/^([\w-]+?)x\d+c\d+efb(?=[\w-]*$)/', '$1', $id );
	}
}
