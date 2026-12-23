<?php
/** Loaded once, by the newest copy of the shared module. */
defined( 'ABSPATH' ) || exit;
require_once __DIR__ . '/image.php';
require_once __DIR__ . '/publisher.php';

/** Retain the original paths in the database, editor state and internal filesystem operations. */
function flx_public_assets( $text ) {
	static $publishers = array();
	if ( ! is_string( $text ) || false === strpos( $text, '/' ) || ( defined( 'FLX_PUBLIC_ASSETS' ) && ! FLX_PUBLIC_ASSETS ) ) {
		return $text;
	}
	$site = site_url( '/assets' );
	if ( ! isset( $publishers[ $site ] ) ) {
		$roots = array();
		$theme = realpath( get_template_directory() );
		$child = realpath( get_stylesheet_directory() );
		foreach ( $GLOBALS['flx_brand_copies'] ?? array() as $copy ) {
			// During a rolling update older packages still assemble some URLs in the browser.
			if ( version_compare( $copy['version'] ?? '0', '1.11.0', '<' ) ) {
				continue;
			}
			$dir = dirname( $copy['file'], 3 );
			if ( $theme === $dir ) {
				$roots[ get_template_directory_uri() ] = $dir;
			} elseif ( $child === $dir ) {
				$roots[ get_stylesheet_directory_uri() ] = $dir;
			} else {
				$roots[ plugins_url( '', $dir . '/index.php' ) ] = $dir;
			}
		}
		// The web server checks these private markers before blocking direct legacy URLs.
		$directory = ABSPATH . 'assets';
		if ( ! is_dir( $directory ) && ! wp_mkdir_p( $directory ) ) {
			return $text;
		}
		foreach ( $roots as $root ) {
			$marker = $directory . '/.flx-' . basename( $root );
			if ( ! file_exists( $marker ) && is_writable( $directory ) ) {
				@touch( $marker );
			}
		}
		$uploads = array();
		if ( function_exists( 'flxk_public_media_path' ) ) {
			$up = wp_get_upload_dir();
			$uploads = array( 'url' => $up['baseurl'], 'dir' => $up['basedir'], 'paths' => 'flxk_public_media_path' );
		}
		// Without the names of earlier requests every page reads and hashes hundreds of files again.
		$publisher           = new FLX_Asset_Publisher( $roots, $directory, $site, wp_salt( 'auth' ), $uploads, get_transient( 'flx_asset_names' ) );
		$publishers[ $site ] = $publisher;
		// The page itself is rewritten when the output buffers close (shutdown, priority 1).
		add_action( 'shutdown', static function () use ( $publisher ) {
			$names = $publisher->cache();
			if ( $names ) {
				set_transient( 'flx_asset_names', $names, MONTH_IN_SECONDS );
			}
		}, 9999 );
	}
	return $publishers[ $site ]->rewrite( $text );
}

/** Cover markup generated outside the enqueue API, including inline CSS, srcset, AJAX and REST. */
function flx_public_asset_output( $body, $phase = PHP_OUTPUT_HANDLER_FINAL ) {
	static $tail = '';
	if ( $phase & PHP_OUTPUT_HANDLER_CLEAN ) {
		$tail = '';
		return $body;
	}
	$body = $tail . $body;
	$tail = '';
	if ( '' === $body || false !== strpos( $body, "\0" ) ) {
		return $body;
	}
	foreach ( headers_list() as $header ) {
		if ( preg_match( '/^(Content-Disposition|Content-Length|Content-Encoding):/i', $header )
			|| ( 0 === stripos( $header, 'Content-Type:' ) && ! preg_match( '~^Content-Type:\s*(?:text/(?:html|css|javascript|xml)|application/(?:[\w.+-]*json|javascript|[\w.+-]*xml))\b~i', $header ) ) ) {
			return $body;
		}
	}
	// Keep only an unfinished URL across automatic flushes. Downloads must not be buffered in full.
	if ( ! ( $phase & ( PHP_OUTPUT_HANDLER_FINAL | PHP_OUTPUT_HANDLER_FLUSH ) ) &&
		preg_match( '~[^\s"\x27<>(),]{1,4096}$~D', substr( $body, -4096 ), $match ) ) {
		$tail = $match[0];
		$body = substr( $body, 0, -strlen( $tail ) );
	}
	// Core adds the theme directory even though wp-content/* already covers it.
	if ( false !== strpos( $body, 'speculationrules' ) ) {
		$body = preg_replace( '~"/wp-content/themes/(?:fluxwp|flx-[\w-]+)/\*"~', '"/wp-content/themes/*"', $body );
	}
	return flx_public_assets( $body );
}

