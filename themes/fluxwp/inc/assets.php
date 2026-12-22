<?php
/**
 * Front-end assets: every page gets only the CSS and JS it needs.
 *
 * CSS lives in assets/css/parts/*.css (built by tools/css.py). In a block theme WordPress renders the page before
 * wp_head(), so the finished HTML is known when styles are enqueued: a part is loaded when one of its words
 * (header line "needs:") is in that HTML or in the body classes. tools/css.py --check guarantees that no rule of a
 * part can match without one of them, so a part that is left out never changes how the page looks.
 *
 * - `fluxwp` stays the handle everybody else builds on: it has no file, carries the inline styles and depends on the
 *   parts. Dequeue it and every part goes with it; `wp_add_inline_style( 'fluxwp', … )` still prints after all parts.
 * - Small parts are printed in the page, larger ones are files.
 * - Windows that open later (search, sign-in, cookie notice, mini cart) are printed switched off at their place in the
 *   cascade; main.js switches them on at the first interaction, or right before the window opens.
 * - No page HTML at that point (a plugin that prints its own page): the full theme.min.css is used, as before.
 *
 * Filters: flx_css_parts( string[] $names, string $html ) to add parts; flx_css_split( bool ) to always use the full file.
 *
 * @package fluxwp
 */

defined( 'ABSPATH' ) || exit;

/** Parts up to this size are printed in the page (bytes), and all of them together at most this much. */
const FLX_CSS_INLINE_MAX   = 6144;
const FLX_CSS_INLINE_TOTAL = 20480;

/** Theme CSS/JS file URI; the version is added by the enqueue functions. */
function flx_asset_uri( string $file ): string {
	return get_theme_file_uri( 'assets/' . $file );
}

/**
 * The page's HTML and body classes, or '' when WordPress has not rendered the page yet.
 * The mini cart prints its closed drawer into every header; it is left out so it does not pull in the cart styles.
 */
function flx_page_html(): string {
	static $html = null;
	if ( null === $html ) {
		$html = isset( $GLOBALS['template_html'] ) && is_string( $GLOBALS['template_html'] ) ? $GLOBALS['template_html'] : '';
		if ( '' !== $html ) {
			if ( ! empty( $GLOBALS['flx_mini_cart_html'] ) ) {
				$html = str_replace( $GLOBALS['flx_mini_cart_html'], '', $html );
			}
			$html .= '<body class="' . implode( ' ', get_body_class() ) . '">';
		}
	}
	return $html;
}
add_filter(
	'render_block_woocommerce/mini-cart',
	static function ( $html ) {
		$GLOBALS['flx_mini_cart_html'] = (string) $html;
		return $html;
	},
	PHP_INT_MAX
);

/** Is one of the words in the HTML? "=name" is an exact class name, anything else is plain text. */
function flx_html_has( string $html, array $words ): bool {
	foreach ( $words as $word ) {
		if ( '=' === $word[0] ) {
			$name = preg_quote( substr( $word, 1 ), '/' );
			if ( preg_match( '/(?:class|id)=["\'][^"\']*(?<![\w-])' . $name . '(?![\w-])/', $html ) ) {
				return true;
			}
		} elseif ( false !== strpos( $html, $word ) ) {
			return true;
		}
	}
	return false;
}

