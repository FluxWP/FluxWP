<?php
/**
 * Three-way comparison of one page section, field by field: what a preset wrote last (hashes), what is on the
 * page now, and what the preset says now. A field nobody touched takes the new value, a field changed by hand
 * keeps it. The same code runs backwards for undo.
 *
 * Paths: "@look", "@tone", "@pad", "@hide", "@anchor", a data field ("heading"), a field of a list item
 * ("items.2.title") or a whole item ("items.2").
 *
 * Pure: reads and writes no post. Needs Flux Blocks (the section types and their cleaning).
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type SectionAttrs array{type:string,look:string,tone:string,pad:string,hide:string,anchor:string,data:array<string,mixed>}
 * @phpstan-type FieldDiff array{old:mixed,new:mixed}
 * @phpstan-type SectionPart array{section:bool,key:string,raw:string,attrs:array<string,mixed>}
 */
final class FLXK_Section_Merge {

	/** Settings of a section besides its data. */
	public const SETTINGS = array( 'look', 'tone', 'pad', 'hide', 'anchor' );

	/** The section system is there. */
	public static function ready(): bool {
		return class_exists( 'FLXBK_Section_Service' ) && class_exists( 'FLXBK_Section_Registry' );
	}

	/* ---------- Page as parts ---------- */

	/**
	 * Top-level parts of a page. Empty text between blocks is left out, so an index here is the `at` of the
	 * section service.
	 *
	 * @return list<SectionPart>
	 */
	public static function parts( string $content ): array {
		$out = array();
		foreach ( parse_blocks( $content ) as $b ) {
			$name = FLXK_Val::str( $b['blockName'] ?? '' );
			$raw  = trim( serialize_block( $b ) );
			if ( '' === $raw ) {
				continue;
			}
			$attrs = 'flx/section' === $name ? FLXK_Val::arr( $b['attrs'] ) : array();
			if ( $attrs && ! empty( $b['innerBlocks'] ) ) {
				$attrs['_inner'] = true;
			}
			$out[] = array(
				'section' => 'flx/section' === $name,
				'key'     => FLXK_Val::str( $attrs['key'] ?? '' ),
				'raw'     => $raw,
				'attrs'   => $attrs,
			);
		}
		return $out;
	}

	/**
	 * Sections of a page that carry a key, by key. "_inner": a person put other blocks inside.
	 *
	 * @return array<string,array<string,mixed>>
	 */
	public static function sections( string $content ): array {
		$out = array();
		foreach ( self::parts( $content ) as $p ) {
			if ( $p['section'] && '' !== $p['key'] && ! isset( $out[ $p['key'] ] ) ) {
				$out[ $p['key'] ] = $p['attrs'];
			}
		}
		return $out;
	}

	/**
	 * Clean attributes of a section, or null when its type is not on this site.
	 *
	 * @param array<string,mixed> $attrs Attributes.
	 * @return SectionAttrs|null
	 */
	public static function clean( array $attrs ): ?array {
		$c = FLXBK_Section_Sanitizer::attrs( $attrs );
		return null === $c ? null : array(
			'type'   => $c['type'],
			'look'   => $c['look'],
			'tone'   => $c['tone'],
			'pad'    => $c['pad'],
			'hide'   => $c['hide'],
			'anchor' => $c['anchor'],
			'data'   => $c['data'],
		);
	}

	/**
	 * Field schema of a type, with labels.
	 *
	 * @return array<string,array<string,mixed>>
	 */
	public static function fields( string $type ): array {
		$def = FLXBK_Section_Registry::definition( $type );
		return null === $def ? array() : $def['fields'];
	}

	/* ---------- Hashes ---------- */

	/**
	 * Short hash of a value; '' = there is none.
	 *
	 * @param mixed $v Value.
	 */
	public static function hash( $v ): string {
		return null === $v ? '' : substr( FLXK_Val::str( flxk_hash( $v ) ), 0, 12 );
	}

	/**
	 * Hash of every path of a section.
	 *
	 * @param SectionAttrs $attrs Clean attributes.
	 * @return array<string,string>
	 */
	public static function leaves( array $attrs ): array {
		$out    = array();
		$fields = self::fields( $attrs['type'] );
		foreach ( self::SETTINGS as $name ) {
			$out[ '@' . $name ] = self::hash( $attrs[ $name ] );
		}
		foreach ( $attrs['data'] as $name => $value ) {
			$out[ $name ] = self::hash( $value );
			if ( 'list' === ( $fields[ $name ]['type'] ?? '' ) && is_array( $value ) ) {
				foreach ( array_values( $value ) as $i => $row ) {
					$out[ $name . '.' . $i ] = self::hash( $row );
					foreach ( FLXK_Val::arr( $row ) as $sub => $x ) {
						$out[ $name . '.' . $i . '.' . $sub ] = self::hash( $x );
					}
				}
			}
		}
		return $out;
	}

