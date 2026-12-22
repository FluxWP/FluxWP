<?php
/**
 * Brand palette: the site's colours from the organisation profile (Flux Setup › Profile › colors).
 *
 * `primary` (and `accent`, `secondary` when given) become the whole palette: the pressed shade, quiet grounds,
 * lines, headings, the dark-mode shades and the words on a button. Contrast is worked out here and brought to
 * at least 4.5:1, so a pale brand colour cannot make a button unreadable. Any other palette name in the profile
 * (`ink`, `text`, `mint`, `mint_soft`, `line`, `base`, `primary_dark`, `dark_accent` …) is taken as it is;
 * `dark_primary` is darkened when white words on it could not be read.
 *
 * The result goes into the theme's layer of theme.json: what somebody chose in the Site Editor (colours or a
 * style variation) stays on top. A brand plugin (`flx-preset-*`) that makes its own palette is left alone;
 * `add_filter( 'flx_brand_palette', '__return_true' )` turns this on for it, `__return_false` turns it off.
 *
 * @package fluxwp
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Lowest contrast of text on its ground (WCAG AA). */
const FLX_CONTRAST = 4.5;

/**
 * Relative luminance (WCAG).
 *
 * @param string $hex #rrggbb.
 */
function flx_color_luminance( string $hex ): float {
	$sum = 0.0;
	foreach ( array( 0.2126, 0.7152, 0.0722 ) as $i => $weight ) {
		$v    = hexdec( substr( $hex, 1 + 2 * $i, 2 ) ) / 255;
		$sum += $weight * ( $v <= 0.04045 ? $v / 12.92 : ( ( $v + 0.055 ) / 1.055 ) ** 2.4 );
	}
	return $sum;
}

/**
 * Contrast of two colours (1–21).
 *
 * @param string $a #rrggbb.
 * @param string $b #rrggbb.
 */
function flx_color_contrast( string $a, string $b ): float {
	$x = flx_color_luminance( $a );
	$y = flx_color_luminance( $b );
	return ( max( $x, $y ) + 0.05 ) / ( min( $x, $y ) + 0.05 );
}

/**
 * Like CSS color-mix( in srgb, $a <keep>, $b ).
 *
 * @param string $a    #rrggbb.
 * @param string $b    #rrggbb.
 * @param float  $keep Share of $a, 0–1.
 */
function flx_color_mix( string $a, string $b, float $keep ): string {
	$out = '#';
	for ( $i = 1; $i < 7; $i += 2 ) {
		$out .= sprintf( '%02x', (int) round( hexdec( substr( $a, $i, 2 ) ) * $keep + hexdec( substr( $b, $i, 2 ) ) * ( 1 - $keep ) ) );
	}
	return $out;
}

/**
 * The colour itself when it reads well on the ground, else its nearest shade (towards $to) that does.
 *
 * @param string $color  #rrggbb.
 * @param string $ground #rrggbb.
 * @param string $to     Black or white.
 */
function flx_color_readable( string $color, string $ground, string $to = '#000000' ): string {
	for ( $keep = 100; $keep > 0; $keep -= 2 ) {
		$hex = flx_color_mix( $color, $to, $keep / 100 );
		if ( flx_color_contrast( $hex, $ground ) >= FLX_CONTRAST ) {
			return $hex;
		}
	}
	return $to;
}

/**
 * #rgb or #rrggbb → #rrggbb in small letters, '' for anything else.
 *
 * @param mixed $value Colour.
 */
function flx_color_hex( $value ): string {
	$hex = is_string( $value ) ? strtolower( (string) sanitize_hex_color( trim( $value ) ) ) : '';
	return 4 === strlen( $hex ) ? '#' . $hex[1] . $hex[1] . $hex[2] . $hex[2] . $hex[3] . $hex[3] : $hex;
}

/**
 * A palette from the brand's colours.
 *
 * @param array<string,mixed> $colors Profile colours: primary (required), accent, secondary, or any palette name.
 * @return array{palette:array<string,string>,dark:array<string,string>,on:array<string,string>}|array{} Slug → colour; empty without a primary.
 */
