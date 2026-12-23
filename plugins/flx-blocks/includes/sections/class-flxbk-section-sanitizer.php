<?php
/**
 * Cleans and checks section data. The same code runs when data is written (service, REST, post save) and
 * when a section is drawn: a person who may edit a post can put anything in a block attribute, so drawing
 * never trusts what is stored. There is no HTML, CSS or script field.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section data cleaning.
 */
final class FLXBK_Section_Sanitizer {

	/** Addresses a link may use. */
	const PROTOCOLS = array( 'http', 'https', 'mailto', 'tel' );

	/** Most posts a live list shows. */
	const MAX_QUERY = 24;

	/** Sort orders of a live list: name => ( orderby, order ). */
	const ORDERS = array(
		'newest' => array( 'date', 'DESC' ),
		'oldest' => array( 'date', 'ASC' ),
		'title'  => array( 'title', 'ASC' ),
		'manual' => array( 'menu_order', 'ASC' ),
	);

	/** Inline HTML a rich text may hold. */
	const RICH = array(
		'strong' => array(),
		'em'     => array(),
		'br'     => array(),
		'a'      => array(
			'href'   => true,
			'target' => true,
			'rel'    => true,
		),
	);

	/**
	 * Block attributes → clean attributes, or null when the type is not known (its plugin is off).
	 *
	 * @param array<mixed> $attrs Attributes as stored.
	 * @return array{type:string,look:string,tone:string,data:array<string,mixed>,key:string,pad:string,align:string,anchor:string,className:string,hide:string}|null
	 */
	public static function attrs( array $attrs ): ?array {
		$slug = self::word( $attrs['type'] ?? '' );
		$type = '' === $slug ? null : FLXBK_Section_Registry::get( $slug );
		if ( null === $type ) {
			return null;
		}
		$look  = self::word( $attrs['look'] ?? '' );
		$tone  = self::word( $attrs['tone'] ?? '' );
		$pad   = self::word( $attrs['pad'] ?? '' );
		$hide  = self::word( $attrs['hide'] ?? '' );
		$align = self::word( $attrs['align'] ?? 'full' );
		$class = array();
		foreach ( preg_split( '/\s+/', self::scalar( $attrs['className'] ?? '' ), 20 ) ?: array() as $name ) {
			$name = sanitize_html_class( $name );
			if ( '' !== $name ) {
				$class[] = $name;
			}
		}
		return array(
			'type'      => $slug,
			'look'      => in_array( $look, $type['looks'], true ) ? $look : $type['looks'][0],
			'tone'      => in_array( $tone, $type['tones'], true ) ? $tone : $type['tones'][0],
			'data'      => self::data( $type['fields'], $attrs['data'] ?? array() ),
			'key'       => self::word( $attrs['key'] ?? '' ),
			'pad'       => in_array( $pad, FLXBK_Section_Schema::PADS, true ) ? $pad : 'm',
			'align'     => in_array( $align, array( 'full', 'wide' ), true ) ? $align : 'full',
			'anchor'    => self::anchor( $attrs['anchor'] ?? '' ),
			'className' => implode( ' ', $class ),
			'hide'      => in_array( $hide, FLXBK_Section_Schema::HIDES, true ) ? $hide : '',
		);
	}

	/**
	 * Data of a group of fields. Only known fields come out; an empty value is left out.
	 *
	 * @param array<string,array<string,mixed>> $fields Field schema (full or compact).
	 * @param mixed                             $data   Data as stored.
	 * @return array<string,mixed>
	 */
	public static function data( array $fields, $data ): array {
		$out = array();
		if ( is_object( $data ) ) {
			$data = get_object_vars( $data );
		}
		if ( ! is_array( $data ) ) {
			return $out;
		}
		foreach ( $fields as $key => $f ) {
			if ( ! array_key_exists( $key, $data ) || null === $data[ $key ] ) {
				continue;
			}
			$value = self::value( $f, $data[ $key ] );
			// "" and false mean something when the field has another default.
			if ( null !== $value && ( isset( $f['default'] ) || ( '' !== $value && array() !== $value && false !== $value ) ) ) {
				$out[ $key ] = $value;
			}
		}
		return $out;
	}