	/* ---------- Merge ---------- */

	/**
	 * What to write into a section and what to leave alone.
	 *
	 * @param array<string,string>   $base    Hashes of what was written last.
	 * @param SectionAttrs           $cur     On the page.
	 * @param SectionAttrs           $new     Wanted.
	 * @param bool                   $drop    A field the new version no longer has is cleared (when nobody touched it).
	 * @param array<string,string>   $pending Paths whose new value is not there yet ("@media:x"), with its name.
	 * @param list<string>           $skip    Settings the new version does not mention.
	 * @param callable(string): bool $force   Write this path even if it was changed by hand.
	 * @return array{set:array<string,mixed>,settings:array<string,string>,changed:array<string,FieldDiff>,kept:array<string,FieldDiff>}
	 */
	public static function merge( array $base, array $cur, array $new, bool $drop, array $pending, array $skip, callable $force ): array {
		$set      = array();
		$settings = array();
		$changed  = array();
		$kept     = array();
		foreach ( self::SETTINGS as $name ) {
			$path = '@' . $name;
			if ( in_array( $name, $skip, true ) || $cur[ $name ] === $new[ $name ] ) {
				continue;
			}
			$diff = array(
				'old' => $cur[ $name ],
				'new' => $new[ $name ],
			);
			if ( ( $base[ $path ] ?? '' ) === self::hash( $cur[ $name ] ) || $force( $path ) ) {
				$settings[ $name ] = $new[ $name ];
				$changed[ $path ]  = $diff;
			} else {
				$kept[ $path ] = $diff;
			}
		}
		$fields = self::fields( $cur['type'] );
		foreach ( $fields as $name => $f ) {
			$c    = $cur['data'][ $name ] ?? null;
			$n    = $new['data'][ $name ] ?? null;
			$hb   = $base[ $name ] ?? '';
			$hc   = self::hash( $c );
			$wait = array_filter( array_keys( $pending ), static fn( string $p ): bool => $p === $name || str_starts_with( $p, $name . '.' ) );
			if ( ! $wait && $hc === self::hash( $n ) ) {
				continue;
			}
			$diff = array(
				'old' => $c,
				'new' => isset( $pending[ $name ] ) ? $pending[ $name ] : $n,
			);
			if ( null === $n && ! $wait ) {
				if ( ! $drop || '' === $hb || ( $hc !== $hb && ! $force( $name ) ) ) {
					continue; // The preset says nothing about it.
				}
				if ( empty( $f['required'] ) ) {
					$set[ $name ]     = null;
					$changed[ $name ] = $diff;
				}
				continue;
			}
			if ( $hc === $hb || $force( $name ) ) {
				$set[ $name ]     = $n;
				$changed[ $name ] = $diff;
				continue;
			}
			if ( 'list' === ( $f['type'] ?? '' ) && is_array( $c ) && is_array( $n ) ) {
				$r = self::merge_list( $name, $base, self::rows( $c ), self::rows( $n ), $pending, $force );
				if ( null !== $r ) {
					if ( $r['changed'] ) {
						$set[ $name ] = $r['rows'];
						$changed     += $r['changed'];
					}
					$kept += $r['kept'];
					continue;
				}
			}
			$kept[ $name ] = $diff;
		}
		return compact( 'set', 'settings', 'changed', 'kept' );
	}