function flx_brand_palette( array $colors ): array {
	$given = array();
	foreach ( $colors as $key => $value ) {
		$hex = flx_color_hex( $value );
		if ( '' !== $hex ) {
			$given[ str_replace( '_', '-', sanitize_key( (string) $key ) ) ] = $hex;
		}
	}
	if ( ! isset( $given['primary'] ) ) {
		return array();
	}
	$brand = $given['primary'];
	// The theme writes white on the primary colour and the primary colour on white: both must be readable.
	$primary = flx_color_readable( $brand, '#ffffff' );
	$ink     = $given['ink'] ?? flx_color_mix( $primary, '#0b0f19', 0.22 );
	$leaf    = $given['accent'] ?? $given['secondary'] ?? flx_color_mix( $primary, '#ffffff', 0.72 );
	$mint    = $given['mint'] ?? flx_color_mix( $brand, '#ffffff', 0.09 );
	$palette = array(
		'primary'      => $primary,
		'primary-dark' => $given['primary-dark'] ?? flx_color_mix( $primary, '#000000', 0.8 ),
		'leaf'         => $leaf,
		'ink'          => flx_color_readable( $ink, $mint ),
		'text'         => flx_color_readable( $given['text'] ?? flx_color_mix( $primary, '#4b5563', 0.08 ), $mint ),
		'mint'         => $mint,
		'mint-soft'    => $given['mint-soft'] ?? flx_color_mix( $brand, '#ffffff', 0.045 ),
		'line'         => $given['line'] ?? flx_color_mix( $brand, '#ffffff', 0.16 ),
		'base'         => $given['base'] ?? '#ffffff',
		'table-head'   => $given['table-head'] ?? flx_color_mix( $brand, '#f1f2f4', 0.05 ),
		'white'        => '#ffffff',
	);
	// Extra choices in the colour picker; nothing in the theme depends on them.
	if ( isset( $given['secondary'] ) && $given['secondary'] !== $leaf ) {
		$palette['secondary'] = $given['secondary'];
	}
	if ( $primary !== $brand ) {
		$palette['brand'] = $brand;
	}

	// Dark mode (parts/base.css, "Koyu mod"): the ground is the ink mixed with black.
	$dark_surface = $given['dark-surface'] ?? flx_color_mix( $palette['ink'], '#000000', 0.55 );
	$dark         = array(
		// Buttons are written in white in dark mode, too: a colour that was given is brought to 4.5:1 like the main one.
		'primary' => flx_color_readable( $given['dark-primary'] ?? flx_color_mix( $brand, '#ffffff', 0.85 ), '#ffffff' ),
		'link'    => $given['dark-accent'] ?? flx_color_readable( flx_color_mix( $brand, '#ffffff', 0.45 ), $dark_surface, '#ffffff' ),
	);
	foreach ( array( 'bg', 'surface', 'ink', 'text', 'line', 'mint', 'mint-soft' ) as $name ) {
		if ( isset( $given[ 'dark-' . $name ] ) ) {
			$dark[ $name ] = $given[ 'dark-' . $name ];
		}
	}

	// Words on a coloured ground: white, the ink, or black.
	$on = array();
	foreach ( array( 'primary', 'leaf' ) as $slug ) {
		$on[ $slug ] = '#000000';
		foreach ( array( '#ffffff', $palette['ink'] ) as $text ) {
			if ( flx_color_contrast( $text, $palette[ $slug ] ) >= FLX_CONTRAST ) {
				$on[ $slug ] = $text;
				break;
			}
		}
	}
	return array(
		'palette' => $palette,
		'dark'    => $dark,
		'on'      => $on,
	);
}

/** Option: fingerprint of the profile colours that may not change the look yet; '-' = none. */
const FLX_PALETTE_HOLD = 'flx_palette_hold';