	/**
	 * One value; null when it cannot be used.
	 *
	 * @param array<string,mixed> $f     Field.
	 * @param mixed               $value Value.
	 * @return mixed
	 */
	public static function value( array $f, $value ) {
		if ( is_object( $value ) ) {
			$value = get_object_vars( $value );
		}
		switch ( $f['type'] ) {
			case 'text':
				return is_scalar( $value ) ? self::text( (string) $value, self::limit( $f ) ) : null;
			case 'textarea':
				return is_scalar( $value ) ? self::text( (string) $value, self::limit( $f ), true ) : null;
			case 'rich':
				return is_scalar( $value ) ? self::rich( (string) $value, self::limit( $f ) ) : null;
			case 'number':
				if ( ! is_numeric( $value ) || ! is_finite( (float) $value ) ) {
					return null;
				}
				$n = $value + 0;
				$n = isset( $f['min'] ) ? max( $f['min'], $n ) : $n;
				return isset( $f['max'] ) ? min( $f['max'], $n ) : $n;
			case 'toggle':
				return is_scalar( $value ) ? rest_sanitize_boolean( $value ) : null;
			case 'choice':
				$value = is_scalar( $value ) ? (string) $value : '';
				return isset( $f['choices'][ $value ] ) ? $value : null;
			case 'color':
			case 'icon':
				$value = self::word( $value );
				return '' === $value ? null : $value;
			case 'image':
				return self::image( $value );
			case 'video':
				return self::video( $value );
			case 'link':
				return self::link( $value );
			case 'query':
				return self::query( $value );
			case 'form':
				return is_numeric( $value ) && $value > 0 ? (int) $value : null;
			case 'profile':
				if ( ! is_array( $value ) ) {
					return null;
				}
				$known = array();
				foreach ( array_slice( $value, 0, FLXBK_Section_Schema::MAX_ITEMS ) as $name ) {
					$name = is_scalar( $name ) ? (string) $name : '';
					if ( preg_match( '/^[a-z0-9_.]{1,40}$/', $name ) && ! in_array( $name, $known, true ) ) {
						$known[] = $name;
					}
				}
				return $known;
			case 'list':
				if ( ! is_array( $value ) ) {
					return null;
				}
				$items = array();
				foreach ( $value as $row ) {
					if ( count( $items ) >= (int) $f['max'] ) {
						break;
					}
					$items[] = self::data( $f['fields'], $row );
				}
				return $items;
		}
		return null;
	}

	/**
	 * Characters a stored text keeps. The form and problems() hold people to `max`; words that get translated
	 * keep half as much again, so that a longer language is not cut in the middle of a sentence.
	 *
	 * @param array<string,mixed> $f Field.
	 */
	private static function limit( array $f ): int {
		return (int) ( empty( $f['translate'] ) ? $f['max'] : ceil( $f['max'] * 1.5 ) );
	}

