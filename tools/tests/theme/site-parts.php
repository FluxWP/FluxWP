<?php
/**
 * Puts a header and a footer pattern of the theme on a test site, for site-parts.mjs. Never on a site somebody uses.
 *
 *     wp eval-file tools/tests/theme/site-parts.php header-rows footer-wide --path=<test site>    "-" = the theme's own part
 */

defined( 'ABSPATH' ) || exit;

$registry = WP_Block_Patterns_Registry::get_instance();
foreach ( array( 'header', 'footer' ) as $i => $slug ) {
	foreach ( get_posts( array( 'post_type' => 'wp_template_part', 'name' => $slug, 'post_status' => 'any', 'numberposts' => -1 ) ) as $old ) {
		wp_delete_post( $old->ID, true );
	}
	$name = $args[ $i ] ?? '-';
	if ( '-' === $name ) {
		continue;
	}
	$pattern = $registry->get_registered( 'fluxwp/' . $name );
	if ( ! $pattern ) {
		WP_CLI::error( "No pattern fluxwp/$name" );
	}
	$id = wp_insert_post( wp_slash( array( 'post_type' => 'wp_template_part', 'post_name' => $slug, 'post_title' => $slug, 'post_status' => 'publish', 'post_content' => str_replace( '"type":"site-header"', '"type":"site-header","data":{"button":{"url":"/","label":"Donate"}}', $pattern['content'] ) ) ) );
	wp_set_object_terms( $id, get_stylesheet(), 'wp_theme' );
	wp_set_object_terms( $id, $slug, 'wp_template_part_area' );
}
