<?php
/**
 * Addresses the theme needs on every page (donation page, cookie policy). Finding them takes one to three
 * queries, so the answer is kept in one autoloaded option until a page or a setting changes.
 *
 * @package fluxwp
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Option that keeps the addresses. */
const FLX_PAGE_URLS = 'flx_page_urls';

/**
 * An address, from the cache or found now.
 *
 * @param string            $name What it is ("donate", "cookie").
 * @param callable():string $find Finds it.
 */
function flx_page_url( string $name, callable $find ): string {
	// Another language, another address or another permalink structure: another answer.
	$for = md5( home_url( '/' ) . '|' . determine_locale() . '|' . get_option( 'permalink_structure' ) . '|' . FLX_VERSION );
	$all = get_option( FLX_PAGE_URLS );
	$all = is_array( $all ) ? $all : array();
	if ( isset( $all[ $for ][ $name ] ) && is_string( $all[ $for ][ $name ] ) ) {
		return $all[ $for ][ $name ];
	}
	$url = (string) $find();
	// A preview or a site that hides its pages must not leave its answer for everyone.
	if ( ! is_preview() && ! is_customize_preview() ) {
		$all[ $for ][ $name ] = $url;
		update_option( FLX_PAGE_URLS, array_slice( $all, -40, null, true ), true );
	}
	return $url;
}

/**
 * Forgets the addresses.
 */
function flx_page_urls_clear(): void {
	delete_option( FLX_PAGE_URLS );
}

/**
 * Forgets them when a page is written, moved to the trash or deleted.
 *
 * @param int $id Post.
 */
function flx_page_urls_clear_for( $id ): void {
	if ( 'page' === get_post_type( (int) $id ) && ! wp_is_post_revision( (int) $id ) ) {
		flx_page_urls_clear();
	}
}
add_action( 'save_post_page', 'flx_page_urls_clear' );
foreach ( array( 'trashed_post', 'untrashed_post' ) as $flx_hook ) {
	add_action( $flx_hook, 'flx_page_urls_clear_for' );
}
add_action( 'deleted_post', 'flx_page_urls_clear' );
foreach ( array( 'add_option_flx_ayarlar', 'update_option_flx_ayarlar', 'permalink_structure_changed', 'switch_theme', 'activated_plugin', 'deactivated_plugin' ) as $flx_hook ) {
	add_action( $flx_hook, 'flx_page_urls_clear', 10, 0 );
}
unset( $flx_hook );
