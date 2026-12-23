<?php
/**
 * Fonts of the first screen. The body and heading families the site really uses (theme.json, a style variation,
 * the Site Editor or a brand plugin) are preloaded, and only the alphabets the page has: Latin always, the
 * extended Latin file when the page has a letter from it (ğ, ş, ł, ā …). Until they arrive the text is drawn in a
 * local font with the same measurements ("Nunito Fallback" in parts/base.css), so nothing moves when they do.
 *
 * @package fluxwp
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Slug of the family a style value names: "var(--wp--preset--font-family--body)" or "var:preset|font-family|body".
 *
 * @param mixed $value Value of a font-family style.
 */
function flx_font_slug( $value ): string {
	return is_string( $value ) && preg_match( '/font-family(?:--|\|)([a-z0-9-]+)/', $value, $m ) ? $m[1] : '';
}

/**
 * Addresses of the font files to preload.
 *
 * @param string $html The page ('' when it is not known yet).
 * @return list<string>
 */
function flx_first_fonts( string $html = '' ): array {
	$out = array();
	if ( ! is_rtl() ) { // Right-to-left pages use a system font (parts/end.css).
		$styles = (array) wp_get_global_styles();
		$use    = array(
			array( flx_font_slug( $styles['typography']['fontFamily'] ?? '' ), 400 ),
			array( flx_font_slug( $styles['elements']['heading']['typography']['fontFamily'] ?? '' ), (int) ( $styles['elements']['heading']['typography']['fontWeight'] ?? 700 ) ),
		);
		$faces  = array();
		$all    = wp_get_global_settings( array( 'typography', 'fontFamilies' ) );
		foreach ( array( 'theme', 'custom' ) as $origin ) {
			foreach ( is_array( $all ) ? (array) ( $all[ $origin ] ?? array() ) : array() as $family ) {
				$faces[ $family['slug'] ?? '' ] = (array) ( $family['fontFace'] ?? array() );
			}
		}
		$extended = (bool) preg_match( '/[\x{0100}-\x{0130}\x{0132}-\x{02BA}]/u', $html );
		foreach ( $use as list( $slug, $weight ) ) {
			$best = array();
			foreach ( $faces[ $slug ] ?? array() as $face ) {
				$range = (string) ( $face['unicodeRange'] ?? '' );
				$set   = '' === $range || false !== stripos( $range, 'U+0000' ) ? 'latin' : ( preg_match( '/U\+0?100\b/i', $range ) ? 'extended' : '' );
				if ( '' === $set || ( 'extended' === $set && ! $extended ) || 'italic' === ( $face['fontStyle'] ?? '' ) ) {
					continue;
				}
				$w   = array_map( 'intval', explode( ' ', strtr( (string) ( $face['fontWeight'] ?? '400' ), array( 'normal' => '400', 'bold' => '700' ) ) ) );
				$far = $weight < $w[0] ? $w[0] - $weight : max( 0, $weight - end( $w ) );
				if ( ! isset( $best[ $set ] ) || $far < $best[ $set ][0] ) {
					$best[ $set ] = array( $far, (string) ( (array) ( $face['src'] ?? '' ) )[0] );
				}
			}
			foreach ( $best as $file ) {
				$out[] = 0 === strpos( $file[1], 'file:./' ) ? get_theme_file_uri( substr( $file[1], 7 ) ) : $file[1];
			}
		}
	}
	/** Filters the font files that are preloaded (at most four). */
	$out = (array) apply_filters( 'flx_preload_fonts', array_values( array_unique( array_filter( $out ) ) ) );
	return array_slice( array_values( array_filter( $out, 'is_string' ) ), 0, 4 );
}
