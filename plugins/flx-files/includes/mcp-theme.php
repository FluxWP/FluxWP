<?php
/**
 * Limit external MCP file tools to the current theme on Multisite.
 *
 * @flx-lazy
 * @package FLX_Files
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/mcp.php';

/**
 * Resolve an MCP tool path. An empty path opens the active theme in list calls.
 *
 * @return string|WP_Error
 */
function flxfm_mcp_theme_path( string $path, string $tool ) {
	$root = flxfm_rel_of( get_stylesheet_directory() );
	$path = flxfm_clean( $path );
	if ( is_wp_error( $path ) ) {
		return $path;
	}

	if ( '' === $path && 'flxfm_list' === $tool && false !== $root ) {
		$path = $root;
	}

	$error = FLXFM_FS::err( 'theme_scope', 'This tool can access only the active theme on this site.', 403 );
	if ( ! $root || ( $path !== $root && 0 !== strpos( $path, $root . '/' ) ) ) {
		return $error;
	}

	$absolute = flxfm_root();
	foreach ( explode( '/', $path ) as $part ) {
		$absolute .= '/' . $part;
		if ( '.' === $part[0] || is_link( $absolute ) ) {
			return $error;
		}
	}

	return $path;
}

/** Check that a write targets a static file in this site's own child theme. */
function flxfm_mcp_theme_writable( string $path ): bool {
	if ( ! wp_get_theme()->parent() || ! preg_match( '/\A[a-z0-9_-]+\.(?:css|json)\z/i', basename( $path ) ) ) {
		return false;
	}

	$stylesheet = get_stylesheet();
	$site       = get_current_blog_id();
	foreach ( get_sites( array( 'fields' => 'ids', 'number' => 0 ) ) as $other_site ) {
		if ( $site !== (int) $other_site && ( $stylesheet === get_blog_option( $other_site, 'stylesheet' ) || $stylesheet === get_blog_option( $other_site, 'template' ) ) ) {
			return false;
		}
	}

	return true;
}

function flxfm_mcp_theme_tool_names(): array {
	return array( 'flxfm_list', 'flxfm_read', 'flxfm_write', 'flxfm_replace' );
}

/** Check the request at invocation time, including when the registry was cached earlier. */
function flxfm_mcp_theme_tools( array $tools ): array {
	foreach ( flxfm_mcp_theme_tool_names() as $name ) {
		$run                  = $tools[ $name ]['run'];
		$write                = empty( $tools[ $name ]['readonly'] );
		$tools[ $name ]['run'] = static function ( $args ) use ( $name, $run, $write ) {
			if ( ! flxfm_is_mcp_request() ) {
				return $run( $args );
			}
			$path = flxfm_mcp_theme_path( (string) ( $args['path'] ?? '' ), $name );
			if ( is_wp_error( $path ) ) {
				throw new Exception( $path->get_error_message() );
			}
			if ( $write && ! flxfm_mcp_theme_writable( $path ) ) {
				throw new Exception( 'This tool can write only CSS and JSON files in a child theme used exclusively by this site.' );
			}
			$args['path'] = $path;
			if ( 'flxfm_list' === $name ) {
				return flxfm_tool_call(
					false,
					static function () use ( $path ) {
						$listing = FLXFM_FS::list_dir( $path, array( 'no_count' => true ) );
						if ( is_wp_error( $listing ) ) {
							return $listing;
						}
						$items = array_filter(
							$listing['items'],
							static function ( $item ) {
								return empty( $item['link'] ) && empty( $item['sensitive'] );
							}
						);
						return array( 'path' => $listing['path'], 'items' => array_values( array_map( 'flxfm_tool_item', $items ) ) );
					}
				);
			}
			return $run( $args );
		};
	}
	return $tools;
}