/** @param array<string,mixed> $colors Profile colours. */
function flx_palette_key( array $colors ): string {
	return md5( (string) wp_json_encode( $colors ) );
}

/**
 * Were these colours in the profile before the theme made palettes from them (0.11.0)? An update never repaints a
 * site: such colours wait until somebody changes one of them, a new site uses its colours at once.
 *
 * @param array<string,mixed> $colors Profile colours.
 */
function flx_palette_held( array $colors ): bool {
	$held = get_option( FLX_PALETTE_HOLD );
	if ( ! is_string( $held ) ) {
		$held = $colors ? flx_palette_key( $colors ) : '-';
		update_option( FLX_PALETTE_HOLD, $held, true );
	}
	return $colors && flx_palette_key( $colors ) === $held;
}
add_action(
	'after_switch_theme',
	static function (): void {
		add_option( FLX_PALETTE_HOLD, '-', '', true );
	}
);

/**
 * The palette made from this site's profile; empty when the profile has no colours or a brand plugin makes its own.
 *
 * @return array{palette:array<string,string>,dark:array<string,string>,on:array<string,string>}|array{}
 */
function flx_site_palette(): array {
	static $memo = array();
	if ( ! function_exists( 'flx_profile' ) ) {
		return array();
	}
	$colors = flx_profile( 'colors', array() );
	$colors = is_array( $colors ) ? array_filter( $colors ) : array();
	$brand  = flx_brand_active();
	/**
	 * Whether the theme makes its palette from the profile colours. Off by default while a brand plugin
	 * (flx-preset-*) is active (those bring their own colours) and for colours older than theme 0.11.0.
	 */
	if ( ! apply_filters( 'flx_brand_palette', ! $brand && ! flx_palette_held( $colors ) ) || ! $colors ) {
		return array();
	}
	$key = flx_palette_key( $colors );
	if ( ! isset( $memo[ $key ] ) ) {
		$memo[ $key ] = flx_brand_palette( $colors );
	}
	return $memo[ $key ];
}

/*
 * Theme layer. Priority 5: a plugin that changes the palette itself (default priority) has the last word.
 */
add_filter(
	'wp_theme_json_data_theme',
	static function ( $theme_json ) {
		$made = flx_site_palette();
		if ( ! $made ) {
			return $theme_json;
		}
		$data  = $theme_json->get_data();
		$stock = $data['settings']['color']['palette'] ?? array();
		$stock = is_array( $stock ) ? ( $stock['theme'] ?? $stock ) : array();
		$names = array(
			'secondary' => __( 'Secondary', 'fluxwp' ),
			'brand'     => __( 'Brand', 'fluxwp' ),
		);
		$list  = array();
		$left  = $made['palette'];
		foreach ( $stock as $entry ) {
			$slug = (string) ( $entry['slug'] ?? '' );
			if ( isset( $left[ $slug ] ) ) {
				$entry['color'] = $left[ $slug ];
				unset( $left[ $slug ] );
			}
			$list[] = $entry;
		}
		foreach ( $left as $slug => $color ) {
			$list[] = array(
				'slug'  => $slug,
				'name'  => $names[ $slug ] ?? $slug,
				'color' => $color,
			);
		}
		return $theme_json->update_with(
			array(
				'version'  => 3,
				'settings' => array(
					'color'  => array( 'palette' => $list ),
					'custom' => array(
						'dark' => $made['dark'],
						'on'   => $made['on'],
					),
				),
			)
		);
	},
	5
);

/**
 * The setup wizard may have copied the theme's stock palette into the site's own styles (its first colour style,
 * Anthracite, is the stock palette). Such a copy is not a choice: it would hide the brand colours. Nothing saved is
 * changed, only what is read; without colours in the profile the site looks as before.
 *
 * @param array<string,mixed> $settings Settings of the user layer.
 * @param array<string,mixed> $stock    Settings of theme.json.
 * @return array<string,mixed>
 */
