<?php
/**
 * The words of the sections in a content, for whoever translates it: read them by path, put them back.
 *
 *     $strings = apply_filters( 'flx_content_strings', array(), $content );        // array( '0.items.2.title' => 'Clinic' )
 *     $content = apply_filters( 'flx_content_set_strings', $content, $strings );   // only these words change
 *
 * Only fields the schema marks `translate` come out; pictures, addresses, choices and numbers stay as they are.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Translatable words of sections.
 */
final class FLXBK_Section_Strings {

	/**
	 * Filter flx_content_strings: adds the words of every section, keyed "<nth section>.<path in data>".
	 *
	 * @param mixed $strings Words so far.
	 * @param mixed $content Block markup.
	 * @return array<string,string>
	 */
	public static function read( $strings, $content = '' ): array {
		$out = array();
		foreach ( is_array( $strings ) ? $strings : array() as $path => $text ) {
			if ( is_string( $text ) ) {
				$out[ (string) $path ] = $text;
			}
		}
		if ( ! is_string( $content ) || ! str_contains( $content, 'wp:flx/section' ) ) {
			return $out;
		}
		$n = 0;
		FLXBK_Section_Block::replace(
			$content,
			static function ( array $attrs, string $comment ) use ( &$n, &$out ): string {
				self::section(
					$attrs,
					static function ( string $path, string $text ) use ( $n, &$out ): string {
						$out[ $n . '.' . $path ] = $text;
						return $text;
					}
				);
				++$n;
				return $comment;
			}
		);
		return $out;
	}

	/**
	 * Filter flx_content_set_strings: puts words back where read() found them. An unknown path is ignored and
	 * a section without a change keeps its markup.
	 *
	 * @param mixed $content Block markup.
	 * @param mixed $strings Words by path.
	 * @return mixed
	 */
	public static function write( $content, $strings = array() ) {
		if ( ! is_string( $content ) || ! is_array( $strings ) || ! str_contains( $content, 'wp:flx/section' ) ) {
			return $content;
		}
		$n = 0;
		return FLXBK_Section_Block::replace(
			$content,
			static function ( array $attrs, string $comment, bool $void ) use ( &$n, $strings ): string {
				$new = self::section(
					$attrs,
					static function ( string $path, string $text ) use ( $n, $strings ): string {
						$with = $strings[ $n . '.' . $path ] ?? null;
						return is_string( $with ) && '' !== trim( $with ) ? $with : $text;
					}
				);
				++$n;
				return $new === $attrs ? $comment : FLXBK_Section_Block::comment( $new, $void );
			}
		);
	}

	/**
	 * Runs the words of one section through a function.
	 *
	 * @param array<string,mixed>            $attrs  Attributes as stored.
	 * @param callable(string,string):string $change ( path, text ): text.
	 * @return array<string,mixed>
	 */
	private static function section( array $attrs, callable $change ): array {
		$slug = FLXBK_Section_Sanitizer::word( $attrs['type'] ?? '' );
		$type = '' === $slug ? null : FLXBK_Section_Registry::get( $slug );
		if ( null !== $type && isset( $attrs['data'] ) && is_array( $attrs['data'] ) ) {
			$attrs['data'] = self::fields( $type['fields'], $attrs['data'], $change, '' );
		}
		return $attrs;
	}

	/**
	 * Words of a group of fields.
	 *
	 * @param array<string,array<string,mixed>> $fields Compact fields.
	 * @param array<mixed>                      $data   Data as stored.
	 * @param callable(string,string):string    $change Function.
	 * @param string                            $path   Where we are.
	 * @return array<mixed>
	 */
	private static function fields( array $fields, array $data, callable $change, string $path ): array {
		foreach ( $fields as $key => $f ) {
			$v = $data[ $key ] ?? null;
			if ( null === $v ) {
				continue;
			}
			if ( ! empty( $f['translate'] ) ) {
				if ( is_string( $v ) && '' !== trim( $v ) ) {
					$data[ $key ] = $change( $path . $key, $v );
				}
			} elseif ( 'list' === $f['type'] && is_array( $v ) ) {
				foreach ( $v as $i => $row ) {
					if ( is_array( $row ) ) {
						$data[ $key ][ $i ] = self::fields( $f['fields'], $row, $change, $path . $key . '.' . $i . '.' );
					}
				}
			} elseif ( is_array( $v ) ) {
				// The words of a link and the description of a picture.
				$part = array(
					'link'  => 'label',
					'image' => 'alt',
				)[ $f['type'] ] ?? '';
				if ( '' !== $part && isset( $v[ $part ] ) && is_string( $v[ $part ] ) && '' !== trim( $v[ $part ] ) ) {
					$data[ $key ][ $part ] = $change( $path . $key . '.' . $part, $v[ $part ] );
				}
			}
		}
		return $data;
	}
}
