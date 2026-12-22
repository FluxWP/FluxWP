<?php
/**
 * Tones: the colours a section reads (`--s-bg`, `--s-fg` …), made from the site's palette.
 *
 * Palette colours stay CSS variables, so the theme's dark mode and the Site Editor change them. What a
 * variable cannot do is worked out here: which text colour is readable on a palette colour (at least 4.5:1),
 * the quiet text, the accent as text, the shade of a pressed button. Only the tones used on a page are
 * printed.
 *
 * A theme or a preset overrides one value with `--flx-tone-<tone>-<name>` (CSS), or gives other colours to
 * the calculation with the `flx_section_tones` filter (PHP).
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Tone colours.
 */
final class FLXBK_Section_Tones {

	/** Lowest contrast of text. */
	const CONTRAST = 4.5;

	/** What a tone defines: name in `--s-<name>` and `--flx-tone-<tone>-<name>`. */
	const NAMES = array( 'bg', 'fg', 'head', 'muted', 'accent', 'accent-fg', 'card', 'card-fg', 'line' );

	/** Palette names of other themes for each colour we need, best first. */
	const ALIASES = array(
		'primary'   => array( 'primary', 'accent-1', 'accent', 'vivid-cyan-blue' ),
		'leaf'      => array( 'leaf', 'secondary', 'accent-2' ),
		'ink'       => array( 'ink', 'contrast', 'foreground' ),
		'text'      => array( 'text', 'contrast', 'foreground' ),
		'base'      => array( 'base', 'background' ),
		'mint-soft' => array( 'mint-soft', 'base-2', 'tertiary', 'accent-5' ),
		'line'      => array( 'line' ),
		'white'     => array( 'white' ),
	);

	/** @var array<string,array<string,array<string,array{0:string,1:string}>>>|null */
	private static $tones = null;

	/**
	 * CSS of one tone.
	 *
	 * @param string $tone Tone.
	 */
	public static function css( string $tone ): string {
		$all = self::all();
		if ( ! isset( $all['light'][ $tone ] ) ) {
			return '';
		}
		$light = self::rules( $tone, $all['light'][ $tone ] );
		$out   = '.flx-tone-' . $tone . '{' . $light . '}';
		// Two sections on the same ground read as one page: the space between them is not doubled.
		$same = '.flx-tone-' . $tone . ':not(.flx-fill,.flx-pad-none)';
		$out .= $same . '+' . $same . '{padding-block-start:0}';
		if ( isset( $all['dark'][ $tone ] ) ) {
			// Only what differs from the light tone.
			$dark = implode( ';', array_diff( explode( ';', self::rules( $tone, $all['dark'][ $tone ] ) ), explode( ';', $light ) ) );
			$out .= '' === $dark ? '' : '@media (prefers-color-scheme:dark){body.flx-dark .flx-tone-' . $tone . '{' . $dark . '}}';
		}
		return $out;
	}

	/**
	 * Colours of every tone, for tests and tools: mode → tone → name → colour (#rrggbb).
	 *
	 * @return array<string,array<string,array<string,string>>>
	 */
	public static function colors(): array {
		$out = array();
		foreach ( self::all() as $mode => $tones ) {
			foreach ( $tones as $tone => $values ) {
				$out[ $mode ][ $tone ] = array_map( static fn( array $v ): string => $v[1], $values );
			}
		}
		return $out;
	}

	/**
	 * Forgets the colours (tests, palette change in the same request).
	 */
	public static function reset(): void {
		self::$tones = null;
	}

	/**
	 * Declarations of a tone.
	 *
	 * @param string                             $tone   Tone.
	 * @param array<string,array{0:string,1:string}> $values Name → ( CSS, colour ).
	 */
	private static function rules( string $tone, array $values ): string {
		$out = array();
		foreach ( $values as $name => $v ) {
			// Names with an underscore are for _base.css only and cannot be overridden one by one.
			$out[] = '_' === $name[0] ? '--' . $name . ':' . $v[0] : '--s-' . $name . ':var(--flx-tone-' . $tone . '-' . $name . ',' . $v[0] . ')';
		}
		return implode( ';', $out );
	}

	/**
	 * Every tone in light and (FluxWP theme) dark mode: name → ( what CSS gets, its colour ).
	 *
	 * @return array<string,array<string,array<string,array{0:string,1:string}>>>
	 */
	private static function all(): array {
		if ( null !== self::$tones ) {
			return self::$tones;
		}
		$light = self::palette();
		$out   = array( 'light' => self::tones( $light, false ) );
		if ( current_theme_supports( 'flx-theme' ) ) {
			$out['dark'] = self::tones( self::dark_palette( $light ), true );
		}
		self::$tones = $out;
		return $out;
	}

