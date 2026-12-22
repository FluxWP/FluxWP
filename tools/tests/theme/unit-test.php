<?php
/**
 * Palette, addresses and fonts of the theme. Run on a disposable site (it writes and puts back options and pages):
 *
 *   wp --path=<site> --user=1 eval-file tools/tests/theme/unit-test.php
 */

defined( 'ABSPATH' ) || exit( 1 );

is_user_logged_in() || exit( "Run with --user=1: the site's own styles are only linked to the theme for somebody who may edit it.\n" );

$bad = 0;
$ran = 0;
$is  = static function ( bool $ok, string $what ) use ( &$bad, &$ran ) {
	++$ran;
	if ( ! $ok ) {
		++$bad;
		echo "FAIL  $what\n";
	}
};

/* 1. Any brand colour gives a readable palette. */
$colors = array( '#4338CA', '#242B52', '#0152B3', '#3368B0', '#073F43', '#1F7A3A', '#FFE600', '#F4B01E', '#FF7A00', '#00E5FF', '#FFFFFF', '#000000', '#808080', '#E11D48', '#A3E635', '#F9A8D4' );
for ( $i = 0; $i < 200; $i++ ) {
	$colors[] = sprintf( '#%06x', crc32( 'c' . $i ) & 0xffffff );
}
$low = array();
foreach ( $colors as $c ) {
	$m = flx_brand_palette( array( 'primary' => $c, 'accent' => $colors[ crc32( $c ) % count( $colors ) ] ) );
	$p = $m['palette'];
	$pairs = array(
		'button'      => array( $p['white'], $p['primary'] ),
		'pressed'     => array( $p['white'], $p['primary-dark'] ),
		'link'        => array( $p['primary'], $p['base'] ),
		'text/base'   => array( $p['text'], $p['base'] ),
		'text/mint'   => array( $p['text'], $p['mint'] ),
		'text/soft'   => array( $p['text'], $p['mint-soft'] ),
		'ink/mint'    => array( $p['ink'], $p['mint'] ),
		'on primary'  => array( $m['on']['primary'], $p['primary'] ),
		'on accent'   => array( $m['on']['leaf'], $p['leaf'] ),
		'dark button' => array( '#ffffff', $m['dark']['primary'] ),
		'dark link'   => array( $m['dark']['link'], flx_color_mix( $p['ink'], '#000000', 0.55 ) ),
	);
	foreach ( $pairs as $name => $pair ) {
		$r = flx_color_contrast( $pair[0], $pair[1] );
		$low[ $name ] = min( $low[ $name ] ?? 21, $r );
		$is( $r >= FLX_CONTRAST, sprintf( '%s of %s: %.2f', $name, $c, $r ) );
	}
}
echo 'lowest contrast: ' . implode( ', ', array_map( static fn( $k, $v ) => $k . ' ' . round( $v, 2 ), array_keys( $low ), $low ) ) . "\n";
$is( array() === flx_brand_palette( array( 'accent' => '#ff0000' ) ), 'no primary, no palette' );
$is( array() === flx_brand_palette( array( 'primary' => 'red;}' ) ), 'not a colour, no palette' );
$given = flx_brand_palette( array( 'primary' => '#0a5', 'mint_soft' => '#fafafa', 'dark_primary' => '#123456' ) );
$is( '#fafafa' === $given['palette']['mint-soft'] && '#123456' === $given['dark']['primary'], 'given colours are kept' );