	/**
	 * A list whose items still stand where they were written: item by item, field by field. Null when items were
	 * added, taken out or put in another order by hand: then the list as a whole belongs to the person.
	 *
	 * @param array<string,string>      $base    Hashes.
	 * @param list<array<string,mixed>> $cur     On the page.
	 * @param list<array<string,mixed>> $new     Wanted.
	 * @param array<string,string>      $pending Paths that wait for a reference.
	 * @param callable(string): bool    $force   Forced paths.
	 * @return array{rows:list<array<string,mixed>>,changed:array<string,FieldDiff>,kept:array<string,FieldDiff>}|null
	 */
	private static function merge_list( string $name, array $base, array $cur, array $new, array $pending, callable $force ): ?array {
		$was = array();
		for ( $i = 0; isset( $base[ $name . '.' . $i ] ); $i++ ) {
			$was[] = $base[ $name . '.' . $i ];
		}
		if ( ! $was || count( $was ) !== count( $cur ) || count( $new ) < count( $was ) ) {
			return null;
		}
		foreach ( $cur as $i => $row ) {
			$h = self::hash( $row );
			if ( $h !== $was[ $i ] && in_array( $h, $was, true ) ) {
				return null;
			}
		}
		$rows    = $cur;
		$changed = array();
		$kept    = array();
		foreach ( $new as $i => $row ) {
			$at = $name . '.' . $i;
			if ( ! isset( $cur[ $i ] ) ) {
				$rows[]         = $row;
				$changed[ $at ] = array(
					'old' => null,
					'new' => $row,
				);
				continue;
			}
			foreach ( array_keys( $row + $cur[ $i ] ) as $sub ) {
				$path = $at . '.' . $sub;
				$c    = $cur[ $i ][ $sub ] ?? null;
				$n    = $row[ $sub ] ?? null;
				$hb   = $base[ $path ] ?? '';
				if ( ! isset( $pending[ $path ] ) && self::hash( $c ) === self::hash( $n ) ) {
					continue;
				}
				if ( null === $n && ! isset( $pending[ $path ] ) && '' === $hb ) {
					continue; // Filled in by hand; the preset says nothing about it.
				}
				$diff = array(
					'old' => $c,
					'new' => $pending[ $path ] ?? $n,
				);
				if ( self::hash( $c ) !== $hb && ! $force( $path ) ) {
					$kept[ $path ] = $diff;
					continue;
				}
				if ( null === $n ) {
					unset( $rows[ $i ][ $sub ] );
				} else {
					$rows[ $i ][ $sub ] = $n;
				}
				$changed[ $path ] = $diff;
			}
		}
		return array(
			'rows'    => $rows,
			'changed' => $changed,
			'kept'    => $kept,
		);
	}

	/**
	 * Hashes after a write: what is on the page, but a path that was kept for the person keeps its old hash, so
	 * it counts as changed by hand next time too.
	 *
	 * @param array<string,string> $before Hashes before.
	 * @param array<string,string> $now    Hashes of what is on the page.
	 * @param list<string>         $kept   Kept paths.
	 * @return array<string,string>
	 */
	public static function remember( array $before, array $now, array $kept ): array {
		foreach ( $kept as $path ) {
			$own = array( $path );
			for ( $at = strrpos( $path, '.' ); false !== $at; $at = strrpos( $path, '.' ) ) {
				$path  = substr( $path, 0, $at );
				$own[] = $path;
			}
			foreach ( array_keys( $now + $before ) as $k ) {
				if ( in_array( $k, $own, true ) || str_starts_with( $k, $own[0] . '.' ) ) {
					if ( isset( $before[ $k ] ) ) {
						$now[ $k ] = $before[ $k ];
					} else {
						unset( $now[ $k ] );
					}
				}
			}
		}
		return $now;
	}

	/* ---------- Words ---------- */

	/**
	 * What people call a section: its heading, else its type.
	 *
	 * @param array<string,mixed> $attrs Attributes.
	 */
	public static function title( array $attrs ): string {
		$type = FLXK_Val::str( $attrs['type'] ?? '' );
		$def  = FLXBK_Section_Registry::definition( $type );
		$kind = null === $def ? $type : $def['title'];
		$data = FLXK_Val::arr( $attrs['data'] ?? array() );
		foreach ( array( 'heading', 'title', 'eyebrow' ) as $name ) {
			$words = trim( wp_strip_all_tags( FLXK_Val::str( $data[ $name ] ?? '' ) ) );
			if ( '' !== $words ) {
				return $kind . ': ' . ( mb_strlen( $words ) > 60 ? rtrim( mb_substr( $words, 0, 59 ) ) . '…' : $words );
			}
		}
		return $kind;
	}

	/** "items.2.title" → "Cards 3 · Title". */
	public static function path_label( string $type, string $path ): string {
		$settings = array(
			'@look'   => __( 'Look', 'flx-setup' ),
			'@tone'   => __( 'Background', 'flx-setup' ),
			'@pad'    => __( 'Spacing', 'flx-setup' ),
			'@hide'   => __( 'Visibility', 'flx-setup' ),
			'@anchor' => __( 'Link name', 'flx-setup' ),
		);
		if ( isset( $settings[ $path ] ) ) {
			return $settings[ $path ];
		}
		$steps  = explode( '.', $path );
		$fields = self::fields( $type );
		$f      = $fields[ $steps[0] ] ?? array();
		$out    = FLXK_Val::str( $f['label'] ?? null, $steps[0] );
		if ( isset( $steps[1] ) ) {
			$out = FLXK_Val::str( $f['item'] ?? null, $out ) . ' ' . ( (int) $steps[1] + 1 );
		}
		if ( isset( $steps[2] ) ) {
			$sub  = FLXK_Val::arr( FLXK_Val::arr( $f['fields'] ?? array() )[ $steps[2] ] ?? array() );
			$out .= ' · ' . FLXK_Val::str( $sub['label'] ?? null, $steps[2] );
		}
		return $out;
	}

