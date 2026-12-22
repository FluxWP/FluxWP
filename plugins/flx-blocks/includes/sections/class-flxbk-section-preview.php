<?php
/**
 * Editor preview: says which field each part of a drawn section comes from.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section preview.
 */
final class FLXBK_Section_Preview {

	/**
	 * Turns the field marks the view left in the text into `data-flx-f="field"` on the element around them, so
	 * a click in the editor can open the field.
	 *
	 * @param string $html HTML with marks.
	 */
	public static function fields( string $html ): string {
		$open  = FLXBK_Section_View::MARK_OPEN;
		$close = FLXBK_Section_View::MARK_CLOSE;
		if ( ! str_contains( $html, $open ) ) {
			return $html;
		}
		$parts = preg_split( '/(<[^>]+>|' . $open . '[^' . $close . ']*' . $close . ')/u', $html, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY );
		$stack = array();
		foreach ( $parts ? $parts : array() as $i => $part ) {
			if ( str_starts_with( $part, $open ) ) {
				$parts[ $i ] = '';
				$at          = end( $stack );
				if ( false !== $at ) {
					$name         = esc_attr( substr( $part, strlen( $open ), -strlen( $close ) ) );
					$tag          = (string) preg_replace( '/\sdata-flx-f="[^"]*"/', '', $parts[ $at ] );
					$parts[ $at ] = (string) preg_replace( '/^<[a-z0-9-]+/i', '$0 data-flx-f="' . $name . '"', $tag );
				}
			} elseif ( '<' === $part[0] && preg_match( '#^<(/?)([a-z][a-z0-9-]*)#i', $part, $m ) ) {
				if ( str_contains( $part, $open ) ) {
					$parts[ $i ] = (string) preg_replace( '/' . $open . '[^' . $close . ']*' . $close . '/u', '', $part );
				}
				if ( '/' === $m[1] ) {
					array_pop( $stack );
				} elseif ( ! str_ends_with( $part, '/>' ) && ! in_array( strtolower( $m[2] ), array( 'img', 'br', 'hr', 'input', 'source', 'wbr', 'meta', 'link' ), true ) ) {
					$stack[] = $i;
				}
			}
		}
		return implode( '', $parts ? $parts : array() );
	}
}
