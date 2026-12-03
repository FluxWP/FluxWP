<?php
/**
 * Flux Donate 2.16.0: appearance of the donation form and the checkout's payment options.
 *
 * Donations › Settings › Appearance (option flxb_look): form layout (classic | steps | panel | cards),
 * payment options layout (theme | cards | list | tabs), colours, corner radius, section order and headings.
 * Presets write the same option (flx_settings_schema), the site owner can change it later.
 *
 * GPL v2 or later.
 *
 * @package FLX_Bagis
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FLXB_WC_Look {

	const OPTION = 'flxb_look';

	/** Sections of the form that can be reordered (the type choice is always first, the total always last). */
	const SECTIONS = array( 'options', 'who', 'cert', 'design', 'monthly' );

	private static $cache = null;

	/** 2.33.0: built-in quick amounts of a free amount. Other currencies have none until set. */
	const AMOUNT_PRESETS = array(
		'EUR' => array( 25, 50, 75 ),
		'USD' => array( 25, 50, 75 ),
		'GBP' => array( 25, 50, 75 ),
		'TRY' => array( 150, 300, 500 ),
	);

	/** 2.33.0: headings a site can write per language (empty = the plugin's translated text). */
	public static function text_keys() {
		return array(
			'type_label'   => __( 'Heading over the types', 'flx-donate' ),
			'option_label' => __( 'Heading over the options', 'flx-donate' ),
			'amount_label' => __( 'Heading over the amount', 'flx-donate' ),
			'other_label'  => __( '"Other amount" button', 'flx-donate' ),
		);
	}

	/** 2.33.0: language code of the visitor (Flux Lang, else the locale: "en", "tr", "lv"). */
	public static function lang() {
		if ( function_exists( 'flxl_current_language' ) ) {
			$l = (string) flxl_current_language();
			if ( '' !== $l ) {
				return strtolower( $l );
			}
		}
		return strtolower( substr( (string) determine_locale(), 0, 2 ) );
	}

	/** 2.33.0: languages offered on the settings screen (Flux Lang's, else the site's). */
	public static function langs() {
		$out = array();
		if ( function_exists( 'flxl_language_codes' ) ) {
			foreach ( (array) flxl_language_codes() as $c ) {
				$out[ strtolower( (string) $c ) ] = function_exists( 'flxl_language_name' ) ? (string) flxl_language_name( $c ) : strtoupper( (string) $c );
			}
		}
		if ( ! $out ) {
			$c         = strtolower( substr( (string) get_locale(), 0, 2 ) );
			$out[ $c ] = strtoupper( $c );
		}
		foreach ( array_keys( (array) self::get( 'texts' ) ) as $c ) {
			$out[ $c ] = $out[ $c ] ?? strtoupper( $c );
		}
		return $out;
	}

	/** 2.33.0: quick amounts of a free amount in a currency (Appearance › Quick amounts). */
	public static function amount_presets( $currency ) {
		$all = (array) self::get( 'amount_presets' );
		return array_values( (array) ( $all[ strtoupper( (string) $currency ) ] ?? array() ) );
	}

	public static function init() {
		add_filter( 'flxb_settings_tabs', array( __CLASS__, 'tab' ) );
		add_action( 'flxb_settings_tab_look', array( __CLASS__, 'render_tab' ) );
		add_action( 'admin_post_flxb_look_save', array( __CLASS__, 'save' ) );
		add_filter( 'flx_settings_schema', array( __CLASS__, 'schema' ) );
		add_filter( 'body_class', array( __CLASS__, 'body_class' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'checkout_assets' ), 30 );
		add_action( 'update_option_' . self::OPTION, array( __CLASS__, 'flush' ) );
		add_action( 'add_option_' . self::OPTION, array( __CLASS__, 'flush' ) );
		/* 2.23.0 */
		add_filter( 'woocommerce_coupons_enabled', array( __CLASS__, 'coupons_enabled' ), 20 );
		add_filter( 'option_woocommerce_gateway_order', array( __CLASS__, 'gateway_order' ), 20 );
		add_filter( 'default_option_woocommerce_gateway_order', array( __CLASS__, 'gateway_order' ), 20 );
		add_filter( 'flxb_wc_address_book', array( __CLASS__, 'address_book' ), 5 );
		add_filter( 'woocommerce_account_menu_items', array( __CLASS__, 'account_menu' ), 50 );
		add_action( 'template_redirect', array( __CLASS__, 'no_address_page' ), 5 );
	}

	/** 2.23.0: no coupon box at the checkout of a donation-only cart (Appearance › coupons off). */
	public static function coupons_enabled( $on ) {
		if ( ! $on || self::get( 'coupons' ) || is_admin() && ! wp_doing_ajax() ) {
			return $on;
		}
		return ! ( function_exists( 'WC' ) && WC()->cart && did_action( 'wp_loaded' ) && FLXB_WC_Cart::cart_donation_only() );
	}

	/**
	 * 2.23.0: card methods first. Bank transfer and cash methods (see pay_icons()) move behind every other
	 * method on the site; the order saved under WooCommerce › Payments is kept inside each group.
	 */
	public static function gateway_order( $order ) {
		if ( ! self::get( 'card_first' ) || ( is_admin() && ! wp_doing_ajax() ) ) {
			return $order;
		}
		$order = is_array( $order ) ? $order : array();
		$icons = self::pay_icons();
		$late  = array_merge( (array) ( $icons['bank'] ?? array() ), (array) ( $icons['cash'] ?? array() ) );
		foreach ( array_values( array_unique( $late ) ) as $i => $id ) {
			$order[ $id ] = 5000 + ( isset( $order[ $id ] ) && is_numeric( $order[ $id ] ) ? (int) $order[ $id ] : 100 + $i );
		}
		return $order;
	}

	public static function address_book( $on ) {
		return $on && (bool) self::get( 'addresses' );
	}

	/** 2.23.0: without the address book My Account has no "Addresses" item. */
	public static function account_menu( $items ) {
		if ( ! self::get( 'addresses' ) && is_array( $items ) ) {
			unset( $items['edit-address'] );
		}
		return $items;
	}

	public static function no_address_page() {
		if ( ! self::get( 'addresses' ) && function_exists( 'is_wc_endpoint_url' ) && is_wc_endpoint_url( 'edit-address' ) ) {
			wp_safe_redirect( wc_get_page_permalink( 'myaccount' ) );
			exit;
		}
	}

	public static function defaults() {
		return array(
			'form_style'   => 'classic', // classic | steps | panel | cards
			'pay_style'    => 'theme',   // theme (WooCommerce / theme look) | cards | list | tabs
			'primary'      => '',        // #RRGGBB; empty = theme colour
			'accent'       => '',        // #RRGGBB; empty = theme colour
			'radius'       => '',        // px 0–28; empty = theme
			'order'        => self::SECTIONS,
			'type_label'   => '',        // heading over the type choice (steps / cards); empty = "Donation type"
			'option_label' => '',        // heading over the options; empty = built-in
			'share_phone'  => 1,         // proxy types: a phone field on every share card
			'opt_view'     => 'list',    // list | select (one row: drop-down + quantity) | smart (list until a pick, then one row) | chips (2.62.0)
			'fee_on'       => 0,         // "I will cover the transaction fee" box on the form
			'fee_checked'  => 0,         // the box is ticked by default
			'fee_rates'    => array(),   // [ gateway id => [ 'pct' => 2.9, 'fixed' => 0.25 ] ]
			'checkout'     => 'compact', // 2.21.0: compact (two columns, cards, pay button in the summary) | theme
			'signup'       => 1,         // 2.21.0: guests can tick "Create an account" at the checkout
			'hero'         => 1,         // 2.21.0: photo band over the form in the steps layout
			'notes'        => 1,         // 2.21.0: "Add a note to your order" on the checkout
			/* 2.23.0 */
			'quick'        => array(),   // quick quantities of a quantity option; empty = built-in (amounts: 1,3,5,10; else 3,5,10,25,50)
			'quick_star'   => 0,         // amounts view: the quantity marked "Most chosen" (0 = none)
			'period_tabs'  => 0,         // "One-time / Monthly" tabs over the form instead of the "Repeat every month" box
			'other_amount' => 0,         // types shown on the form also take a hand-written amount ("Other amount")
			'min_amount'   => 0,         // lowest hand-written amount in the store currency when the type has none (0 = none)
			'min_amounts'  => array(),   // the same for the other currencies: [ 'USD' => 5 ]
			'coupons'      => 1,         // coupon box at the checkout of a donation-only cart
			'sticky_bar'   => 1,         // 2.23.0: phones keep the total and the button fixed at the bottom (form and checkout)
			'card_first'   => 1,         // card methods before bank transfer and cash at the checkout
			'addresses'    => 1,         // address book (My Account › Addresses, saved addresses at the checkout)
			'lean'         => 0,         // 2.47.0: short checkout: phone and e-mail both asked up top, only the notes that matter
			/* 2.33.0 */
			'amount_presets' => self::AMOUNT_PRESETS, // quick amount buttons of a free amount per currency (a type's own presets win)
			'texts'          => array(),  // headings per language: [ 'en' => [ 'type_label' => '…', 'amount_label' => '…' ] ]
		);
	}

	public static function flush() {
		self::$cache = null;
	}

	public static function get( $key = null ) {
		if ( null === self::$cache ) {
			$s           = get_option( self::OPTION, array() );
			self::$cache = self::clean( is_array( $s ) ? $s : array() );
		}
		return null === $key ? self::$cache : ( self::$cache[ $key ] ?? null );
	}

	/**
	 * A heading text for the site (type_label / option_label). Empty = built-in text.
	 * Filter flxb_look_label lets a preset or a translation plugin give it in the visitor's language.
	 */
	public static function label( $key ) {
		$texts = (array) self::get( 'texts' );
		$lang  = self::lang();
		$v     = (string) ( $texts[ $lang ][ $key ] ?? '' ); // 2.33.0: the language's own text first
		if ( '' === $v ) {
			$v = (string) self::get( $key );
		}
		return (string) apply_filters( 'flxb_look_label', $v, $key, determine_locale() );
	}

	public static function form_styles() {
		return array(
			'classic' => array( __( 'Classic', 'flx-donate' ), __( 'One card: type tabs on top, the choices under them, the total at the bottom.', 'flx-donate' ) ),
			'steps'   => array( __( 'A · Steps + summary', 'flx-donate' ), __( 'Numbered steps on the left, a summary with the total and the button on the right.', 'flx-donate' ) ),
			'panel'   => array( __( 'B · Two panels', 'flx-donate' ), __( 'Types as a list on the left, the details on the right; a dark total bar.', 'flx-donate' ) ),
			'cards'   => array( __( 'C · Picture cards', 'flx-donate' ), __( 'Large cards with the type picture or icon; the details open below.', 'flx-donate' ) ),
		);
	}

	public static function opt_views() {
		return array(
			'list'   => array( __( 'List', 'flx-donate' ), __( 'All options one under the other.', 'flx-donate' ) ),
			'select' => array( __( 'Drop-down', 'flx-donate' ), __( 'One row: the option in a drop-down menu and the quantity beside it.', 'flx-donate' ) ),
			'smart'  => array( __( 'List, then one row', 'flx-donate' ), __( 'The list first; after a pick it folds into one row (drop-down + quantity) and the rest of the form opens.', 'flx-donate' ) ),
			'chips'  => array( __( 'Intention chips', 'flx-donate' ), __( 'Options as chips in one row, one large quantity counter under them; on proxy types the name (and optional phone) of every share shows at once.', 'flx-donate' ) ),
			'amounts' => array( __( 'Amount buttons', 'flx-donate' ), __( 'Quantity options as large amount buttons (1, 3, 5, 10 …) with the currency menu beside the heading and an "Other amount" field under them.', 'flx-donate' ) ),
		);
	}

	public static function pay_styles() {
		return array(
			'theme' => array( __( 'Theme', 'flx-donate' ), __( 'The look of WooCommerce and the theme.', 'flx-donate' ) ),
			'cards' => array( __( 'A · Side-by-side cards', 'flx-donate' ), __( 'Methods as cards with icons; the details of the picked one below.', 'flx-donate' ) ),
			'list'  => array( __( 'B · Plain list', 'flx-donate' ), __( 'Rows one under the other; the picked row opens.', 'flx-donate' ) ),
			'tabs'  => array( __( 'C · Segmented tabs', 'flx-donate' ), __( 'One row of tab buttons; the details of the picked one below.', 'flx-donate' ) ),
		);
	}

	public static function checkout_styles() {
		return array(
			'compact' => array( __( 'Two columns', 'flx-donate' ), __( 'Contact and payment as cards on the left; the summary, the terms box and the pay button on the right. On phones one column with a pay bar at the bottom.', 'flx-donate' ) ),
			'theme'   => array( __( 'Theme', 'flx-donate' ), __( 'The look of WooCommerce and the theme.', 'flx-donate' ) ),
		);
	}

	public static function section_labels() {
		return array(
			'options' => __( 'Options and amount', 'flx-donate' ),
			'who'     => __( 'On whose behalf', 'flx-donate' ),
			'cert'    => __( 'Certificate', 'flx-donate' ),
			'design'  => __( 'Certificate design', 'flx-donate' ),
			'monthly' => __( 'Repeat every month', 'flx-donate' ),
		);
	}

	/** Sanitised settings (also used for preset values). */
	public static function clean( array $in ) {
		$d   = self::defaults();
		$out = array();
		$out['form_style'] = isset( $in['form_style'], self::form_styles()[ $in['form_style'] ] ) ? (string) $in['form_style'] : $d['form_style'];
		$out['pay_style']  = isset( $in['pay_style'], self::pay_styles()[ $in['pay_style'] ] ) ? (string) $in['pay_style'] : $d['pay_style'];
		foreach ( array( 'primary', 'accent' ) as $k ) {
			$c         = trim( (string) ( $in[ $k ] ?? '' ) );
			$out[ $k ] = preg_match( '/^#[0-9a-fA-F]{6}$/', $c ) ? strtoupper( $c ) : '';
		}
		$r             = trim( (string) ( $in['radius'] ?? '' ) );
		$out['radius'] = '' === $r || ! is_numeric( $r ) ? '' : (string) max( 0, min( 28, (int) $r ) );
		$order         = array();
		foreach ( (array) ( $in['order'] ?? array() ) as $k ) {
			$k = sanitize_key( (string) $k );
			if ( in_array( $k, self::SECTIONS, true ) && ! in_array( $k, $order, true ) ) {
				$order[] = $k;
			}
		}
		foreach ( self::SECTIONS as $k ) {
			if ( ! in_array( $k, $order, true ) ) {
				$order[] = $k; // New or missing sections keep their default place at the end.
			}
		}
		$out['order']        = $order;
		$out['type_label']   = mb_substr( sanitize_text_field( (string) ( $in['type_label'] ?? '' ) ), 0, 60 );
		$out['option_label'] = mb_substr( sanitize_text_field( (string) ( $in['option_label'] ?? '' ) ), 0, 60 );
		$out['share_phone']  = array_key_exists( 'share_phone', $in ) ? ( empty( $in['share_phone'] ) ? 0 : 1 ) : $d['share_phone'];
		$out['opt_view']     = isset( $in['opt_view'], self::opt_views()[ $in['opt_view'] ] ) ? (string) $in['opt_view'] : $d['opt_view'];
		$out['fee_on']       = empty( $in['fee_on'] ) ? 0 : 1;
		$out['fee_checked']  = empty( $in['fee_checked'] ) ? 0 : 1;
		$out['checkout']     = isset( $in['checkout'], self::checkout_styles()[ $in['checkout'] ] ) ? (string) $in['checkout'] : $d['checkout'];
		$out['signup']       = array_key_exists( 'signup', $in ) ? ( empty( $in['signup'] ) ? 0 : 1 ) : $d['signup'];
		$out['hero']         = array_key_exists( 'hero', $in ) ? ( empty( $in['hero'] ) ? 0 : 1 ) : $d['hero'];
		$out['notes']        = array_key_exists( 'notes', $in ) ? ( empty( $in['notes'] ) ? 0 : 1 ) : $d['notes'];
		$out['quick'] = array();
		$quick        = $in['quick'] ?? array();
		foreach ( is_array( $quick ) ? $quick : preg_split( '/[\s,;]+/', (string) $quick ) as $q ) {
			$q = (int) $q;
			if ( $q >= 1 && $q <= 100000 && ! in_array( $q, $out['quick'], true ) && count( $out['quick'] ) < 8 ) {
				$out['quick'][] = $q;
			}
		}
		$out['quick_star']   = max( 0, min( 100000, (int) ( $in['quick_star'] ?? 0 ) ) );
		$out['period_tabs']  = empty( $in['period_tabs'] ) ? 0 : 1;
		$out['other_amount'] = empty( $in['other_amount'] ) ? 0 : 1;
		$out['min_amount']   = round( max( 0, min( 1000000, (float) str_replace( ',', '.', (string) ( $in['min_amount'] ?? 0 ) ) ) ), 2 );
		$out['min_amounts']  = array();
		foreach ( (array) ( $in['min_amounts'] ?? array() ) as $c => $v ) {
			$c = strtoupper( preg_replace( '/[^A-Za-z]/', '', (string) $c ) );
			$v = round( max( 0, min( 1000000, (float) str_replace( ',', '.', (string) $v ) ) ), 2 );
			if ( 3 === strlen( $c ) && $v > 0 ) {
				$out['min_amounts'][ $c ] = $v;
			}
		}
		foreach ( array( 'coupons', 'card_first', 'addresses', 'sticky_bar', 'lean' ) as $k ) {
			$out[ $k ] = array_key_exists( $k, $in ) ? ( empty( $in[ $k ] ) ? 0 : 1 ) : $d[ $k ];
		}
		/* 2.33.0: quick amounts per currency; a missing key keeps the built-in lists, an empty list = no buttons. */
		$out['amount_presets'] = array();
		$ap                    = array_key_exists( 'amount_presets', $in ) ? (array) $in['amount_presets'] : $d['amount_presets'];
		foreach ( $ap as $c => $list ) {
			$c = strtoupper( preg_replace( '/[^A-Za-z]/', '', (string) $c ) );
			if ( 3 !== strlen( $c ) ) {
				continue;
			}
			$vals = array();
			foreach ( is_array( $list ) ? $list : preg_split( '/[\s,;]+/', (string) $list ) as $v ) {
				$v = round( (float) trim( (string) $v ), 2 );
				if ( $v > 0 && $v <= 1000000 && ! in_array( $v, $vals, true ) && count( $vals ) < 6 ) {
					$vals[] = $v;
				}
			}
			$out['amount_presets'][ $c ] = $vals;
		}
		$out['texts'] = array();
		foreach ( (array) ( $in['texts'] ?? array() ) as $lang => $row ) {
			$lang = strtolower( preg_replace( '/[^A-Za-z_-]/', '', (string) $lang ) );
			if ( '' === $lang || strlen( $lang ) > 10 || ! is_array( $row ) ) {
				continue;
			}
			foreach ( array_keys( self::text_keys() ) as $k ) {
				$v = mb_substr( sanitize_text_field( (string) ( $row[ $k ] ?? '' ) ), 0, 60 );
				if ( '' !== $v ) {
					$out['texts'][ $lang ][ $k ] = $v;
				}
			}
		}
		$out['fee_rates']    = array();
		foreach ( (array) ( $in['fee_rates'] ?? array() ) as $gw => $r ) {
			$gw  = sanitize_key( (string) $gw );
			$r   = (array) $r;
			$pct = round( max( 0, min( 20, (float) str_replace( ',', '.', (string) ( $r['pct'] ?? 0 ) ) ) ), 2 );
			$fix = round( max( 0, min( 100, (float) str_replace( ',', '.', (string) ( $r['fixed'] ?? 0 ) ) ) ), 2 );
			if ( '' !== $gw && ( $pct > 0 || $fix > 0 ) ) {
				$out['fee_rates'][ $gw ] = array( 'pct' => $pct, 'fixed' => $fix );
			}
		}
		return $out;
	}

	/* ---------- Front end ---------- */

	/** Classes for the form wrapper. */
	public static function form_class() {
		return 'flxwb--' . self::get( 'form_style' ) . ( self::get( 'sticky_bar' ) ? '' : ' flxwb--nostick' );
	}

	/** CSS variables (inline style on the form wrapper and the checkout body). */
	public static function vars() {
		$s   = self::get();
		$css = '';
		if ( '' !== $s['primary'] ) {
			$css .= '--w-primary:' . $s['primary'] . ';--w-primary-dark:' . $s['primary'] . ';--flxb-l-p:' . $s['primary'] . ';';
		}
		if ( '' !== $s['accent'] ) {
			$css .= '--w-accent:' . $s['accent'] . ';--flxb-l-a:' . $s['accent'] . ';';
		}
		if ( '' !== $s['radius'] ) {
			$r    = (int) $s['radius'];
			$css .= '--w-radius:' . $r . 'px;--w-r1:' . round( $r * .6 ) . 'px;--w-r2:' . round( $r * .75 ) . 'px;--w-r3:' . round( $r * .875 ) . 'px;--flxb-l-r:' . $r . 'px;';
		}
		return $css;
	}

	public static function enqueue_form() {
		wp_enqueue_style( 'flxwb-look', FLXB_URL . 'assets/wc/look.css', array( 'flxwb-front' ), FLXB_VERSION );
	}

	/** Checkout: payment layout class. */
	public static function body_class( $c ) {
		if ( ! self::get( 'sticky_bar' ) ) {
			$c[] = 'flxb-nostick';
		}
		$p = self::get( 'pay_style' );
		if ( 'theme' !== $p && function_exists( 'is_checkout' ) && is_checkout() && ! is_wc_endpoint_url() ) {
			$c[] = 'flxb-pay';
			$c[] = 'flxb-pay-' . $p;
		}
		return $c;
	}

	/**
	 * Gateway icons on the payment cards: [ icon => [ gateway ids ] ]; methods not listed get the card icon.
	 * Filter: flxb_pay_icons.
	 */
	public static function pay_icons() {
		return (array) apply_filters(
			'flxb_pay_icons',
			array(
				'bank'   => array( 'flxb_havale', 'bacs', 'flxb_bank' ),
				'paypal' => array( 'ppcp-gateway', 'paypal', 'ppec_paypal', 'ppcp' ),
				'cash'   => array( 'cod', 'cheque' ),
			)
		);
	}

	public static function checkout_assets() {
		if ( 'theme' === self::get( 'pay_style' ) || ! function_exists( 'is_checkout' ) || ! is_checkout() || is_wc_endpoint_url() ) {
			return;
		}
		wp_enqueue_style( 'flxb-look-pay', FLXB_URL . 'assets/wc/look-pay.css', array(), FLXB_VERSION );
		$css = 'body.flxb-pay{' . self::vars() . '}';
		foreach ( self::pay_icons() as $icon => $ids ) {
			$sel = array();
			foreach ( (array) $ids as $id ) {
				$sel[] = 'body.flxb-pay label[for="radio-control-wc-payment-method-options-' . sanitize_key( (string) $id ) . '"]';
			}
			if ( $sel ) {
				$css .= implode( ',', $sel ) . '{--flxb-pi:var(--flxb-pi-' . sanitize_key( $icon ) . ',var(--flxb-pi-card))}';
			}
		}
		wp_add_inline_style( 'flxb-look-pay', $css );
		wp_enqueue_script( 'flxb-look-pay', FLXB_URL . 'assets/wc/look-pay.js', array(), FLXB_VERSION, true );
	}

	/* ---------- Settings › Appearance ---------- */

	public static function tab( $tabs ) {
		$out = array();
		foreach ( (array) $tabs as $k => $v ) {
			$out[ $k ] = $v;
			if ( 'general' === $k ) {
				$out['look'] = __( 'Appearance', 'flx-donate' );
			}
		}
		if ( ! isset( $out['look'] ) ) {
			$out['look'] = __( 'Appearance', 'flx-donate' );
		}
		return $out;
	}

	/** Preset / AI schema (Flux Setup). */
	public static function schema( $s ) {
		$s[ self::OPTION ] = array(
			'label'  => 'Flux Donate · Appearance',
			'fields' => array(
				'form_style'   => array( 'type' => 'enum', 'enum' => array_keys( self::form_styles() ), 'default' => 'classic', 'desc' => 'Donation form layout: classic one card, steps (numbered steps + summary), panel (type list left, details right), cards (picture cards).' ),
				'pay_style'    => array( 'type' => 'enum', 'enum' => array_keys( self::pay_styles() ), 'default' => 'theme', 'desc' => 'Checkout payment options: theme (WooCommerce look), cards (side by side), list (plain rows), tabs (segmented buttons).' ),
				'primary'      => array( 'type' => 'color', 'default' => '', 'desc' => 'Main colour #RRGGBB of the form and payment options; empty = theme colour.' ),
				'accent'       => array( 'type' => 'color', 'default' => '', 'desc' => 'Accent colour #RRGGBB (buttons in some layouts, highlights); empty = theme colour.' ),
				'radius'       => array( 'type' => 'string', 'default' => '', 'desc' => 'Corner radius in px (0-28); empty = theme.' ),
				'order'        => array( 'type' => 'list', 'default' => self::SECTIONS, 'desc' => 'Order of the form sections: options, who, cert, design, monthly.' ),
				'type_label'   => array( 'type' => 'string', 'default' => '', 'desc' => 'Heading over the donation type choice (steps / cards layouts).' ),
				'option_label' => array( 'type' => 'string', 'default' => '', 'desc' => 'Heading over the options of a type; empty = built-in text.' ),
				'share_phone'  => array( 'type' => 'bool', 'default' => true, 'desc' => 'Proxy (sacrifice) types: a phone field on every share card.' ),
				'opt_view'     => array( 'type' => 'enum', 'enum' => array_keys( self::opt_views() ), 'default' => 'list', 'desc' => 'Options of a type: list (one under the other), select (one row: drop-down + quantity), smart (list until a pick, then one row; the rest of the form opens after the pick), amounts (quantity options as amount buttons + currency menu + "Other amount" field).' ),
				'fee_on'       => array( 'type' => 'bool', 'default' => false, 'desc' => 'Show the "I will cover the transaction fee" box on the donation form.' ),
				'fee_checked'  => array( 'type' => 'bool', 'default' => false, 'desc' => 'The transaction fee box is ticked by default.' ),
				'checkout'     => array( 'type' => 'enum', 'enum' => array_keys( self::checkout_styles() ), 'default' => 'compact', 'desc' => 'Checkout page layout: compact (two columns, sections as cards, terms + pay button in the summary) or theme.' ),
				'hero'         => array( 'type' => 'bool', 'default' => true, 'desc' => 'Steps layout: a photo band with the page title over the form (skipped when the page starts with a cover block).' ),
				'notes'        => array( 'type' => 'bool', 'default' => true, 'desc' => 'Checkout: the "Add a note to your order" box.' ),
				'signup'       => array( 'type' => 'bool', 'default' => true, 'desc' => 'Guests can tick "Create an account" at the checkout (the password is e-mailed).' ),
				'quick'        => array( 'type' => 'list', 'default' => array(), 'desc' => 'Quick quantity buttons of a quantity option, e.g. [1,3,5,10]; empty = built-in.' ),
				'quick_star'   => array( 'type' => 'int', 'default' => 0, 'desc' => 'Amount buttons view: the quantity that carries the "Most chosen" badge (0 = none).' ),
				'period_tabs'  => array( 'type' => 'bool', 'default' => false, 'desc' => '"One-time donation / Monthly donation" tabs over the form (shown when a payment method can take monthly payments) instead of the "Repeat every month" box.' ),
				'other_amount' => array( 'type' => 'bool', 'default' => false, 'desc' => 'Types shown on the form also take a hand-written amount ("Other amount"), without turning it on for every type.' ),
				'min_amount'   => array( 'type' => 'number', 'default' => 0, 'desc' => 'Lowest hand-written amount in the store currency for types that set none (0 = no limit). The warning shows under the field when the donor continues.' ),
				'min_amounts'  => array( 'type' => 'object', 'default' => array(), 'desc' => 'Lowest hand-written amount per extra currency: { "USD": 5, "EUR": 5 }.' ),
				'coupons'      => array( 'type' => 'bool', 'default' => true, 'desc' => 'Checkout of a donation-only cart: the "Add a coupon" box.' ),
				'sticky_bar'   => array( 'type' => 'bool', 'default' => true, 'desc' => 'Phones: the total and the button stay fixed at the bottom of the form and the checkout.' ),
				'lean'         => array( 'type' => 'bool', 'default' => false, 'desc' => 'Short checkout (compact layout): name, phone and e-mail on top (phone and e-mail both required, so the card form does not ask for the phone again); fewer notes under the card form and the pay button; no provider name in the "Secure payment" badge.' ),
				'card_first'   => array( 'type' => 'bool', 'default' => true, 'desc' => 'Checkout: card methods come before bank transfer and cash.' ),
				'addresses'    => array( 'type' => 'bool', 'default' => true, 'desc' => 'Address book: My Account › Addresses and the saved addresses at the checkout. Off = the site asks for no address anywhere.' ),
				'amount_presets' => array( 'type' => 'object', 'default' => self::AMOUNT_PRESETS, 'desc' => 'Quick amount buttons of a free (hand-written) amount per currency, beside an "Other amount" button: { "EUR": [25,50,75], "TRY": [150,300,500] }. A type\'s own preset amounts win; an empty list = no buttons in that currency.' ),
				'texts'          => array( 'type' => 'object', 'default' => array(), 'desc' => 'Form headings per language (Flux Lang code): { "en": { "type_label": "Donation type", "option_label": "", "amount_label": "Donation amount", "other_label": "Other amount" } }. Empty = the plugin\'s translated text.' ),
				'fee_rates'    => array( 'type' => 'object', 'default' => array(), 'desc' => 'Transaction fee per payment method: { "gateway id": { "pct": 2.9, "fixed": 0.25 } } (fixed in the store currency).' ),
			),
		);
		return $s;
	}

	private static function thumb( $kind, $key ) {
		$file = 'assets/wc/img/look/' . $kind . '-' . $key . '.png';
		return file_exists( FLXB_DIR . $file ) ? '<img src="' . esc_url( FLXB_URL . $file ) . '" alt="" loading="lazy">' : '<span class="flxb-look__ph"></span>';
	}

	public static function render_tab() {
		$s    = self::get();
		$page = (int) FLXB_WC::setting( 'page_id' );
		echo '<form class="flxb-form flxb-look" method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="flxb_look_save">';
		wp_nonce_field( 'flxb_look_save' );

		echo '<section class="flxb-card"><div class="flxb-card__head"><div><h2 class="flxb-card__title">' . esc_html__( 'Donation form', 'flx-donate' ) . '</h2><p class="flxb-card__hint">' . esc_html__( 'How the "Donation options" block looks on the site. Prices, options and names are set under Donation types.', 'flx-donate' ) . '</p></div>';
		if ( $page && get_permalink( $page ) ) {
			echo '<a class="flxb-btn flxb-btn--sm" href="' . esc_url( get_permalink( $page ) ) . '" target="_blank" rel="noopener">' . esc_html__( 'View the page', 'flx-donate' ) . '</a>';
		}
		echo '</div><div class="flxb-look__grid">';
		foreach ( self::form_styles() as $k => $v ) {
			echo '<label class="flxb-look__opt"><input type="radio" name="form_style" value="' . esc_attr( $k ) . '"' . checked( $s['form_style'], $k, false ) . '>' . self::thumb( 'form', $k ) . '<strong>' . esc_html( $v[0] ) . '</strong><span>' . esc_html( $v[1] ) . '</span></label>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo '</div>';

		echo '<div class="flxb-fields-2">';
		echo '<div class="flxb-field"><label for="flxb-look-tl">' . esc_html__( 'Heading over the types', 'flx-donate' ) . '</label><input id="flxb-look-tl" type="text" name="type_label" maxlength="60" value="' . esc_attr( $s['type_label'] ) . '" placeholder="' . esc_attr__( 'Donation type', 'flx-donate' ) . '"><p class="flxb-help">' . esc_html__( 'Shown in the A and C layouts.', 'flx-donate' ) . '</p></div>';
		echo '<div class="flxb-field"><label for="flxb-look-ol">' . esc_html__( 'Heading over the options', 'flx-donate' ) . '</label><input id="flxb-look-ol" type="text" name="option_label" maxlength="60" value="' . esc_attr( $s['option_label'] ) . '" placeholder="' . esc_attr__( 'Choose an option', 'flx-donate' ) . '"></div>';
		echo '</div>';

		echo '<div class="flxb-field"><span class="flxb-label">' . esc_html__( 'How the options are shown', 'flx-donate' ) . '</span><div class="flxb-look__grid flxb-look__grid--text">';
		foreach ( self::opt_views() as $k => $v ) {
			echo '<label class="flxb-look__opt"><input type="radio" name="opt_view" value="' . esc_attr( $k ) . '"' . checked( $s['opt_view'], $k, false ) . '><strong>' . esc_html( $v[0] ) . '</strong><span>' . esc_html( $v[1] ) . '</span></label>';
		}
		echo '</div></div>';

		$base_sym = html_entity_decode( get_woocommerce_currency_symbol(), ENT_QUOTES, 'UTF-8' );
		echo '<div class="flxb-fields-2">';
		echo '<div class="flxb-field"><label for="flxb-look-q">' . esc_html__( 'Quick quantities', 'flx-donate' ) . '</label><input id="flxb-look-q" type="text" name="quick" value="' . esc_attr( implode( ', ', $s['quick'] ) ) . '" placeholder="1, 3, 5, 10"><p class="flxb-help">' . esc_html__( 'Buttons of an option with a quantity, comma separated. Empty = the built-in list.', 'flx-donate' ) . '</p></div>';
		echo '<div class="flxb-field"><label for="flxb-look-qs">' . esc_html__( '"Most chosen" badge on', 'flx-donate' ) . '</label><input id="flxb-look-qs" type="number" name="quick_star" min="0" step="1" style="width:110px" value="' . esc_attr( $s['quick_star'] ? (string) $s['quick_star'] : '' ) . '" placeholder="0"><p class="flxb-help">' . esc_html__( 'The quantity that is highlighted in the amount buttons view. Empty = none.', 'flx-donate' ) . '</p></div>';
		echo '</div>';
		echo '<label class="flxb-check"><input type="checkbox" name="other_amount" value="1"' . checked( (int) $s['other_amount'], 1, false ) . '> ' . esc_html__( 'Donors can also write their own amount ("Other amount") for the types on the form', 'flx-donate' ) . '</label>';
		echo '<div class="flxb-fields-2">';
		echo '<div class="flxb-field"><label for="flxb-look-min">' . esc_html( sprintf( /* translators: %s: currency symbol */ __( 'Lowest own amount (%s)', 'flx-donate' ), $base_sym ) ) . '</label><input id="flxb-look-min" type="number" name="min_amount" min="0" step="0.01" style="width:140px" value="' . esc_attr( $s['min_amount'] > 0 ? (string) $s['min_amount'] : '' ) . '" placeholder="0"><p class="flxb-help">' . esc_html__( 'Used when the donation type sets no minimum. It is not shown up front: a warning appears under the field when a lower amount is sent.', 'flx-donate' ) . '</p></div>';
		$others = class_exists( 'FLXB_WC_Currency' ) ? array_diff( FLXB_WC_Currency::codes(), array( FLXB_WC_Currency::base() ) ) : array();
		if ( $others ) {
			echo '<div class="flxb-field"><span class="flxb-label">' . esc_html__( 'Lowest own amount in the other currencies', 'flx-donate' ) . '</span><span class="flxb-look__mins">';
			foreach ( $others as $c ) {
				echo '<label>' . esc_html( $c ) . ' <input type="number" name="min_amounts[' . esc_attr( $c ) . ']" min="0" step="0.01" value="' . esc_attr( isset( $s['min_amounts'][ $c ] ) ? (string) $s['min_amounts'][ $c ] : '' ) . '" placeholder="0"></label>';
			}
			echo '</span></div>';
		}
		echo '</div>';
		echo '<div class="flxb-field"><span class="flxb-label">' . esc_html__( 'Quick amounts', 'flx-donate' ) . '</span><span class="flxb-look__mins">';
		$codes = array_unique( array_merge( class_exists( 'FLXB_WC_Currency' ) ? (array) FLXB_WC_Currency::codes() : array(), array( function_exists( 'get_woocommerce_currency' ) ? get_woocommerce_currency() : 'EUR' ) ) );
		foreach ( $codes as $c ) {
			$list = (array) ( $s['amount_presets'][ $c ] ?? array() );
			echo '<label>' . esc_html( $c ) . ' <input type="text" name="amount_presets[' . esc_attr( $c ) . ']" style="width:150px" value="' . esc_attr( implode( ', ', $list ) ) . '" placeholder="' . esc_attr( implode( ', ', self::AMOUNT_PRESETS[ $c ] ?? array( 25, 50, 75 ) ) ) . '"></label>';
		}
		echo '</span><p class="flxb-help">' . esc_html__( 'Amount buttons of types that take an amount written by the donor, with an "Other amount" button beside them. Comma separated; empty = no buttons in that currency. Amounts set on a donation type win.', 'flx-donate' ) . '</p></div>';
		echo '<label class="flxb-check"><input type="checkbox" name="period_tabs" value="1"' . checked( (int) $s['period_tabs'], 1, false ) . '> ' . esc_html__( '"One-time donation / Monthly donation" tabs over the form (shown when a payment method can take monthly payments)', 'flx-donate' ) . '</label>';

		echo '<div class="flxb-field"><span class="flxb-label">' . esc_html__( 'Texts per language', 'flx-donate' ) . '</span><table class="flxb-look__fees flxb-look__texts"><thead><tr><th>' . esc_html__( 'Language', 'flx-donate' ) . '</th>';
		foreach ( self::text_keys() as $l ) {
			echo '<th>' . esc_html( $l ) . '</th>';
		}
		echo '</tr></thead><tbody>';
		foreach ( self::langs() as $code => $name ) {
			echo '<tr><td>' . esc_html( $name ) . ' <code>' . esc_html( $code ) . '</code></td>';
			foreach ( array_keys( self::text_keys() ) as $k ) {
				echo '<td><input type="text" maxlength="60" name="texts[' . esc_attr( $code ) . '][' . esc_attr( $k ) . ']" value="' . esc_attr( (string) ( $s['texts'][ $code ][ $k ] ?? '' ) ) . '"></td>';
			}
			echo '</tr>';
		}
		echo '</tbody></table><p class="flxb-help">' . esc_html__( 'Empty = the built-in text in the visitor\'s language. A preset can fill these.', 'flx-donate' ) . '</p></div>';
		echo '<div class="flxb-field"><span class="flxb-label">' . esc_html__( 'Order of the sections', 'flx-donate' ) . '</span><ol class="flxb-look__order" data-flxb-look-order>';
		$labels = self::section_labels();
		foreach ( $s['order'] as $k ) {
			echo '<li><input type="hidden" name="order[]" value="' . esc_attr( $k ) . '"><span>' . esc_html( $labels[ $k ] ) . '</span><button type="button" class="flxb-iconbtn" data-up aria-label="' . esc_attr__( 'Move up', 'flx-donate' ) . '">↑</button><button type="button" class="flxb-iconbtn" data-down aria-label="' . esc_attr__( 'Move down', 'flx-donate' ) . '">↓</button></li>';
		}
		echo '</ol><p class="flxb-help">' . esc_html__( 'The type choice is always first and the total always last. Sections a type does not use are skipped.', 'flx-donate' ) . '</p></div>';
		echo '<label class="flxb-check"><input type="checkbox" name="hero" value="1"' . checked( (int) $s['hero'], 1, false ) . '> ' . esc_html__( 'A · Steps: photo band with the page title over the form (the type picture)', 'flx-donate' ) . '</label>';
		echo '<label class="flxb-check"><input type="checkbox" name="share_phone" value="1"' . checked( (int) $s['share_phone'], 1, false ) . '> ' . esc_html__( 'Ask a phone number for every share (types with a proxy). The video or certificate of that share can be sent there too.', 'flx-donate' ) . '</label>';
		echo '</section>';

		echo '<section class="flxb-card"><div class="flxb-card__head"><div><h2 class="flxb-card__title">' . esc_html__( 'Payment options at the checkout', 'flx-donate' ) . '</h2><p class="flxb-card__hint">' . esc_html__( 'How card, PayPal, bank transfer and the other methods are shown. The methods themselves are turned on under WooCommerce › Settings › Payments.', 'flx-donate' ) . '</p></div></div><div class="flxb-look__grid">';
		foreach ( self::pay_styles() as $k => $v ) {
			echo '<label class="flxb-look__opt"><input type="radio" name="pay_style" value="' . esc_attr( $k ) . '"' . checked( $s['pay_style'], $k, false ) . '>' . self::thumb( 'pay', $k ) . '<strong>' . esc_html( $v[0] ) . '</strong><span>' . esc_html( $v[1] ) . '</span></label>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo '</div>';
		echo '<div class="flxb-field"><span class="flxb-label">' . esc_html__( 'Checkout page layout', 'flx-donate' ) . '</span><div class="flxb-look__grid flxb-look__grid--text">';
		foreach ( self::checkout_styles() as $k => $v ) {
			echo '<label class="flxb-look__opt"><input type="radio" name="checkout" value="' . esc_attr( $k ) . '"' . checked( $s['checkout'], $k, false ) . '><strong>' . esc_html( $v[0] ) . '</strong><span>' . esc_html( $v[1] ) . '</span></label>';
		}
		echo '</div></div>';
		echo '<label class="flxb-check"><input type="checkbox" name="notes" value="1"' . checked( (int) $s['notes'], 1, false ) . '> ' . esc_html__( 'Show "Add a note to your order" at the checkout', 'flx-donate' ) . '</label>';
		echo '<label class="flxb-check"><input type="checkbox" name="signup" value="1"' . checked( (int) $s['signup'], 1, false ) . '> ' . esc_html__( 'Guests can create an account at the checkout with the details they enter (the password is e-mailed to them)', 'flx-donate' ) . '</label>';
		echo '<label class="flxb-check"><input type="checkbox" name="sticky_bar" value="1"' . checked( (int) $s['sticky_bar'], 1, false ) . '> ' . esc_html__( 'On phones keep the total and the button fixed at the bottom (form and checkout)', 'flx-donate' ) . '</label>';
		echo '<label class="flxb-check"><input type="checkbox" name="card_first" value="1"' . checked( (int) $s['card_first'], 1, false ) . '> ' . esc_html__( 'Card payment comes first, before bank transfer', 'flx-donate' ) . '</label>';
		echo '<label class="flxb-check"><input type="checkbox" name="lean" value="1"' . checked( (int) $s['lean'], 1, false ) . '> ' . esc_html__( 'Short checkout: phone and e-mail both asked at the top, fewer notes under the card form', 'flx-donate' ) . '</label>';
		echo '<label class="flxb-check"><input type="checkbox" name="coupons" value="1"' . checked( (int) $s['coupons'], 1, false ) . '> ' . esc_html__( 'Show the coupon box when the cart holds only donations', 'flx-donate' ) . '</label>';
		echo '<label class="flxb-check"><input type="checkbox" name="addresses" value="1"' . checked( (int) $s['addresses'], 1, false ) . '> ' . esc_html__( 'Address book: donors keep addresses under My Account and pick them at the checkout (turn off when you post nothing)', 'flx-donate' ) . '</label>';
		echo '</section>';

		echo '<section class="flxb-card"><div class="flxb-card__head"><div><h2 class="flxb-card__title">' . esc_html__( 'Colours and corners', 'flx-donate' ) . '</h2><p class="flxb-card__hint">' . esc_html__( 'Used by the form and the payment options. Empty fields follow the theme.', 'flx-donate' ) . '</p></div></div><div class="flxb-fields-2">';
		foreach ( array( 'primary' => __( 'Main colour', 'flx-donate' ), 'accent' => __( 'Accent colour', 'flx-donate' ) ) as $k => $l ) {
			echo '<div class="flxb-field"><label for="flxb-look-' . esc_attr( $k ) . '">' . esc_html( $l ) . '</label><span class="flxb-look__color"><input type="color" value="' . esc_attr( '' !== $s[ $k ] ? $s[ $k ] : '#1F2937' ) . '" data-flxb-color="flxb-look-' . esc_attr( $k ) . '" aria-hidden="true" tabindex="-1"><input id="flxb-look-' . esc_attr( $k ) . '" type="text" name="' . esc_attr( $k ) . '" value="' . esc_attr( $s[ $k ] ) . '" maxlength="7" placeholder="' . esc_attr__( 'Theme', 'flx-donate' ) . '" pattern="#[0-9a-fA-F]{6}"></span></div>';
		}
		echo '<div class="flxb-field"><label for="flxb-look-r">' . esc_html__( 'Corner radius (px)', 'flx-donate' ) . '</label><input id="flxb-look-r" type="number" name="radius" min="0" max="28" step="1" style="width:110px" value="' . esc_attr( $s['radius'] ) . '" placeholder="' . esc_attr__( 'Theme', 'flx-donate' ) . '"><p class="flxb-help">' . esc_html__( '0 = square, 4 = plain corporate, 16 = round.', 'flx-donate' ) . '</p></div>';
		echo '</div></section>';

		echo '<section class="flxb-card"><div class="flxb-card__head"><div><h2 class="flxb-card__title">' . esc_html__( 'Transaction fee', 'flx-donate' ) . '</h2><p class="flxb-card__hint">' . esc_html__( 'Donors can choose to also pay the fee of the payment method, so the whole donation reaches you. The fee is added at the checkout for the method they pick.', 'flx-donate' ) . '</p></div></div>';
		echo '<label class="flxb-check"><input type="checkbox" name="fee_on" value="1"' . checked( (int) $s['fee_on'], 1, false ) . '> ' . esc_html__( 'Show "I will cover the transaction fee" on the donation form', 'flx-donate' ) . '</label>';
		echo '<label class="flxb-check"><input type="checkbox" name="fee_checked" value="1"' . checked( (int) $s['fee_checked'], 1, false ) . '> ' . esc_html__( 'Ticked by default', 'flx-donate' ) . '</label>';
		echo '<table class="flxb-look__fees"><thead><tr><th>' . esc_html__( 'Payment method', 'flx-donate' ) . '</th><th>%</th><th>' . esc_html__( 'Fixed', 'flx-donate' ) . ' (' . esc_html( html_entity_decode( get_woocommerce_currency_symbol(), ENT_QUOTES, 'UTF-8' ) ) . ')</th></tr></thead><tbody>';
		foreach ( FLXB_WC_Fee::gateways() as $id => $title ) {
			$r = $s['fee_rates'][ $id ] ?? array( 'pct' => '', 'fixed' => '' );
			echo '<tr><td>' . esc_html( $title ) . ' <code>' . esc_html( $id ) . '</code></td><td><input type="number" step="0.01" min="0" max="20" name="fee_rates[' . esc_attr( $id ) . '][pct]" value="' . esc_attr( (string) $r['pct'] ) . '" placeholder="0"></td><td><input type="number" step="0.01" min="0" max="100" name="fee_rates[' . esc_attr( $id ) . '][fixed]" value="' . esc_attr( (string) $r['fixed'] ) . '" placeholder="0"></td></tr>';
		}
		echo '</tbody></table><p class="flxb-help">' . esc_html__( 'Empty or 0 = no fee for that method (for example bank transfer). Fee = donation × % + fixed.', 'flx-donate' ) . '</p></section>';

		echo '<div class="flxb-formactions"><button type="submit" class="flxb-btn flxb-btn--primary">' . esc_html__( 'Save settings', 'flx-donate' ) . '</button></div></form>';
		?>
<style>
.flxb-look .flxb-card{margin-bottom:16px}
.flxb-look__grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;margin:6px 0 18px}
.flxb-look__opt{display:flex;flex-direction:column;gap:6px;padding:10px;border:1px solid var(--flxb-line,#dcdcde);border-radius:10px;background:#fff;cursor:pointer}
.flxb-look__opt:has(input:checked){border-color:var(--flxb-primary,#2271b1);box-shadow:0 0 0 2px var(--flxb-primary,#2271b1)}
.flxb-look__opt input{position:absolute;opacity:0}
.flxb-look__opt img,.flxb-look__ph{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;border-radius:6px;border:1px solid #f0f0f1;background:#f6f7f7}
.flxb-look__opt span{color:#646970;font-size:12.5px;line-height:1.45}
.flxb-look__order{margin:6px 0 0;padding:0;list-style:none;max-width:420px;counter-reset:o}
.flxb-look__order li{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #dcdcde;border-radius:8px;margin-bottom:6px;background:#fff}
.flxb-look__order li span{flex:1}
.flxb-look__order li span::before{counter-increment:o;content:counter(o) ". ";color:#646970}
.flxb-look__color{display:flex;gap:8px;align-items:center}
.flxb-look__grid--text{margin:6px 0 4px}
.flxb-look .flxb-check{display:flex;gap:8px;align-items:center;margin:6px 0}
.flxb-look__grid--text strong{font-size:13.5px}
.flxb-look__fees{border-collapse:collapse;margin:10px 0 4px;min-width:min(520px,100%)}
.flxb-look__fees th,.flxb-look__fees td{text-align:left;padding:7px 10px;border-bottom:1px solid #f0f0f1;font-size:13px}
.flxb-look__fees input{width:96px}
.flxb-look__fees code{font-size:11px;color:#8c8f94;background:none;padding:0}
.flxb-look__color input[type=color]{width:42px;height:36px;padding:2px;border:1px solid #dcdcde;border-radius:6px;background:#fff}
.flxb-look__color input[type=text]{width:120px}
.flxb-look__mins{display:flex;flex-wrap:wrap;gap:12px}
.flxb-look__mins input{width:90px}
.flxb-look__texts input{width:150px}
.flxb-look__texts th{font-weight:600}
</style>
<script>
(function(){
	document.querySelectorAll('[data-flxb-look-order]').forEach(function(ol){
		ol.addEventListener('click',function(e){
			var b=e.target.closest('button');if(!b)return;var li=b.closest('li');
			if(b.hasAttribute('data-up')&&li.previousElementSibling)li.parentNode.insertBefore(li,li.previousElementSibling);
			if(b.hasAttribute('data-down')&&li.nextElementSibling)li.parentNode.insertBefore(li.nextElementSibling,li);
			b.focus();
		});
	});
	document.querySelectorAll('[data-flxb-color]').forEach(function(c){
		var t=document.getElementById(c.getAttribute('data-flxb-color'));if(!t)return;
		c.addEventListener('input',function(){t.value=c.value.toUpperCase();});
		t.addEventListener('input',function(){if(/^#[0-9a-f]{6}$/i.test(t.value))c.value=t.value;});
	});
})();
</script>
		<?php
	}

	public static function save() {
		if ( ! flxb_can_manage() ) {
			FLXB_Admin::deny();
		}
		check_admin_referer( 'flxb_look_save' );
		$in = wp_unslash( $_POST ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- cleaned in clean()
		$in = is_array( $in ) ? $in : array();
		$in['share_phone'] = ! empty( $in['share_phone'] ) ? 1 : 0;
		$in['fee_on']      = ! empty( $in['fee_on'] ) ? 1 : 0;
		$in['fee_checked'] = ! empty( $in['fee_checked'] ) ? 1 : 0;
		$in['signup']      = ! empty( $in['signup'] ) ? 1 : 0;
		$in['hero']        = ! empty( $in['hero'] ) ? 1 : 0;
		$in['notes']       = ! empty( $in['notes'] ) ? 1 : 0;
		foreach ( array( 'period_tabs', 'other_amount', 'coupons', 'card_first', 'addresses', 'sticky_bar', 'lean' ) as $k ) {
			$in[ $k ] = ! empty( $in[ $k ] ) ? 1 : 0;
		}
		update_option( self::OPTION, self::clean( $in ), false );
		self::flush();
		FLXB_Admin::redirect( 'flxb-settings', array( 'tab' => 'look', 'flxb_msg' => 'saved' ) );
	}
}
