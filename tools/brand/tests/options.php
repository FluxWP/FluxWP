<?php
/**
 * Standalone checks for the option loader (options.php). No WordPress.
 * php tools/brand/tests/options.php
 */

define( 'ABSPATH', __DIR__ );
define( 'FLX_BOOT_OPTIONS', true );
define( 'WEEK_IN_SECONDS', 604800 );
define( 'YEAR_IN_SECONDS', 31536000 );

$GLOBALS['db']    = array();  // name => array( value, autoload ).
$GLOBALS['cache'] = array();  // WordPress' options cache of one request.
$GLOBALS['none']  = array();  // Names the cache knows do not exist.
$GLOBALS['hooks'] = array();
$GLOBALS['q']     = 0;
$GLOBALS['prime'] = array();
$GLOBALS['admin'] = false;

function is_multisite() {
	return false;
}
function wp_installing() {
	return false;
}
function is_admin() {
	return $GLOBALS['admin'];
}
function wp_doing_ajax() {
	return ! empty( $GLOBALS['ajax'] );
}
function wp_unslash( $v ) {
	return $v;
}
function add_filter( $tag, $fn, $prio = 10, $n = 1 ) {
	$GLOBALS['hooks'][ $tag ][] = $fn;
}
function add_action( $tag, $fn, $prio = 10, $n = 1 ) {
	add_filter( $tag, $fn, $prio, $n );
}
function flxt_do( $tag, ...$args ) {
	foreach ( isset( $GLOBALS['hooks'][ $tag ] ) ? $GLOBALS['hooks'][ $tag ] : array() as $fn ) {
		$out = $fn( ...$args );
		if ( 'pre_option' === $tag ) {
			$args[0] = $out;
		}
	}
	return $args ? $args[0] : null;
}
function wp_load_alloptions() {
	$out = array();
	foreach ( $GLOBALS['db'] as $name => $row ) {
		if ( $row[1] ) {
			$out[ $name ] = $row[0];
		}
	}
	return $out;
}
function wp_cache_get( $name, $group = '' ) {
	return isset( $GLOBALS['cache'][ $name ] ) ? $GLOBALS['cache'][ $name ] : false;
}
function get_option( $name, $default = false ) {
	$pre = flxt_do( 'pre_option', false, $name );
	if ( false !== $pre ) {
		return $pre;
	}
	$auto = wp_load_alloptions();
	if ( isset( $auto[ $name ] ) ) {
		return $auto[ $name ];
	}
	if ( isset( $GLOBALS['cache'][ $name ] ) ) {
		return $GLOBALS['cache'][ $name ];
	}
	if ( isset( $GLOBALS['none'][ $name ] ) ) {
		return $default;
	}
	++$GLOBALS['q'];
	if ( isset( $GLOBALS['db'][ $name ] ) ) {
		$GLOBALS['cache'][ $name ] = $GLOBALS['db'][ $name ][0];
		return $GLOBALS['cache'][ $name ];
	}
	$GLOBALS['none'][ $name ] = 1;
	return $default;
}
function update_option( $name, $value, $autoload = null ) {
	get_option( $name );
	$old                    = isset( $GLOBALS['db'][ $name ] ) ? $GLOBALS['db'][ $name ][1] : true;
	$GLOBALS['db'][ $name ] = array( $value, null === $autoload ? $old : $autoload );
	unset( $GLOBALS['none'][ $name ] );
	$GLOBALS['cache'][ $name ] = $value;
	flxt_do( 'updated_option', $name );
	return true;
}
function delete_option( $name ) {
	unset( $GLOBALS['db'][ $name ], $GLOBALS['cache'][ $name ] );
	flxt_do( 'deleted_option', $name );
	return true;
}
function wp_prime_option_caches( $names ) {
	$GLOBALS['prime'] = $names;
	++$GLOBALS['q'];
	foreach ( $names as $name ) {
		if ( isset( $GLOBALS['db'][ $name ] ) ) {
			$GLOBALS['cache'][ $name ] = $GLOBALS['db'][ $name ][0];
		} else {
			$GLOBALS['none'][ $name ] = 1;
		}
	}
}

require dirname( __DIR__ ) . '/flx-brand/options.php';

$fails = 0;
function flxt_ok( $ok, $what ) {
	global $fails;
	echo ( $ok ? '  ok   ' : '  FAIL ' ) . $what . "\n";
	$fails += $ok ? 0 : 1;
}

/** One request: loads, runs the page, ends. Returns the number of queries of the page itself. */
function flxt_request( $uri, callable $page, $admin = false ) {
	$GLOBALS['cache']       = array();
	$GLOBALS['none']        = array();
	$GLOBALS['hooks']       = array();
	$GLOBALS['prime']       = array();
	$GLOBALS['admin']       = $admin;
	$_SERVER['REQUEST_URI'] = $uri;
	flx_boot_options_load();
	$GLOBALS['q'] = 0;
	$page();
	$q = $GLOBALS['q'];
	flxt_do( 'shutdown' );
	return $q;
}

