<?php
/**
 * Palette, addresses, fonts, templates and settings of the theme. Run on a disposable site (it writes and puts back options and pages):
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
$pale = flx_brand_palette( array( 'primary' => '#0b5e6f', 'dark_primary' => '#2bb8c4' ) );
$is( flx_color_contrast( '#ffffff', $pale['dark']['primary'] ) >= FLX_CONTRAST, 'a given dark primary carries white words' );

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
$held = get_option( 'flx_palette_hold' );
if ( ! flx_brand_active() ) {
	// A site updated from before 0.11.0: the colours it already had do not repaint it, a changed colour does.
	delete_option( 'flx_palette_hold' );
	$set( array( 'primary' => '#0a7d5a' ) );
	$is( '#1f2937' === $color( 'primary' ), 'an update keeps the look: ' . $color( 'primary' ) );
	$set( array( 'primary' => '#0152b3' ) );
	$is( '#1f2937' !== $color( 'primary' ), 'a changed colour is used' );
	// A new site: '-' from the first day.
	delete_option( 'flx_palette_hold' );
	do_action( 'after_switch_theme', 'fluxwp', wp_get_theme() );
	$set( array( 'primary' => '#0a7d5a' ) );
	$is( '#1f2937' !== $color( 'primary' ), 'a new site uses its colours at once' );
}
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
false === $held ? delete_option( 'flx_palette_hold' ) : update_option( 'flx_palette_hold', $held );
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

/* 5. Which template a page of sections gets. */
if ( WP_Block_Type_Registry::get_instance()->is_registered( 'flx/section' ) ) {
	$section = '<!-- wp:flx/section {"type":"cta","key":"a","data":{"heading":"Hello"},"align":"full"} /-->';
	$old     = "<!-- wp:paragraph -->\n<p>Older words</p>\n<!-- /wp:paragraph -->";
	$was     = array( get_option( 'show_on_front' ), get_option( 'page_on_front' ), $GLOBALS['wp_query'], $GLOBALS['wp_the_query'] );
	$page    = wp_insert_post( array( 'post_type' => 'page', 'post_title' => 'Flx unit test', 'post_status' => 'publish' ) );
	$saved   = get_block_template( get_stylesheet() . '//front-page' );
	$first   = static function ( string $filter, string $content, array $list ) use ( $page ): string {
		wp_update_post( wp_slash( array( 'ID' => $page, 'post_content' => $content ) ) );
		$GLOBALS['wp_query']     = new WP_Query( array( 'page_id' => $page ) ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
		$GLOBALS['wp_the_query'] = $GLOBALS['wp_query']; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
		return (string) apply_filters( $filter, $list )[0];
	};
	$is( 'page-full.php' === $first( 'page_template_hierarchy', $section . $old, array( 'page.php' ) ), 'a page that opens with a section: full width' );
	$is( 'page.php' === $first( 'page_template_hierarchy', $old . $section, array( 'page.php' ) ), 'older words first: the page template with its title stays' );
	$is( 'page.php' === $first( 'page_template_hierarchy', $old, array( 'page.php' ) ), 'no section: nothing changes' );
	update_option( 'show_on_front', 'page' );
	update_option( 'page_on_front', $page );
	if ( $saved && 'theme' === $saved->source ) {
		$is( 'page-full.php' === $first( 'frontpage_template_hierarchy', $section, array( 'front-page.php' ) ), 'home page of sections: its own content' );
		$is( 'page-full.php' === $first( 'frontpage_template_hierarchy', $old . $section, array( 'front-page.php' ) ), 'home page with a section further down: its own content' );
		$is( 'front-page.php' === $first( 'frontpage_template_hierarchy', '', array( 'front-page.php' ) ), 'empty home page: the front page template' );
		$is( 'front-page.php' === $first( 'frontpage_template_hierarchy', $old, array( 'front-page.php' ) ), 'home page without a section: the front page template' );
		$own = wp_insert_post( array( 'post_type' => 'wp_template', 'post_name' => 'front-page', 'post_title' => 'front-page', 'post_status' => 'publish', 'post_content' => $old ) );
		wp_set_object_terms( $own, get_stylesheet(), 'wp_theme' );
		$is( 'front-page.php' === $first( 'frontpage_template_hierarchy', $section, array( 'front-page.php' ) ), 'a front page template saved on the site stays' );
		wp_delete_post( $own, true );
	}
	update_option( 'show_on_front', $was[0] );
	update_option( 'page_on_front', $was[1] );
	list( , , $GLOBALS['wp_query'], $GLOBALS['wp_the_query'] ) = $was;
	wp_delete_post( $page, true );
}

/* 6. Settings a preset may write: a name for people, the machine's words beside it. */
$fields = apply_filters( 'flx_settings_schema', array() )['flx_ayarlar']['fields'];
$is( ! array_diff_key( array_intersect_key( flx_ayar_defaults(), $fields ), array_filter( $fields, static fn( $f ) => '' !== ( $f['label'] ?? '' ) && '' !== ( $f['note'] ?? '' ) ) ), 'every setting has a name and a note' );
$words = array();
foreach ( $fields as $f ) {
	array_push( $words, $f['label'], $f['desc'] ?? $f['label'] );
}
foreach ( array( 'tr_TR', 'de_DE', 'es_ES', 'fr_FR', 'pt_BR', 'ja', 'zh_CN', 'ar', 'ru_RU' ) as $locale ) {
	$there = ( include get_template_directory() . "/languages/$locale.l10n.php" )['messages'];
	$gone  = array_filter( array_unique( $words ), static fn( $w ) => '' === ( $there[ $w ] ?? '' ) );
	$is( ! $gone, "names and help texts of the settings in $locale: " . implode( ' | ', $gone ) );
}

/* 7. "Cookie preferences" stays after the visitor has chosen: the cookie part only loads with the notice. */
$base = (string) file_get_contents( get_template_directory() . '/assets/css/parts/base.min.css' );
$is( strpos( $base, '.flx-cookie-on .flx-cookie-open{display:block}' ) > strpos( $base, '.flx-cookie-open{display:none}' ), 'the way back to the cookie choice is in the part every page loads' );

/* 8. The menu: its button carries a word the visitor can read, and a list of pages is no list inside a list. */
$menu = do_blocks( '<!-- wp:navigation {"overlayMenu":"mobile"} --><!-- wp:page-list /--><!-- /wp:navigation -->' );
$tags = new WP_HTML_Tag_Processor( $menu );
$is( $tags->next_tag( array( 'class_name' => 'wp-block-navigation__responsive-container-open' ) ) && __( 'Menu', 'fluxwp' ) === $tags->get_attribute( 'data-label' ), 'the word on the menu button' );
$is( str_contains( $menu, 'wp-block-pages-list__item' ) && ! preg_match( '#<ul[^>]*>\s*<ul#', $menu ), 'the pages are entries of the menu itself' );
$is( str_contains( do_blocks( '<!-- wp:page-list /-->' ), '<ul class="wp-block-page-list' ), 'a page list outside a menu stays a list' );
$on  = static fn() => array( 'cookie_enabled' => 1 );
$off = static fn() => array( 'cookie_enabled' => 0 );
add_filter( 'pre_option_flx_ayarlar', $on );
$is( str_contains( flx_legal_links(), '#cerez-tercihleri' ), 'the footer has the way back to the cookie choice' );
remove_filter( 'pre_option_flx_ayarlar', $on );
add_filter( 'pre_option_flx_ayarlar', $off );
$is( ! str_contains( flx_legal_links(), '#cerez-tercihleri' ), 'and none while the notice is off' );
remove_filter( 'pre_option_flx_ayarlar', $off );

echo $bad ? "$bad of $ran failed\n" : "$ran checks passed\n";
exit( $bad ? 1 : 0 );