	/**
	 * The five tones from a palette.
	 *
	 * @param array<string,array{0:string,1:string}> $p    Palette.
	 * @param bool                                   $dark Dark mode.
	 * @return array<string,array<string,array{0:string,1:string}>>
	 */
	private static function tones( array $p, bool $dark ): array {
		$white = self::pair( '#ffffff' );
		// The dark band: the deep ink in light mode; in dark mode a surface that stands out from the page.
		$night = $dark ? $p['surface'] : $p['ink'];
		$sets  = array(
			'base'    => self::plain( $p, $p['base'], $p['surface'] ),
			'soft'    => self::plain( $p, $p['mint-soft'], $p['surface'] ),
			'primary' => self::band( $p['primary'], $p ),
			'dark'    => self::band( self::luminance( $night[1] ) > 0.12 ? array( '#16181d', '#16181d' ) : $night, $p, true ),
			'accent'  => self::band( $p['leaf'], $p ),
		);
		/**
		 * Filters the tones before the readable colours are worked out: tone → name → array( CSS value, #rrggbb ).
		 * Give `bg` and any other name; the text colours are checked against them afterwards.
		 */
		$sets = (array) apply_filters( 'flx_section_tones', $sets, $dark );
		foreach ( $sets as $tone => $s ) {
			$s['accent-fg'] = self::contrast( $s['accent-fg'][1], $s['accent'][1] ) < self::CONTRAST ? self::pair( self::on( $s['accent'][1], $p['ink'][1] ) ) : $s['accent-fg'];
			foreach ( array( 'fg', 'head' ) as $name ) {
				$s[ $name ] = self::readable( $s[ $name ], array( $s['bg'][1], $s['card'][1] ) );
			}
			$s['card-fg'] = self::readable( $s['card-fg'], array( $s['card'][1] ) );
			$s['muted']   = self::readable( $s['muted'], array( $s['bg'][1], $s['card'][1] ) );
			// For _base.css: the accent as text, the shade of a pressed button, the soft disc behind an icon.
			$s['_at'] = self::readable( $s['accent'], array( $s['bg'][1], $s['card'][1] ) );
			$s['_ah'] = self::pair( self::pressed( $s['accent'][1], $s['accent-fg'][1] ) );
			// The button on a picture: the accent when it stands out from the dark veil, else white.
			$over     = self::contrast( $s['accent'][1], '#16181d' ) >= 3;
			$s['_oa'] = $over ? $s['accent'] : $white;
			$s['_of'] = $over ? $s['accent-fg'] : self::pair( '#16181d' );
			$s['_oh'] = $over ? $s['_ah'] : self::pair( '#dfe1e6' );
			foreach ( array( 0.1, 0.05, 0.0 ) as $keep ) {
				$s['_disc'] = self::pair( self::mix( $s['accent'][1], $s['card'][1], $keep ) );
				if ( self::contrast( $s['_at'][1], $s['_disc'][1] ) >= self::CONTRAST ) {
					break;
				}
			}
			$sets[ $tone ] = $s;
		}
		return $sets;
	}

	/**
	 * A tone on a light (in dark mode: dark) ground with cards.
	 *
	 * @param array<string,array{0:string,1:string}> $p    Palette.
	 * @param array{0:string,1:string}               $bg   Ground.
	 * @param array{0:string,1:string}               $card Card.
	 * @return array<string,array{0:string,1:string}>
	 */
	private static function plain( array $p, array $bg, array $card ): array {
		return array(
			'bg'        => $bg,
			'fg'        => $p['text'],
			'head'      => $p['ink'],
			'muted'     => self::pair( self::mix( $p['text'][1], $bg[1], 0.86 ) ),
			'accent'    => $p['primary'],
			'accent-fg' => self::pair( self::on( $p['primary'][1], $p['ink'][1] ) ),
			'card'      => $card,
			'card-fg'   => $p['text'],
			'line'      => $p['line'],
		);
	}