$db   = &$GLOBALS['db'];
$db   = array(
	'active_plugins'                  => array( array( 'flx-admin/flx-admin.php', 'flx-seo/flx-seo.php' ), true ),
	'stylesheet'                      => array( 'fluxwp', true ),
	'flxs_settings'                   => array( array( 'a' => 1 ), false ),
	'flxs_db_version'                 => array( '12', false ),
	'flxs_big'                        => array( str_repeat( 'x', 70000 ), false ),
	'flxs_last_run'                   => array( (string) ( time() - 60 ), false ),
	'flxs_counter'                    => array( '5', false ),
	'flxs_lock_sync'                  => array( '1', false ),
	'flxs_rare'                       => array( 'r', false ),
	'_transient_flxs_data'            => array( array( 1, 2 ), false ),
	'_transient_timeout_flxs_data'    => array( (string) ( time() + 600 ), false ),
	'_transient_flxs_mark'            => array( '1', false ),
	'_transient_timeout_flxs_mark'    => array( (string) ( time() + 600 ), false ),
);
$n    = 0;
$page = static function () use ( &$n ) {
	++$n;
	foreach ( array( 'flxs_settings', 'flxs_db_version', 'flxs_missing', 'flxs_big', 'flxs_last_run', 'flxs_lock_sync', '_transient_flxs_data', '_transient_timeout_flxs_data', '_transient_flxs_mark', '_transient_timeout_flxs_mark' ) as $name ) {
		get_option( $name );
	}
	if ( 3 === $n ) {
		get_option( 'flxs_rare' );
	}
	update_option( 'flxs_counter', (string) ( 5 + $n ), false );
};

$first = flxt_request( '/', $page );
flxt_ok( 11 === $first, 'before learning every option costs a query (' . $first . ')' );
flxt_ok( ! isset( $db['flx_boot_options'] ) && 1 === $db['flx_boot_sample'][0]['front']['n'] && false === $db['flx_boot_sample'][1], 'the first request is one sample, not autoloaded' );
for ( $i = 0; $i < 5; $i++ ) {
	flxt_request( '/page-' . $i . '/?x=1', $page );
}
$list = isset( $db['flx_boot_options'][0]['front']['names'] ) ? explode( "\n", $db['flx_boot_options'][0]['front']['names'] ) : array();
flxt_ok( true === $db['flx_boot_options'][1] && ! isset( $db['flx_boot_sample'] ), 'six samples write the autoloaded list and remove the sample' );
flxt_ok( array( '_transient_flxs_data', '_transient_timeout_flxs_data', 'flxs_db_version', 'flxs_missing', 'flxs_settings' ) === $list, 'kept: settings, versions, missing options and cached data (' . implode( ' ', $list ) . ')' );
foreach ( array( 'flxs_big' => 'a very large value', 'flxs_last_run' => 'the time of a job', 'flxs_lock_sync' => 'a lock', 'flxs_counter' => 'an option requests write', 'flxs_rare' => 'an option one request asked for', '_transient_flxs_mark' => 'a transient that only marks something', 'stylesheet' => 'an autoloaded option' ) as $name => $what ) {
	flxt_ok( ! in_array( $name, $list, true ), 'left out: ' . $what );
}

$later = flxt_request( '/', $page );
flxt_ok( $GLOBALS['prime'] === $list && $first - 5 === $later, 'later requests read the list with one query (' . $first . ' → ' . $later . ' + 1)' );
flxt_ok( ! isset( $GLOBALS['hooks']['pre_option'] ), 'a finished list is not watched' );

$db['flxs_settings'][0] = array( 'a' => 2 );
flxt_request(
	'/',
	static function () {
		flxt_ok( array( 'a' => 2 ) === get_option( 'flxs_settings' ), 'a changed value is seen by the next request' );
		update_option( 'flxs_settings', array( 'a' => 3 ), false );
		flxt_ok( array( 'a' => 3 ) === get_option( 'flxs_settings' ), 'a value written in the request is read back' );
	}
);

flxt_request( '/wp-login.php?x', $page );
flxt_request( '/wp-json/wp/v2/posts', $page );
flxt_request( '/graphql?_locale=user', $page );
flxt_request( '/wp-admin/index.php', $page, true );
$GLOBALS['ajax'] = true;
flxt_request( '/wp-admin/admin-ajax.php', $page, true );
$GLOBALS['ajax'] = false;
$s               = $db['flx_boot_sample'][0];
flxt_ok( array( 'login', 'rest', 'graphql', 'admin', 'ajax' ) === array_keys( $s ), 'login, REST, GraphQL, admin and admin-ajax requests have lists of their own' );
$_GET = array( 'graphql' => '' );
flxt_request( '/index.php?graphql', $page );
$_GET = array( 'rest_route' => '/wp/v2/posts' );
flxt_request( '/index.php?rest_route=/wp/v2/posts', $page );
$_GET = array();
$s    = $db['flx_boot_sample'][0];
flxt_ok( 2 === $s['graphql']['n'] && 2 === $s['rest']['n'], 'also on a site with plain permalinks' );

$db['active_plugins'][0][] = 'flx-tasks/flx-tasks.php';
$watched = 0;
for ( $i = 0; $i < 60; $i++ ) {
	flxt_request( '/', $page );
	$watched += isset( $GLOBALS['hooks']['pre_option'] ) ? 1 : 0;
	if ( ! isset( $db['flx_boot_sample'][0]['front'] ) && $watched ) {
		break;
	}
}
flxt_ok( 6 === $watched && $i > 6, 'another plugin: the old list stays in use while some requests check it (' . $watched . ' of ' . ( $i + 1 ) . ')' );
flxt_ok( flx_boot_options_signature() === $db['flx_boot_options'][0]['front']['sig'], 'the new list belongs to the new set of plugins' );

flx_boot_options_recheck();
flxt_ok( 0 === $db['flx_boot_options'][0]['front']['until'] && $list === explode( "\n", $db['flx_boot_options'][0]['front']['names'] ), 'an update asks for a new check and keeps the names' );

echo $fails ? "\n$fails failed\n" : "\nall passed\n";
exit( $fails ? 1 : 0 );