/** A brand plugin (flx-preset-*) may use any --flx-i-* icon variable from its own style file. */
function flx_brand_active(): bool {
	foreach ( (array) get_option( 'active_plugins', array() ) as $file ) {
		if ( 0 === strpos( (string) $file, 'flx-preset-' ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Parts of this page in cascade order: name => true (on) or false (printed switched off).
 *
 * @return array<string,bool>
 */
function flx_css_plan( string $html ): array {
	$parts = require get_theme_file_path( 'assets/css/parts/parts.php' );
	$extra = (array) apply_filters( 'flx_css_parts', flx_brand_active() ? array( 'icons' ) : array(), $html );
	$later = array(
		'search' => false !== strpos( $html, 'wp-block-search__button' ),
		'cookie' => flx_cookie_active(),
		'cart'   => false !== strpos( $GLOBALS['flx_mini_cart_html'] ?? '', 'wc-block-mini-cart' ),
		'auth'   => flx_auth_window_active(),
	);
	$plan  = array();
	foreach ( $parts as $name => $part ) {
		if ( 'always' === $part['mode'] || in_array( $name, $extra, true ) || ( $part['needs'] && flx_html_has( $html, $part['needs'] ) ) ) {
			$plan[ $name ] = true;
		} elseif ( 'lazy' === $part['mode'] && ! empty( $later[ $name ] ) ) {
			$plan[ $name ] = false;
		}
	}
	return $plan;
}

/** Registers the `fluxwp` style with the parts this page needs. */
function flx_register_css(): void {
	$html = flx_page_html();
	if ( '' === $html || ! apply_filters( 'flx_css_split', true ) ) {
		wp_register_style( 'fluxwp', flx_asset_uri( 'css/theme.min.css' ), array(), FLX_VERSION );
		return;
	}
	$plan  = flx_css_plan( $html );
	$sizes = array();
	foreach ( array_keys( array_filter( $plan ) ) as $name ) {
		$sizes[ $name ] = (int) filesize( get_theme_file_path( 'assets/css/parts/' . $name . '.min.css' ) );
	}
	asort( $sizes );
	$inline = array();
	$total  = 0;
	foreach ( $sizes as $name => $size ) {
		$total += $size;
		if ( $size <= FLX_CSS_INLINE_MAX && $total <= FLX_CSS_INLINE_TOTAL ) {
			$inline[] = $name;
		}
	}
	$deps = array();
	foreach ( $plan as $name => $on ) {
		$handle = 'fluxwp-' . $name;
		$deps[] = $handle;
		if ( in_array( $name, $inline, true ) ) {
			wp_register_style( $handle, false, array(), FLX_VERSION );
			wp_add_inline_style( $handle, str_replace( 'url("../../', 'url("' . flx_asset_uri( '' ), trim( (string) file_get_contents( get_theme_file_path( 'assets/css/parts/' . $name . '.min.css' ) ) ) ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			continue;
		}
		wp_register_style( $handle, flx_asset_uri( 'css/parts/' . $name . '.min.css' ), array(), FLX_VERSION );
		if ( ! $on ) {
			wp_styles()->add_data( $handle, 'flx_later', $name );
		}
	}
	wp_register_style( 'fluxwp', false, $deps, FLX_VERSION );
}

/** A switched-off part: `disabled` keeps the browser from loading it, `print` keeps optimisers away from it. */
add_filter(
	'style_loader_tag',
	static function ( $tag, $handle ) {
		$name = 0 === strpos( $handle, 'fluxwp-' ) ? wp_styles()->get_data( $handle, 'flx_later' ) : '';
		return $name ? preg_replace( '/\smedia=(["\'])all\1/', ' media="print" disabled data-flx-css="' . esc_attr( $name ) . '"', $tag ) : $tag;
	},
	10,
	2
);

/** Scripts: the core on every page, the rest only where its elements are. */
function flx_enqueue_js(): void {
	$html = flx_page_html();
	$defer = array( 'strategy' => 'defer', 'in_footer' => true );
	wp_enqueue_script( 'fluxwp', flx_asset_uri( 'js/main.min.js' ), array(), FLX_VERSION, $defer );
	$needs = array(
		'copy'    => array( 'flx-copy' ),
		'video'   => array( 'flx-player' ),
		'reveal'  => array( 'flx-anim' ),
		'list'    => array( 'flx-infinite' ),
		'account' => array( 'customer_login', 'woocommerce-form-login', 'woocommerce-form-register' ),
	);
	foreach ( $needs as $name => $words ) {
		if ( '' !== $html && ! flx_html_has( $html, $words ) ) {
			continue;
		}
		if ( 'list' === $name && '' !== $html && false === strpos( $html, 'wp-block-query-pagination-next' ) ) {
			continue;
		}
		wp_enqueue_script( 'fluxwp-' . $name, flx_asset_uri( 'js/' . $name . '.min.js' ), array( 'fluxwp' ), FLX_VERSION, $defer );
	}
	if ( function_exists( 'WC' ) && flx_donation_mode() ) {
		wp_enqueue_script( 'fluxwp-empty-cart', flx_asset_uri( 'js/empty-cart.min.js' ), array( 'fluxwp' ), FLX_VERSION, $defer );
	}
	// Loaded by main.js when a window is about to open.
	$later = array();
	foreach ( array( 'search', 'auth' ) as $name ) {
		$later[ $name ] = add_query_arg( 'ver', FLX_VERSION, flx_asset_uri( 'js/' . $name . '.min.js' ) );
	}
	wp_add_inline_script( 'fluxwp', 'window.flxJs=' . wp_json_encode( $later, JSON_UNESCAPED_SLASHES ) . ';', 'before' );
}