/* 2. The palette reaches the page, under what was chosen by hand. */
$profile = get_option( 'flx_profile' );
$color   = static function ( string $slug ): string {
	wp_clean_theme_json_cache();
	// Theme first, then what was chosen: the last one counts.
	return preg_match_all( '/--wp--preset--color--' . $slug . ':\s*([^;]+);/', wp_get_global_stylesheet( array( 'variables' ) ), $m ) ? strtolower( (string) end( $m[1] ) ) : '';
};
$user    = (int) WP_Theme_JSON_Resolver::get_user_global_styles_post_id();
$old     = (string) get_post( $user )->post_content;
$write   = static function ( array $data ) use ( $user ): void {
	wp_update_post( array( 'ID' => $user, 'post_content' => wp_slash( (string) wp_json_encode( $data + array( 'version' => 3, 'isGlobalStylesUserThemeJSON' => true ) ) ) ) );
};
$write( array() );
$is( '#1f2937' === $color( 'primary' ), 'stock colour without a profile colour' );
$set = static function ( array $colors ) use ( $profile ): void {
	update_option( 'flx_profile', array( 'colors' => $colors ) + ( is_array( $profile ) ? $profile : array() ) );
	do_action( 'flx_profile_updated' );
};
$set( array( 'primary' => '#ffcc00' ) );
if ( flx_site_palette() ) {
	$made = flx_brand_palette( array( 'primary' => '#ffcc00' ) );
	$is( $color( 'primary' ) === $made['palette']['primary'], 'profile colour in the page: ' . $color( 'primary' ) );
	$is( false !== strpos( wp_get_global_stylesheet( array( 'variables' ) ), '--wp--custom--dark--primary: ' . $made['dark']['primary'] ), 'dark shade in the page' );
	add_filter( 'flx_brand_palette', '__return_false' );
	$is( '#1f2937' === $color( 'primary' ), 'filter turns it off' );
	remove_filter( 'flx_brand_palette', '__return_false' );
	foreach ( glob( get_theme_file_path( 'styles/*.json' ) ) as $file ) {
		if ( 'antrasit.json' === basename( $file ) ) {
			continue; // The stock colours under another name: the brand colours come through (see below).
		}
		$style = json_decode( (string) file_get_contents( $file ), true );
		$write( array( 'settings' => $style['settings'], 'styles' => $style['styles'] ?? array() ) );
		$want = strtolower( array_column( $style['settings']['color']['palette'], 'color', 'slug' )['primary'] );
		$is( $color( 'primary' ) === $want, basename( $file ) . ' stays when chosen: ' . $color( 'primary' ) );
	}
	$stock = json_decode( (string) file_get_contents( get_theme_file_path( 'theme.json' ) ), true );
	$write( array( 'settings' => array( 'color' => array( 'palette' => array( 'theme' => $stock['settings']['color']['palette'] ) ), 'custom' => array( 'dark' => $stock['settings']['custom']['dark'] ) ) ) );
	$is( $color( 'primary' ) === $made['palette']['primary'], 'a copy of the stock palette is not a choice: ' . $color( 'primary' ) );
	$own = $stock['settings']['color']['palette'];
	$own[0]['color'] = '#abcdef';
	$write( array( 'settings' => array( 'color' => array( 'palette' => array( 'theme' => $own ) ) ) ) );
	$is( '#abcdef' === $color( 'primary' ), 'a hand-picked colour stays' );
} else {
	$is( flx_brand_active(), 'no palette only with a brand plugin' );
}
false === $profile ? delete_option( 'flx_profile' ) : update_option( 'flx_profile', $profile );
wp_update_post( array( 'ID' => $user, 'post_content' => wp_slash( $old ) ) );
wp_clean_theme_json_cache();

/* 3. Addresses: found once, forgotten when a page changes. */
global $wpdb;
$n   = 0;
$ask = static function () use ( &$n ): string {
	return flx_page_url( 'test', static function () use ( &$n ): string {
		++$n;
		return 'https://example.org/' . $n;
	} );
};
flx_page_urls_clear();
$ask();
$ask();
$is( 1 === $n, 'found once' );
$page = wp_insert_post( array( 'post_type' => 'page', 'post_title' => 'Flx unit test', 'post_status' => 'publish' ) );
$ask();
$is( 2 === $n, 'again after a new page' );
wp_update_post( array( 'ID' => $page, 'post_name' => 'flx-unit-moved' ) );
$ask();
$is( 3 === $n, 'again after a new address' );
wp_trash_post( $page );
$ask();
$is( 4 === $n, 'again after the trash' );
wp_delete_post( $page, true );
$ask();
$is( 5 === $n, 'again after deleting' );
$post = wp_insert_post( array( 'post_type' => 'post', 'post_title' => 'Flx unit test', 'post_status' => 'draft' ) );
$ask();
$is( 5 === $n, 'a post does not matter' );
wp_delete_post( $post, true );
flx_page_urls_clear();
flx_bagis_url();
flx_ayar_policy_url();
$q = $wpdb->num_queries;
flx_bagis_url();
flx_ayar_policy_url();
$is( $q === $wpdb->num_queries, 'both addresses without a query: ' . ( $wpdb->num_queries - $q ) );
flx_page_urls_clear();

/* 4. Fonts of the first screen. */
$is( 2 === count( flx_first_fonts( 'Plain text' ) ), 'two files for a page in plain Latin' );
$is( 4 === count( flx_first_fonts( 'Bağış' ) ), 'four with letters of the extended set' );

echo $bad ? "$bad of $ran failed\n" : "$ran checks passed\n";
exit( $bad ? 1 : 0 );