	/**
	 * What is wrong with data somebody wants to write: unknown fields, wrong kinds, too long texts, too many
	 * items, missing required fields. The words are for people and for AI clients.
	 *
	 * @param array<string,array<string,mixed>> $fields  Field schema with labels.
	 * @param mixed                             $data    Data.
	 * @param bool                              $partial Only the given fields are checked (an update).
	 * @param string                            $path    Where we are, for the message.
	 * @return list<array{path:string,message:string}>
	 */
	public static function problems( array $fields, $data, bool $partial = false, string $path = '' ): array {
		if ( ! is_array( $data ) || ( $data && array_is_list( $data ) ) ) {
			return array( self::problem( rtrim( $path, '.' ), __( 'An object with field names is expected.', 'flx-blocks' ) ) );
		}
		$out = array();
		foreach ( $data as $key => $value ) {
			$at = $path . $key;
			$f  = $fields[ $key ] ?? null;
			if ( null === $f ) {
				/* translators: %s: list of field names. */
				$out[] = self::problem( $at, sprintf( __( 'There is no such field. Fields: %s', 'flx-blocks' ), implode( ', ', array_keys( $fields ) ) ) );
				continue;
			}
			if ( null === $value ) {
				if ( $f['required'] ) {
					$out[] = self::problem( $at, __( 'This field is required.', 'flx-blocks' ) );
				}
				continue; // null clears a field.
			}
			if ( isset( FLXBK_Section_Schema::MAX_TEXT[ $f['type'] ] ) ) {
				$length = is_scalar( $value ) ? mb_strlen( wp_strip_all_tags( (string) $value ) ) : 0;
				if ( ! is_scalar( $value ) ) {
					$out[] = self::problem( $at, __( 'A text is expected.', 'flx-blocks' ) );
				} elseif ( $length > $f['max'] ) {
					/* translators: 1: number of characters, 2: limit. */
					$out[] = self::problem( $at, sprintf( __( 'The text is too long: %1$d characters, at most %2$d.', 'flx-blocks' ), $length, $f['max'] ) );
				} elseif ( $f['required'] && '' === trim( (string) $value ) ) {
					$out[] = self::problem( $at, __( 'This field is required.', 'flx-blocks' ) );
				}
				continue;
			}
			if ( 'list' === $f['type'] ) {
				if ( ! is_array( $value ) || ! array_is_list( $value ) ) {
					$out[] = self::problem( $at, __( 'A list is expected.', 'flx-blocks' ) );
					continue;
				}
				if ( count( $value ) > $f['max'] || count( $value ) < $f['min'] ) {
					/* translators: 1: number of items, 2: lowest number, 3: highest number. */
					$out[] = self::problem( $at, sprintf( __( 'The list has %1$d items; %2$d to %3$d are allowed.', 'flx-blocks' ), count( $value ), $f['min'], $f['max'] ) );
				}
				foreach ( array_slice( $value, 0, $f['max'] ) as $i => $row ) {
					array_push( $out, ...self::problems( $f['fields'], $row, false, $at . '.' . $i . '.' ) );
				}
				continue;
			}
			$clean = self::value( $f, $value );
			if ( null === $clean ) {
				$out[] = self::problem(
					$at,
					'choice' === $f['type']
						/* translators: %s: list of allowed values. */
						? sprintf( __( 'This value is not allowed. Use one of: %s', 'flx-blocks' ), implode( ', ', array_keys( $f['choices'] ) ) )
						: __( 'This value cannot be used here.', 'flx-blocks' )
				);
			} elseif ( 'icon' === $f['type'] && ! FLXBK_Section_Icons::exists( (string) $clean ) ) {
				$out[] = self::problem( $at, __( 'There is no icon with this name.', 'flx-blocks' ) );
			} elseif ( 'image' === $f['type'] && is_array( $clean ) && ! wp_attachment_is_image( $clean['id'] ) ) {
				$out[] = self::problem( $at, __( 'There is no image with this ID in the media library.', 'flx-blocks' ) );
			} elseif ( 'link' === $f['type'] && is_array( $clean ) && isset( $clean['page'] ) && ! get_post( $clean['page'] ) ) {
				$out[] = self::problem( $at, __( 'There is no page with this ID.', 'flx-blocks' ) );
			}
		}
		if ( ! $partial ) {
			foreach ( $fields as $key => $f ) {
				if ( $f['required'] && ! array_key_exists( $key, $data ) ) {
					$out[] = self::problem( $path . $key, __( 'This field is required.', 'flx-blocks' ) );
				}
			}
		}
		return $out;
	}

	/**
	 * A plain text: no tags, no control characters, at most $max characters. Percent signs stay
	 * (sanitize_text_field() would eat "%20", which is how Turkish writes twenty percent).
	 *
	 * @param string $value Text.
	 * @param int    $max   Characters.
	 * @param bool   $lines Keep line breaks.
	 */
	public static function text( string $value, int $max, bool $lines = false ): string {
		if ( strlen( $value ) > FLXBK_Section_Schema::MAX_JSON ) {
			$value = substr( $value, 0, FLXBK_Section_Schema::MAX_JSON );
		}
		$value = wp_check_invalid_utf8( $value, true );
		$value = (string) preg_replace( '#<(script|style)\b[^>]*>.*?(?:</\1\s*>|$)#is', '', $value );
		$value = (string) preg_replace( '#</?[a-z!?][^>]*>#i', '', $value );
		if ( $lines ) {
			$value = str_replace( array( "\r\n", "\r" ), "\n", $value );
			$value = (string) preg_replace( '/[^\S\n]+/u', ' ', $value );
			$value = (string) preg_replace( "/\n{3,}/", "\n\n", $value );
		} else {
			$value = (string) preg_replace( '/\s+/u', ' ', $value );
		}
		// Control characters, and the private-use characters the preview marks fields with.
		$value = trim( (string) preg_replace( '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]|[\x{E000}-\x{E002}]/u', '', $value ) );
		return mb_strlen( $value ) > $max ? rtrim( mb_substr( $value, 0, $max ) ) : $value;
	}