	/**
	 * A field value in words.
	 *
	 * @param mixed $v Value.
	 */
	public static function say( string $type, string $path, $v ): string {
		if ( null === $v || '' === $v || array() === $v ) {
			return '';
		}
		if ( is_bool( $v ) ) {
			return $v ? __( 'On', 'flx-setup' ) : __( 'Off', 'flx-setup' );
		}
		if ( is_scalar( $v ) ) {
			$s   = (string) $v;
			$def = FLXBK_Section_Registry::definition( $type );
			if ( '@look' === $path && null !== $def ) {
				return FLXK_Val::str( FLXK_Val::arr( $def['looks'][ $s ] ?? array() )['label'] ?? null, $s );
			}
			if ( '@tone' === $path ) {
				return FLXBK_Section_Service::tone_labels()[ $s ] ?? $s;
			}
			$f = self::fields( $type )[ $path ] ?? array();
			if ( isset( $f['choices'] ) ) {
				return FLXK_Val::str( FLXK_Val::arr( $f['choices'] )[ $s ] ?? null, $s );
			}
			return trim( wp_strip_all_tags( str_replace( '<br>', "\n", $s ) ) );
		}
		if ( ! is_array( $v ) ) {
			return '';
		}
		if ( array_is_list( $v ) ) {
			$lines = array();
			foreach ( $v as $row ) {
				$one = is_array( $row ) ? self::say( $type, '', $row ) : FLXK_Val::str( $row );
				if ( '' !== $one ) {
					$lines[] = $one;
				}
			}
			return implode( "\n", $lines );
		}
		$page = FLXK_Val::int( $v['page'] ?? 0 );
		$ref  = ! $page && is_string( $v['page'] ?? null ) && str_starts_with( $v['page'], '@' ) ? $v['page'] : ''; // A page that is still to be made.
		if ( $page || '' !== $ref || isset( $v['url'] ) ) {
			$to = $page ? get_the_title( $page ) : ( '' !== $ref ? $ref : FLXK_Val::str( $v['url'] ?? '' ) );
			return trim( FLXK_Val::str( $v['label'] ?? '' ) . ' → ' . $to, ' →' );
		}
		$image = FLXK_Val::int( $v['id'] ?? 0 );
		if ( $image ) {
			return get_the_title( $image );
		}
		$words = array();
		foreach ( $v as $x ) {
			$one = is_scalar( $x ) && ! is_bool( $x ) ? trim( wp_strip_all_tags( (string) $x ) ) : '';
			if ( '' !== $one ) {
				$words[] = $one;
			}
		}
		return implode( ' · ', $words );
	}

	/**
	 * Lines "Field: value" of one side of a comparison.
	 *
	 * @param array<string,FieldDiff> $diff Changed paths.
	 * @param 'old'|'new'             $side Side.
	 */
	public static function lines( string $type, array $diff, string $side ): string {
		$out = array();
		foreach ( $diff as $path => $d ) {
			$text = self::say( $type, $path, $d[ $side ] );
			if ( '' !== $text ) {
				$out[] = self::path_label( $type, $path ) . ': ' . $text;
			}
		}
		return implode( "\n", $out );
	}

	/**
	 * Everything a visitor would read in a section.
	 *
	 * @param array<string,mixed> $attrs Attributes.
	 */
	public static function text( array $attrs ): string {
		$clean = FLXBK_Section_Sanitizer::attrs( $attrs );
		if ( null === $clean ) {
			return '';
		}
		$html = (string) preg_replace( '#</(?:p|h[1-6]|li|figure)>|<br\s*/?>#i', "\n", FLXBK_Section_Text::html( $clean ) );
		$text = html_entity_decode( wp_strip_all_tags( $html ), ENT_QUOTES, 'UTF-8' );
		return trim( (string) preg_replace( array( '/[ \t]+/', '/\s*\n\s*/' ), array( ' ', "\n" ), $text ) );
	}

	/**
	 * Rows of a list field.
	 *
	 * @param array<mixed> $v Value.
	 * @return list<array<string,mixed>>
	 */
	private static function rows( array $v ): array {
		return array_map( static fn( $row ): array => FLXK_Val::arr( $row ), array_values( $v ) );
	}
}