function flx_drop_stock_palette( array $settings, array $stock ): array {
	$ours = array_column( (array) ( $stock['color']['palette'] ?? array() ), 'color', 'slug' );
	foreach ( array( 'custom', 'theme' ) as $origin ) {
		$palette = $settings['color']['palette'][ $origin ] ?? array();
		if ( ! is_array( $palette ) || ! $palette ) {
			continue;
		}
		$saved = array_column( $palette, 'color', 'slug' );
		foreach ( array( 'primary', 'primary-dark', 'leaf' ) as $slug ) {
			if ( ! isset( $saved[ $slug ], $ours[ $slug ] ) || 0 !== strcasecmp( (string) $saved[ $slug ], (string) $ours[ $slug ] ) ) {
				continue 2;
			}
		}
		$palette = array_values(
			array_filter(
				$palette,
				static fn( $entry ): bool => ! isset( $ours[ $entry['slug'] ?? '' ] ) || 0 !== strcasecmp( (string) ( $entry['color'] ?? '' ), (string) $ours[ $entry['slug'] ] )
			)
		);
		if ( $palette ) {
			$settings['color']['palette'][ $origin ] = $palette;
		} else {
			unset( $settings['color']['palette'][ $origin ] );
		}
		foreach ( (array) ( $stock['custom']['dark'] ?? array() ) as $key => $value ) {
			if ( ( $settings['custom']['dark'][ $key ] ?? null ) === $value ) {
				unset( $settings['custom']['dark'][ $key ] );
			}
		}
	}
	if ( isset( $settings['color']['palette'] ) && ! $settings['color']['palette'] ) {
		unset( $settings['color']['palette'] );
	}
	return $settings;
}

add_filter(
	'wp_theme_json_data_user',
	static function ( $theme_json ) {
		$data = $theme_json->get_data();
		if ( empty( $data['settings']['color']['palette'] ) || ! flx_site_palette() ) {
			return $theme_json;
		}
		$stock    = wp_json_file_decode( get_template_directory() . '/theme.json', array( 'associative' => true ) );
		$settings = flx_drop_stock_palette( $data['settings'], is_array( $stock ) ? (array) ( $stock['settings'] ?? array() ) : array() );
		if ( $settings === $data['settings'] ) {
			return $theme_json;
		}
		$data['settings'] = $settings;
		return new WP_Theme_JSON_Data( $data, 'custom' );
	},
	5
);

foreach ( array( 'add_option_flx_profile', 'update_option_flx_profile', 'delete_option_flx_profile' ) as $flx_hook ) {
	add_action( $flx_hook, 'wp_clean_theme_json_cache' );
}
unset( $flx_hook );
// Some plugins read the theme before these filters exist.
if ( did_filter( 'wp_theme_json_data_theme' ) ) {
	wp_clean_theme_json_cache();
}

/*
 * Tones (docs/flx-blocks/SECTIONS.md): Flux Blocks works the five tones out from the palette above. theme.json
 * can set any single value, in settings.custom.tone.<tone>.<name> and settings.custom.dark.tone.<tone>.<name>:
 * "tone": { "soft": { "bg": "#f5f0e6" } }. The text colours are checked against it afterwards.
 */
add_filter(
	'flx_section_tones',
	static function ( $sets, $dark = false ) {
		$sets   = (array) $sets;
		$custom = wp_get_global_settings( $dark ? array( 'custom', 'dark', 'tone' ) : array( 'custom', 'tone' ) );
		foreach ( is_array( $custom ) ? $custom : array() as $tone => $values ) {
			if ( ! isset( $sets[ $tone ] ) || ! is_array( $values ) ) {
				continue;
			}
			foreach ( $values as $name => $value ) {
				$name = _wp_to_kebab_case( (string) $name );
				$hex  = flx_color_hex( $value );
				if ( '' !== $hex && isset( $sets[ $tone ][ $name ] ) ) {
					$sets[ $tone ][ $name ] = array( $hex, $hex );
				}
			}
		}
		return $sets;
	},
	5,
	2
);