	/**
	 * A text with strong, em, a and br.
	 *
	 * @param string $value Text.
	 * @param int    $max   Characters, tags not counted.
	 */
	public static function rich( string $value, int $max ): string {
		if ( strlen( $value ) > FLXBK_Section_Schema::MAX_JSON ) {
			return self::text( $value, $max );
		}
		$value = trim( wp_check_invalid_utf8( $value, true ) );
		// Paragraphs, pasted or written as plain lines, become line breaks.
		$value = (string) preg_replace( array( '#</p>\s*<p\b[^>]*>#i', '#</?p\b[^>]*>#i' ), array( '<br><br>', '' ), $value );
		if ( ! preg_match( '#<br\b#i', $value ) ) {
			$value = str_replace( array( "\r\n", "\r", "\n" ), array( "\n", "\n", '<br>' ), $value );
		}
		if ( str_contains( $value, '<' ) ) {
			$value = (string) preg_replace( '#<(script|style)\b[^>]*>.*?(?:</\1\s*>|$)#is', '', $value );
			$value = str_replace( array( '<b>', '</b>', '<i>', '</i>' ), array( '<strong>', '</strong>', '<em>', '</em>' ), $value );
			$value = str_replace( '<br />', '<br>', force_balance_tags( wp_kses( $value, self::RICH, self::PROTOCOLS ) ) );
			// A link that opens a new tab must not hand this page over.
			$value = (string) preg_replace_callback(
				'/<a\s[^>]*>/i',
				static function ( array $m ): string {
					$href = preg_match( '/\shref=(["\'])(.*?)\1/i', $m[0], $h ) ? esc_url( html_entity_decode( $h[2], ENT_QUOTES | ENT_HTML5, 'UTF-8' ), self::PROTOCOLS ) : '';
					$new  = (bool) preg_match( '/\starget=(["\'])_blank\1/i', $m[0] );
					return '<a href="' . $href . '"' . ( $new ? ' target="_blank" rel="noopener"' : '' ) . '>';
				},
				$value
			);
		}
		$value = trim( (string) preg_replace( '/[\x00-\x1F\x7F]+|[\x{E000}-\x{E002}]|[^\S\x{A0}]+/u', ' ', $value ) );
		return mb_strlen( wp_strip_all_tags( $value ) ) > $max ? self::text( $value, $max ) : $value;
	}