	/**
	 * A tone on a strong colour: one text colour, cards and lines are shades of the ground.
	 *
	 * @param array{0:string,1:string}               $bg     Ground.
	 * @param array<string,array{0:string,1:string}> $p      Palette.
	 * @param bool                                   $accent The button keeps the brand colour when it stands out.
	 * @return array<string,array{0:string,1:string}>
	 */
	private static function band( array $bg, array $p, bool $accent = false ): array {
		$on     = self::on( $bg[1], $p['ink'][1] );
		$button = $accent && self::contrast( $p['primary'][1], $bg[1] ) >= 3 ? $p['primary'] : self::pair( $on );
		return array(
			'bg'        => $bg,
			'fg'        => self::pair( self::mix( $on, $bg[1], 0.92 ) ),
			'head'      => self::pair( $on ),
			'muted'     => self::pair( self::mix( $on, $bg[1], 0.8 ) ),
			'accent'    => $button,
			'accent-fg' => $button[1] === $on ? ( '#ffffff' === $on ? $bg : self::pair( '#ffffff' ) ) : self::pair( self::on( $button[1], $p['ink'][1] ) ),
			'card'      => self::pair( self::mix( $on, $bg[1], 0.08 ) ),
			'card-fg'   => self::pair( self::mix( $on, $bg[1], 0.92 ) ),
			'line'      => self::pair( self::mix( $on, $bg[1], 0.24 ) ),
		);
	}

	/**
	 * The site's palette: name → ( CSS value, colour ).
	 *
	 * @return array<string,array{0:string,1:string}>
	 */
	private static function palette(): array {
		$have    = array();
		$palette = wp_get_global_settings( array( 'color', 'palette' ) );
		foreach ( array( 'default', 'theme', 'custom' ) as $origin ) {
			foreach ( is_array( $palette ) ? (array) ( $palette[ $origin ] ?? array() ) : array() as $c ) {
				$hex = is_array( $c ) ? self::hex( (string) ( $c['color'] ?? '' ) ) : '';
				if ( '' !== $hex && preg_match( '/^[a-z0-9-]+$/', (string) ( $c['slug'] ?? '' ) ) ) {
					$have[ (string) $c['slug'] ] = $hex;
				}
			}
		}
		$fallback = array(
			'primary'   => '#1f2937',
			'leaf'      => '#2563eb',
			'ink'       => '#111827',
			'text'      => '#4b5563',
			'base'      => '#ffffff',
			'mint-soft' => '#f6f6f4',
			'line'      => '#e3e3df',
			'white'     => '#ffffff',
		);
		$out      = array();
		foreach ( self::ALIASES as $name => $slugs ) {
			$out[ $name ] = self::pair( $fallback[ $name ] );
			foreach ( $slugs as $slug ) {
				if ( isset( $have[ $slug ] ) ) {
					$out[ $name ] = array( 'var(--wp--preset--color--' . $slug . ',' . $have[ $slug ] . ')', $have[ $slug ] );
					break;
				}
			}
		}
		// The theme swaps --flx-surface in dark mode; the palette's white stays white.
		$out['surface'] = current_theme_supports( 'flx-theme' ) ? array( 'var(--flx-surface,' . $out['white'][1] . ')', '#ffffff' ) : $out['white'];
		return $out;
	}

	/**
	 * Colours the FluxWP theme uses in dark mode (theme.css, "Koyu mod"): settings.custom.dark, else shades of
	 * the palette.
	 *
	 * @param array<string,array{0:string,1:string}> $p Light palette.
	 * @return array<string,array{0:string,1:string}>
	 */
	private static function dark_palette( array $p ): array {
		$custom  = wp_get_global_settings( array( 'custom', 'dark' ) );
		$custom  = is_array( $custom ) ? $custom : array();
		$get     = static function ( string $name, string $else ) use ( $custom ): string {
			$raw = $custom[ $name ] ?? $custom[ lcfirst( str_replace( ' ', '', ucwords( str_replace( '-', ' ', $name ) ) ) ) ] ?? '';
			$hex = self::hex( is_scalar( $raw ) ? (string) $raw : '' );
			return '' !== $hex ? $hex : $else;
		};
		$primary = $p['primary'][1];
		$ink     = $p['ink'][1];
		$bg      = $get( 'bg', self::mix( $ink, '#000000', 0.38 ) );
		$surface = $get( 'surface', self::mix( $ink, '#000000', 0.55 ) );
		return array(
			'primary'   => array( $p['primary'][0], $get( 'primary', self::mix( $primary, '#ffffff', 0.85 ) ) ),
			'leaf'      => $p['leaf'],
			'ink'       => array( $p['ink'][0], $get( 'ink', self::mix( $primary, '#ffffff', 0.08 ) ) ),
			'text'      => array( $p['text'][0], $get( 'text', self::mix( $primary, '#b4b8c4', 0.18 ) ) ),
			'base'      => array( 'var(--flx-d-bg,' . $bg . ')', $bg ),
			'mint-soft' => array( $p['mint-soft'][0], $get( 'mint-soft', self::mix( $primary, $bg, 0.1 ) ) ),
			'line'      => array( $p['line'][0], $get( 'line', self::mix( $primary, $bg, 0.28 ) ) ),
			'white'     => array( $p['white'][0], '#ffffff' ),
			'surface'   => array( $p['surface'][0], $surface ),
		);
	}

