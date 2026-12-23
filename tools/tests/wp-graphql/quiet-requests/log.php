<?php
/**
 * Test only, in two roles (http-test.sh):
 *  - copied to mu-plugins: a request with the header X-Flxt-Quiet appends its database writes that come from FluxWP
 *    code, and the options it read one by one, to wp-content/flxt-quiet.log; a request with the header
 *    X-Flxt-Forget deletes the remembered option lists when it ends;
 *  - php log.php <log> <most>: prints what is wrong with that request, nothing when it was quiet.
 */

if ( ! defined( 'ABSPATH' ) ) {
	if ( 'cli' !== PHP_SAPI ) {
		exit;
	}
	$r = json_decode( (string) @file_get_contents( $argv[1] ?? '' ), true );
	if ( ! is_array( $r ) ) {
		echo "no log: the request did not reach WordPress\n";
		exit( 1 );
	}
	foreach ( $r['writes'] as $w ) {
		echo 'writes: ' . $w . "\n";
	}
	if ( count( $r['options'] ) > (int) $argv[2] ) {
		echo count( $r['options'] ) . ' options read one by one: ' . implode( ' ', $r['options'] ) . "\n";
	}
	exit( $r['writes'] || count( $r['options'] ) > (int) $argv[2] ? 1 : 0 );
}

if ( isset( $_SERVER['HTTP_X_FLXT_QUIET'] ) ) {
	$flxt_quiet = (object) array(
		'writes'  => array(),
		'options' => array(),
	);
	add_filter(
		'query',
		static function ( $sql ) use ( $flxt_quiet ) {
			if ( preg_match( "/^\s*SELECT option_value FROM \S+ WHERE option_name = '([^']+)'/", $sql, $m ) ) {
				$flxt_quiet->options[] = $m[1];
			}
			if ( preg_match( '/^\s*(INSERT|UPDATE|DELETE|REPLACE|TRUNCATE|CREATE|ALTER|DROP)\b/i', $sql ) ) {
				$at = array();
				foreach ( debug_backtrace( DEBUG_BACKTRACE_IGNORE_ARGS, 40 ) as $f ) { // phpcs:ignore WordPress.PHP.DevelopmentFunctions
					if ( preg_match( '#/(?:plugins/(flx-[\w-]+)|themes/(fluxwp))/(.+)$#', $f['file'] ?? '', $m ) ) {
						$at[] = ( $m[1] ? $m[1] : $m[2] ) . '/' . $m[3] . ':' . ( $f['line'] ?? 0 );
					}
				}
				if ( $at ) {
					$flxt_quiet->writes[] = substr( (string) preg_replace( '/\s+/', ' ', trim( $sql ) ), 0, 160 ) . '  <- ' . implode( ' < ', array_slice( $at, 0, 3 ) );
				}
			}
			return $sql;
		}
	);
	register_shutdown_function(
		static function () use ( $flxt_quiet ) {
			file_put_contents( WP_CONTENT_DIR . '/flxt-quiet.log', wp_json_encode( $flxt_quiet ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		}
	);
}

if ( isset( $_SERVER['HTTP_X_FLXT_FORGET'] ) ) {
	// Registered after WordPress' own shutdown function, so this request cannot write the lists again.
	register_shutdown_function(
		static function () {
			delete_option( 'flx_boot_options' );
			delete_option( 'flx_boot_sample' );
		}
	);
}