	/**
	 * A link: a page of this site or an address, its words and the new tab choice.
	 *
	 * @param mixed $value Value.
	 * @return array<string,mixed>|null
	 */
	public static function link( $value ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}
		$out = array();
		if ( isset( $value['page'] ) && is_numeric( $value['page'] ) && $value['page'] > 0 ) {
			$out['page'] = (int) $value['page'];
		} elseif ( isset( $value['url'] ) && is_scalar( $value['url'] ) ) {
			$url = self::url( (string) $value['url'] );
			if ( '' !== $url ) {
				$out['url'] = $url;
			}
		}
		if ( isset( $value['label'] ) && is_scalar( $value['label'] ) ) {
			$label = self::text( (string) $value['label'], 80 );
			if ( '' !== $label ) {
				$out['label'] = $label;
			}
		}
		if ( ! empty( $value['newTab'] ) ) {
			$out['newTab'] = true;
		}
		return $out ? $out : null;
	}

	/**
	 * An address; "" when its protocol is not allowed.
	 *
	 * @param string $url Address.
	 */
	public static function url( string $url ): string {
		$url = trim( $url );
		if ( strlen( $url ) > 2000 || preg_match( '/[\x00-\x20\x7F]/', $url ) ) {
			return '';
		}
		return esc_url_raw( $url, self::PROTOCOLS );
	}

	/**
	 * An image of the media library.
	 *
	 * @param mixed $value Value.
	 * @return array{id:int,alt?:string,focal?:array{x:float,y:float}}|null
	 */
	private static function image( $value ): ?array {
		$id = is_array( $value ) ? ( $value['id'] ?? 0 ) : $value; // A bare ID is fine too.
		if ( ! is_numeric( $id ) || $id < 1 ) {
			return null;
		}
		$out = array( 'id' => (int) $id );
		if ( is_array( $value ) ) {
			if ( isset( $value['alt'] ) && is_scalar( $value['alt'] ) ) {
				$out['alt'] = self::text( (string) $value['alt'], 300 );
			}
			$focal = is_object( $value['focal'] ?? null ) ? get_object_vars( $value['focal'] ) : ( $value['focal'] ?? null );
			if ( is_array( $focal ) && is_numeric( $focal['x'] ?? null ) && is_numeric( $focal['y'] ?? null ) ) {
				$out['focal'] = array(
					'x' => round( min( 1, max( 0, (float) $focal['x'] ) ), 3 ),
					'y' => round( min( 1, max( 0, (float) $focal['y'] ) ), 3 ),
				);
			}
		}
		return $out;
	}

	/**
	 * A video: a file of the media library, YouTube or Vimeo.
	 *
	 * @param mixed $value Value.
	 * @return array{id:int}|array{url:string}|null
	 */
	private static function video( $value ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}
		if ( isset( $value['id'] ) && is_numeric( $value['id'] ) && $value['id'] > 0 ) {
			return array( 'id' => (int) $value['id'] );
		}
		$url = isset( $value['url'] ) && is_scalar( $value['url'] ) ? self::url( (string) $value['url'] ) : '';
		return null === self::video_source( $url ) ? null : array( 'url' => $url );
	}

	/**
	 * Player of a YouTube or Vimeo address.
	 *
	 * @param string $url Address.
	 * @return array{host:string,id:string,embed:string}|null
	 */
	public static function video_source( string $url ): ?array {
		if ( preg_match( '#^https?://(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com/(?:watch\?(?:[^\#]*&)?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])#', $url, $m ) ) {
			return array(
				'host'  => 'youtube',
				'id'    => $m[1],
				'embed' => 'https://www.youtube-nocookie.com/embed/' . $m[1] . '?autoplay=1&rel=0',
			);
		}
		if ( preg_match( '#^https?://(?:www\.|player\.)?vimeo\.com/(?:video/)?(\d{5,12})(?!\d)#', $url, $m ) ) {
			return array(
				'host'  => 'vimeo',
				'id'    => $m[1],
				'embed' => 'https://player.vimeo.com/video/' . $m[1] . '?autoplay=1&dnt=1',
			);
		}
		return null;
	}

	/**
	 * A live list.
	 *
	 * @param mixed $value Value.
	 * @return array<string,mixed>|null
	 */
	private static function query( $value ): ?array {
		if ( ! is_array( $value ) ) {
			return null;
		}
		$out  = array();
		$type = self::word( $value['type'] ?? '' );
		if ( '' !== $type ) {
			$out['type'] = $type;
		}
		if ( isset( $value['count'] ) && is_numeric( $value['count'] ) ) {
			$out['count'] = min( self::MAX_QUERY, max( 1, (int) $value['count'] ) );
		}
		if ( isset( $value['category'] ) ) {
			$ids = array_values( array_unique( array_filter( array_map( 'absint', array_filter( array_slice( (array) $value['category'], 0, 20 ), 'is_numeric' ) ) ) ) );
			if ( $ids ) {
				$out['category'] = $ids;
			}
		}
		$order = self::word( $value['order'] ?? '' );
		if ( isset( self::ORDERS[ $order ] ) ) {
			$out['order'] = $order;
		}
		return $out ? $out : null;
	}

	/**
	 * A machine name: lower case letters, digits, - and _.
	 *
	 * @param mixed $value Value.
	 */
	public static function word( $value ): string {
		$value = self::scalar( $value );
		return preg_match( '/^[a-z0-9][a-z0-9_-]{0,63}$/', $value ) ? $value : '';
	}

	/**
	 * An id attribute.
	 *
	 * @param mixed $value Value.
	 */
	public static function anchor( $value ): string {
		$value = self::scalar( $value );
		return strlen( $value ) > 100 ? '' : trim( (string) preg_replace( '/[^\p{L}\p{N}_-]+/u', '-', $value ), '-' );
	}

	/**
	 * A string of a scalar, "" for anything else.
	 *
	 * @param mixed $value Value.
	 */
	private static function scalar( $value ): string {
		return is_scalar( $value ) ? (string) $value : '';
	}

	/**
	 * A row of problems().
	 *
	 * @param string $path    Field.
	 * @param string $message Words.
	 * @return array{path:string,message:string}
	 */
	private static function problem( string $path, string $message ): array {
		return array(
			'path'    => $path,
			'message' => $message,
		);
	}
}