add_action( 'init', static function () {
	if ( 'cli' !== PHP_SAPI && ! wp_doing_cron() && ( ! defined( 'FLX_PUBLIC_ASSETS' ) || FLX_PUBLIC_ASSETS ) ) {
		ob_start( 'flx_public_asset_output', 512 * 1024 );
	}
}, -100 );
add_filter( 'style_loader_src', 'flx_public_assets', 19 );
add_filter( 'script_loader_src', 'flx_public_assets', 19 );
add_filter( 'wp_mail', static function ( $args ) {
	if ( isset( $args['message'] ) ) {
		$args['message'] = flx_public_assets( $args['message'] );
	}
	return $args;
}, PHP_INT_MAX );

/** A deleted attachment's filename may later be reused by an ordinary user upload. */
add_filter( 'wp_delete_file', static function ( $file ) {
	if ( is_string( $file ) && is_dir( ABSPATH . 'assets/.flx-media' ) ) {
		$up   = wp_get_upload_dir();
		$base = rtrim( wp_normalize_path( $up['basedir'] ), '/' ) . '/';
		$path = wp_normalize_path( $file );
		if ( 0 === strpos( $path, $base ) ) {
			$marker = ABSPATH . 'assets/.flx-media/' . substr( $path, strlen( $base ) );
			if ( is_file( $marker ) && realpath( $marker ) === $marker ) {
				@unlink( $marker );
			}
		}
	}
	return $file;
} );

/** Add the same protections to standard Apache installs when WordPress regenerates its rules. */
add_filter( 'mod_rewrite_rules', static function ( $rules ) {
	if ( ( defined( 'FLX_PUBLIC_ASSETS' ) && ! FLX_PUBLIC_ASSETS ) || home_url() !== site_url() ) {
		return $rules;
	}
	$public = <<<'RULES'
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule ^assets/\.flx- - [F,L]
RewriteRule ^wp-content/uploads/flx-setup/.*\.json$ - [F,L,NC]
RewriteRule ^wp-content/(plugins|themes)/(flx-[\w-]+|fluxwp)/(?!vendor/offline/json/|includes/assets/lottie/default\.json$)(.*\.(json|map|ya?ml|ini|toml|sql|log|md|po|pot|mo)|(preset|patterns|translations|templates|parts)/.*\.html?)$ - [F,L,NC]
RewriteCond %{DOCUMENT_ROOT}@ASSET_ROOT@/.flx-$1 -f
RewriteRule ^wp-content/(?:plugins|themes)/(flx-[\w-]+|fluxwp)/.+\.(?:css|m?js|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|mp4|webm|mp3|ogg|wav|glb|json|pdf|wasm)$ - [F,L,NC]
RewriteCond %{DOCUMENT_ROOT}@ASSET_ROOT@/.flx-media/$1 -f
RewriteRule ^wp-content/uploads/((?:[\w-]+/)*[\w.-]+\.(?:png|jpe?g|gif|webp|avif|svg|mp4|webm))$ - [F,L,NC]
</IfModule>
RULES;
	$root = wp_parse_url( site_url( '/assets' ), PHP_URL_PATH );
	if ( ! preg_match( '~^/[\w/-]+$~D', $root ) ) {
		return $rules;
	}
	return str_replace( '@ASSET_ROOT@', $root, $public ) . "\n" . $rules;
} );
