<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-headless
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/hooks.php ---------- */

foreach ( array( 'edited_term', 'delete_term', 'created_term' ) as $flxhl_hook ) {
	add_action(
		$flxhl_hook,
		static function ( $term_id ) {
			flxhl_purge( array( 'flx-headless:term:' . (int) $term_id, 'flx-headless:routes', FLXHL_Site_Service::MENU_TAG ) );
		}
	);
}

foreach ( array( 'blogname', 'blogdescription', 'site_icon', 'site_logo', 'show_on_front', 'page_on_front', 'page_for_posts', 'permalink_structure', 'wp_page_for_privacy_policy', 'flx_profile', 'theme_mods_' . get_stylesheet(), 'flxl_settings', 'woocommerce_currency' ) as $flxhl_hook ) {
	add_action(
		'update_option_' . $flxhl_hook,
		static function () {
			flxhl_purge( array( FLXHL_Frontend_Service::CACHE_TAG, FLXHL_Site_Service::MENU_TAG, 'flx-headless:routes' ) );
		}
	);
}

unset( $flxhl_hook );
foreach ( array( 'wp_sitemaps_posts_entry', 'wp_sitemaps_taxonomies_entry', 'wp_sitemaps_users_entry' ) as $flxhl_hook ) {
	add_filter(
		$flxhl_hook,
		static function ( $entry ) {
			$fe = flxhl_sitemap_frontend();
			if ( null === $fe || ! is_array( $entry ) || empty( $entry['loc'] ) ) {
				return $entry;
			}
			$entry['loc'] = FLXHL_Frontend_Service::to_front( flxhl_str( $entry['loc'] ), $fe );
			return $entry;
		},
		50
	);
}

unset( $flxhl_hook );
add_action(
	'template_redirect',
	static function () {
		$mode = FLXHL_Frontend_Service::raw()['wp_front'];
		if ( 'keep' === $mode || flxhl_keep_wp_page() ) {
			return;
		}
		$fe = FLXHL_Frontend_Service::default();
		if ( null === $fe ) {
			return;
		}
		$uri  = isset( $_SERVER['REQUEST_URI'] ) ? flxhl_str( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '/'; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		$path = FLXHL_Frontend_Service::front_path( $uri );
		if ( null === $path ) {
			return;
		}
		if ( 'redirect' === $mode ) {
			wp_redirect( $fe->url . $path, 301, 'Flux Headless' ); // phpcs:ignore WordPress.Security.SafeRedirect.wp_redirect_wp_redirect -- the front end is an address the administrator entered.
			exit;
		}
		header( 'Link: <' . esc_url_raw( $fe->url . $path ) . '>; rel="canonical"', false );
	},
	1
);

add_filter(
	'wp_robots',
	static function ( $robots ) {
		if ( 'noindex' !== FLXHL_Frontend_Service::raw()['wp_front'] || is_admin() || ( function_exists( 'is_graphql_request' ) && is_graphql_request() ) || flxhl_keep_wp_page() ) {
			return $robots;
		}
		$robots            = flxhl_arr( $robots );
		$robots['noindex'] = true;
		unset( $robots['index'] );
		return $robots;
	},
	99
);