	/* ---------- Colour arithmetic ---------- */

	/**
	 * A colour as it is when readable on every ground, else the nearest shade that is.
	 *
	 * @param array{0:string,1:string} $color   Colour.
	 * @param list<string>             $grounds Grounds (#rrggbb).
	 * @return array{0:string,1:string}
	 */
	private static function readable( array $color, array $grounds ): array {
		$ok = static function ( string $hex ) use ( $grounds ): bool {
			foreach ( $grounds as $g ) {
				if ( self::contrast( $hex, $g ) < self::CONTRAST ) {
					return false;
				}
			}
			return true;
		};
		if ( $ok( $color[1] ) ) {
			return $color;
		}
		$to = self::luminance( $grounds[0] ) > 0.18 ? '#000000' : '#ffffff';
		for ( $keep = 0.95; $keep > 0; $keep -= 0.05 ) {
			$hex = self::mix( $color[1], $to, $keep );
			if ( $ok( $hex ) ) {
				return self::pair( $hex );
			}
		}
		return self::pair( $to );
	}

	/**
	 * A button under the pointer: the shade, darker or lighter, that differs most and keeps its words readable.
	 *
	 * @param string $button Button.
	 * @param string $text   Words on it.
	 */
	private static function pressed( string $button, string $text ): string {
		$best = $button;
		foreach ( array( '#000000', '#ffffff' ) as $to ) {
			$hex = self::mix( $button, $to, 0.86 );
			if ( self::contrast( $hex, $text ) >= self::CONTRAST && self::contrast( $hex, $button ) > self::contrast( $best, $button ) ) {
				$best = $hex;
			}
		}
		return $best;
	}

	/**
	 * Text colour for a ground: white, the brand's ink, or black when the ink is not dark enough.
	 *
	 * @param string $ground Ground.
	 * @param string $ink    Ink.
	 */
	public static function on( string $ground, string $ink ): string {
		if ( self::contrast( '#ffffff', $ground ) >= self::CONTRAST ) {
			return '#ffffff';
		}
		return self::contrast( $ink, $ground ) >= self::CONTRAST ? $ink : '#000000';
	}

	/** WCAG contrast of two colours. */
	public static function contrast( string $a, string $b ): float {
		$x = self::luminance( $a );
		$y = self::luminance( $b );
		return ( max( $x, $y ) + 0.05 ) / ( min( $x, $y ) + 0.05 );
	}

	/** Relative luminance. */
	private static function luminance( string $hex ): float {
		$sum = 0.0;
		foreach ( array( 0.2126, 0.7152, 0.0722 ) as $i => $weight ) {
			$v    = hexdec( substr( $hex, 1 + 2 * $i, 2 ) ) / 255;
			$sum += $weight * ( $v <= 0.04045 ? $v / 12.92 : ( ( $v + 0.055 ) / 1.055 ) ** 2.4 );
		}
		return $sum;
	}

	/** Like CSS color-mix( in srgb, $a <keep>, $b ). */
	private static function mix( string $a, string $b, float $keep ): string {
		$out = '#';
		for ( $i = 1; $i < 7; $i += 2 ) {
			$out .= str_pad( dechex( (int) round( hexdec( substr( $a, $i, 2 ) ) * $keep + hexdec( substr( $b, $i, 2 ) ) * ( 1 - $keep ) ) ), 2, '0', STR_PAD_LEFT );
		}
		return $out;
	}

	/** #rgb, #rrggbb or rgb() → #rrggbb; '' for anything else. */
	private static function hex( string $color ): string {
		$color = strtolower( trim( $color ) );
		if ( preg_match( '/^#([0-9a-f])([0-9a-f])([0-9a-f])$/', $color, $m ) ) {
			return '#' . $m[1] . $m[1] . $m[2] . $m[2] . $m[3] . $m[3];
		}
		if ( preg_match( '/^#[0-9a-f]{6}$/', $color ) ) {
			return $color;
		}
		if ( preg_match( '/^rgb\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*\)$/', $color, $m ) ) {
			return sprintf( '#%02x%02x%02x', min( 255, (int) $m[1] ), min( 255, (int) $m[2] ), min( 255, (int) $m[3] ) );
		}
		return '';
	}

	/**
	 * A colour that is its own CSS value.
	 *
	 * @param string $hex Colour.
	 * @return array{0:string,1:string}
	 */
	private static function pair( string $hex ): array {
		return array( $hex, $hex );
	}
}
