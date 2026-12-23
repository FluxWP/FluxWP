<?php
/**
 * Flux screens shell (plugins/flx-graphql/includes/screens.php): registration, preload keys (same format
 * as packages/graphql/src/store.ts), the preloaded results and the navigator routes printed on the page.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-graphql/contract-test.php
 */

require dirname( __DIR__ ) . '/lib.php';
do_action( 'flx_lazy_load' ); // The cases below call package functions that load on their own hook only.
require_once FLXGQL_DIR . 'includes/screens.php'; // Loaded in wp-admin only.

echo "Flux screens shell\n";

// Later tests share this database: put every option the admin screen code changed back at the end.
wp_cache_delete( 'alloptions', 'options' );
$flxt_options = wp_load_alloptions( true );

// Same cases as packages/graphql/test/store.test.ts.
flxt_same( '{}', flx_admin_screen_stable_vars( null ), 'no variables = {}' );
flxt_same( '{}', flx_admin_screen_stable_vars( array() ), 'empty variables = {}' );
flxt_same( '{"a":{"c":null,"d":"x/y"},"b":1}', flx_admin_screen_stable_vars( array( 'b' => 1, 'a' => array( 'd' => 'x/y', 'c' => null ) ) ), 'keys sorted, slashes as is' );
flxt_same( '{"filter":{"range":"DAYS_30"},"kpi":true,"minutes":30}', flx_admin_screen_stable_vars( array( 'minutes' => 30, 'kpi' => true, 'filter' => array( 'range' => 'DAYS_30' ) ) ), 'nested input' );
flxt_same( '{"filter":{},"in":[]}', flx_admin_screen_stable_vars( json_decode( '{"in":[],"filter":{}}' ) ), 'an empty input object stays an object, an empty list a list' );

// A screen with a stand-in bundle.
$dir = trailingslashit( get_temp_dir() ) . 'flxt-screen-' . wp_rand() . '/';
wp_mkdir_p( $dir );
file_put_contents( $dir . 'flux-modules.js', 'export {};' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
file_put_contents( $dir . 'chunks.json', '{"mode":"chunks","entry":"flux-modules.js","files":[]}' ); // phpcs:ignore WordPress.WP.AlternativeFunctions

$admin = (int) get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0];
wp_set_current_user( $admin );

// The embed forwards absolute URLs as supplied. On-demand queries must use the same locale as wp-admin.
$original_query = $_GET;
foreach ( array( '', '/%postname%/' ) as $structure ) {
	$permalink = static fn() => $structure;
	add_filter( 'pre_option_permalink_structure', $permalink );
	$url = flx_gql_http_endpoint();
	remove_filter( 'pre_option_permalink_structure', $permalink );
	parse_str( (string) wp_parse_url( $url, PHP_URL_QUERY ), $query_args );
	flxt_same( 'user', $query_args['_locale'] ?? '', 'screen endpoint requests the user locale' );
	if ( '' === $structure ) {
		flxt_same( '1', $query_args['graphql'] ?? '', 'plain permalink endpoint retains graphql=1' );
	}
	$_GET = $query_args;
	flxt_same( get_user_locale(), flx_gql_request_locale(), 'authenticated screen uses the user locale' );
	wp_set_current_user( 0 );
	flxt_same( determine_locale(), flx_gql_request_locale(), 'guest keeps the request locale' );
	wp_set_current_user( $admin );
}
$_GET = $original_query;

$GLOBALS['menu']    = array( array( 'Test screen', 'manage_options', 'flxt-screen', 'Test screen' ) );
$GLOBALS['submenu'] = array( 'flxt-screen' => array( array( 'Other', 'manage_options', 'flxt-screen-other', 'Other screen' ) ) );

$on = true;
flx_admin_screen(
	'flxt-screen',
	array(
		'module'      => 'flxt-test',
		'assets_dir'  => $dir,
		'assets_url'  => 'https://example.org/flux/',
		'version'     => '1.0.0',
		'enabled'     => static function () use ( &$on ) {
			return $on;
		},
		'options'     => static function () {
			return array( 'classicUrl' => 'https://example.org/classic' );
		},
		'start_param' => 'tab',
		'start'       => 'home',
		'wrap_class'  => 'flxt-wrap',
		'needs_element' => 'flxt-islands',
		'needs'       => array( 'wp.media' ),
		'wants'       => static fn ( string $page ): array => array( 'flxtChat', 'wp.media', $page ),
		'late'        => true,
		'styles'      => array( 'https://example.org/phone.css?ver=1', '' ),
		'preload'     => array( array( 'FlxViewer' ), array( 'FlxNoSuchOperation' ) ),
	)
);
flx_admin_screen( 'flxt-screen-other', array( 'module' => 'flxt-other', 'assets_dir' => $dir, 'assets_url' => 'https://example.org/flux/', 'layout' => 'full', 'body_class' => 'flxt-full' ) );
flx_admin_screen( 'flxt-broken', array( 'module' => '' ) );
flxt_same( array( 'flxt-screen', 'flxt-screen-other' ), array_keys( flx_admin_screens() ), 'registration needs module and assets' );

$items = flx_admin_screen_preload_items( flx_admin_screens()['flxt-screen'], array() );
$ids   = flx_admin_screen_operation_ids();
flxt_same( 1, count( $items ), 'unknown operations are left out of the preload' );
flxt_same( $ids['FlxViewer'] . ':{}', $items[0]['key'] ?? '', 'preload key = persisted id + variables' );

$b1 = flx_admin_screen_bundle( flx_admin_screens()['flxt-screen'] );
$b2 = flx_admin_screen_bundle( flx_admin_screens()['flxt-screen-other'] );
flxt_same( $b1['id'], $b2['id'], 'identical bundles share an id (one runtime on the page)' );
flxt_ok( false !== strpos( $b1['entry'], 'flux-modules.js?ver=1.0.0-' . $b1['id'] ), 'entry URL carries version and bundle id', $b1['entry'] );

// Chunks printed as modulepreload (chunks.json "preload", tools/fluxapp/embed-preload.mjs).
file_put_contents( $dir . 'chunks.json', '{"mode":"chunks","entry":"flux-modules.js","files":[],"preload":{"entry":["flux-react-a1.js"],"screens":{"flxt-test":["flux-test-b2.js","flux-react-a1.js","../x.js"]}}}' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
flxt_same( array( 'flux-react-a1.js', 'flux-test-b2.js' ), flx_admin_screen_chunks( flx_admin_screens()['flxt-screen'] ), 'entry and screen chunks, once each, no paths' );
flxt_same( array( 'flux-react-a1.js' ), flx_admin_screen_chunks( flx_admin_screens()['flxt-screen-other'] ), 'a screen without its own list gets the entry chunks' );

// Learned first queries (admin-ajax flx_screen_learn): per user, per module and start page.
$other = '';
foreach ( $ids as $name => $id ) {
	if ( 'FlxViewer' !== $name ) {
		$other = $id;
		break;
	}
}
$s = flx_admin_screens()['flxt-screen'];
flxt_same( 'flxt-test|audit', flx_admin_screen_learn_key( $s, array( 'tab' => 'audit' ) ), 'learn key = module|start' );
flxt_same( 'flxt-test|home', flx_admin_screen_learn_key( $s, array() ), 'default start page' );
flxt_same( false, flx_admin_screen_learn( 'Bad Key', array( $other . ':{}' ) ), 'learn key is validated' );
flx_admin_screen_learn( 'flxt-test|audit', array( $other . ':{"b":1,"a":2}', 'nope:{}', $ids['FlxViewer'] . ':{}', $other . ':{"a":2,"b":1}' ) );
$learned = flx_admin_screen_learned( 'flxt-test|audit' );
flxt_same( array( $other . ':{"a":2,"b":1}', $ids['FlxViewer'] . ':{}' ), array_column( $learned, 'key' ), 'unknown ids dropped, variables sorted, duplicates once' );
$merged = flx_admin_screen_preload_items( $s, array( 'tab' => 'audit' ) );
flxt_same( array_column( $learned, 'key' ), array_column( $merged, 'key' ), 'another start page asks for what it used, not for the list of the first page' );
flxt_same( array( $ids['FlxViewer'] . ':{}' ), array_column( flx_admin_screen_preload_items( $s, array( 'tab' => 'other' ) ), 'key' ), 'and for the explicit list until something was learned' );
flxt_same( 1, count( flx_admin_screen_preload_items( $s, array( 'tab' => 'home' ) ) ), 'another start page has its own learned list' );
flx_admin_screen_learn( 'flxt-test|home', array( $other . ':{"filter":{}}' ) );
flxt_same( array( $ids['FlxViewer'] . ':{}', $other . ':{"filter":{}}' ), array_column( flx_admin_screen_preload_items( $s, array() ), 'key' ), 'first page: explicit preload first, then what was learned; {} stays {}' );
flx_admin_screen_learn( 'flxt-test|home', array() );
flxt_same( array( 'audit' ), flx_admin_screen_starts( 'flxt-screen', $s ), 'start pages this user has opened' );
$GLOBALS['submenu']['flxt-screen'][] = array( 'Links', 'manage_options', 'flxt-screen&tab=links', 'Links' );
flxt_same( array( 'links', 'audit' ), flx_admin_screen_starts( 'flxt-screen', $s ), 'and the ones the menu links to' );
wp_set_current_user( 0 );
flxt_same( array(), flx_admin_screen_learned( 'flxt-test|audit' ), 'learned per user' );
wp_set_current_user( $admin );

// Not a screen request.
set_current_screen( 'toplevel_page_flxt-screen' );
unset( $_GET['page'] );
flxt_same( '', flx_admin_screen_current(), 'no page argument: not a screen' );
ob_start();
$printed = flx_admin_screen_render();
$out     = (string) ob_get_clean();
flxt_same( false, $printed, 'render returns false outside a screen' );
flxt_same( '', $out, 'and outputs nothing' );

// The screen itself.
$_GET['page'] = 'flxt-screen';
$_GET['tab']  = 'audit';
flxt_same( 'flxt-screen', flx_admin_screen_current(), 'page argument selects the screen' );
ob_start();
$printed = flx_admin_screen_render();
$html    = (string) ob_get_clean();
flxt_same( true, $printed, 'render prints the screen' );

flxt_ok( (bool) preg_match( '#<script type="application/json" id="flx-gql-preload">(.*?)</script>#s', $html, $m ), 'preloaded results are printed' );
$pre = json_decode( $m[1] ?? '{}', true );
flxt_ok( ! empty( $pre['entries'][ $items[0]['key'] ]['flxViewer'] ), 'the viewer query ran as the signed-in user', $pre );
flxt_ok( is_int( $pre['at'] ?? null ), 'preload carries its time' );

flxt_ok( (bool) preg_match( '#s\.opts=(\{.*?\});function go#s', $html, $o ), 'mount options are printed' );
$opts = json_decode( $o[1] ?? '{}', true );
flxt_same( 'flxt-test', $opts['module'] ?? '', 'module' );
flxt_same( 'audit', $opts['startPage'] ?? '', 'start page from the start argument' );
flxt_same( 'https://example.org/classic', $opts['classicUrl'] ?? '', 'package options are merged' );
flxt_same( wp_create_nonce( 'wp_rest' ), $opts['nonce'] ?? '', 'REST nonce' );
flxt_same( 'flxt-test|audit', $opts['learn']['key'] ?? '', 'learn key in the mount options' );
flxt_same( array_column( $merged, 'key' ), $opts['learn']['known'] ?? null, 'learn: what the page asked for' );
flxt_ok( false !== strpos( (string) ( $opts['learn']['url'] ?? '' ), 'admin-ajax.php' ), 'learn URL' );
flxt_ok( false !== strpos( $html, 'class="wrap flx-screen-wrap flxt-wrap"' ), 'wrap_class on the inline wrap' );

flxt_ok( (bool) preg_match( '#window\.FlxScreensConfig=(\{.*?\});</script>#s', $html, $c ), 'navigator routes are printed' );
$cfg = (array) json_decode( $c[1] ?? '', true );
flxt_same( array( false, flx_gql_settings()['batch_limit'] ), array( $cfg['host'] ?? null, $cfg['batch'] ?? null ), 'a Flux screen is not a host page; the navigator knows the batch limit' );
ob_start();
flx_admin_screen_print_routes( '', '' );
preg_match( '#window\.FlxScreensConfig=(\{.*?\});</script>#s', (string) ob_get_clean(), $c );
$cfg = (array) json_decode( $c[1] ?? '', true );
flxt_same( array( true, '', true ), array( $cfg['host'] ?? null, $cfg['current'] ?? null, isset( $cfg['routes']['flxt-screen'] ) ), 'a page of WordPress prints the same routes, without a current screen' );
flxt_ok( in_array( 'index.php', FLX_ADMIN_SCREEN_HOSTS, true ) && array() === array_intersect( array( 'post.php', 'post-new.php', 'upload.php', 'site-editor.php', 'update-core.php' ), FLX_ADMIN_SCREEN_HOSTS ), 'editors, the media library and updates are never left in place' );
preg_match( '#window\.FlxScreensConfig=(\{.*?\});</script>#s', $html, $c );
$cfg = json_decode( $c[1] ?? '{}', true );
$route = (array) ( $cfg['routes']['flxt-screen'] ?? array() );
$full  = (array) ( $cfg['routes']['flxt-screen-other'] ?? array() );
flxt_same( array( 'flxt-screen', 'flxt-screen-other' ), array_keys( (array) ( $cfg['routes'] ?? array() ) ), 'every screen of the menu is a route' );
flxt_same( array( 'full', 'flxt-full' ), array( $full['layout'] ?? '', $full['bodyClass'] ?? '' ), 'full layout and its body class' );
flxt_same( false, isset( $route['layout'] ), 'what a route does not use is not printed' );
flxt_same( 'admin.php', $route['file'] ?? '', 'route file' );
flxt_same( 'tab', $route['startParam'] ?? '', 'route start argument' );
$key_of = static fn ( $n ): string => (string) ( $cfg['queries'][ $n ]['key'] ?? '' );
flxt_same( array( $items[0]['key'] ), array_map( $key_of, $route['preload'] ?? array() ), 'route preload: numbers in the table of queries' );
flxt_same( array( 'links', 'audit' ), array_keys( $route['tabs'] ?? array() ), 'each start page has its own list' );
flxt_same( array_column( $merged, 'key' ), array_map( $key_of, $route['tabs']['audit'] ?? array() ), 'the learned one' );
$keys = array_column( $cfg['queries'], 'key' );
flxt_same( array_values( array_unique( $keys ) ), $keys, 'a query is printed once' );
flxt_same( 'flxt-islands', $route['needsElement'] ?? '', 'the route requires its PHP-rendered element' );
flxt_same( array( 'wp.media' ), $route['needs'] ?? null, 'what has to be there' );
flxt_same( array( 'wp.media', 'flxtChat', 'flxt-screen' ), $route['parts'] ?? null, 'what the page can bring: needs and wants, once each' );
flxt_same( true, $route['late'] ?? null, 'the screen does not wait for it' );
flxt_same( array( 'https://example.org/phone.css?ver=1' ), $route['styles'] ?? null, 'classic stylesheets of the page' );
flxt_same( 'flxt-wrap', $route['wrapClass'] ?? '', 'navigation restores the package wrapper' );
flxt_same( array( 'theme' ), array_values( array_intersect( array_keys( $cfg['opts'] ), array( 'theme' ) ) ), 'shared mount options are printed once' );
flxt_same( false, isset( $route['opts']['nonce'] ) || isset( $route['opts']['graphql'] ), 'and not in every route' );
flxt_same( 'https://example.org/classic', $route['opts']['classicUrl'] ?? '', 'the package options are in its route' );
$route_id = $cfg['bundles'][ $route['bundle'] ]['id'];
flxt_same( array( 'flux-react-a1.js', 'flux-test-b2.js' ), $cfg['chunks'][ $route_id ]['flxt-test'] ?? null, 'safe chunks are grouped by bundle and module' );
flxt_ok( false === strpos( $html, '</script><' . 'script>alert' ), 'JSON is script-safe' );

// A shared build may serve only the sibling snapshots it knows, and only modules it contains.
$peer_dir = $dir . 'sample/assets/flux/';
$host_dir = $dir . 'host/';
$manifest = '{"mode":"chunks","main":"flux-modules-old.js"}';
wp_mkdir_p( $peer_dir );
wp_mkdir_p( $host_dir );
file_put_contents( $peer_dir . 'chunks.json', $manifest );
file_put_contents( $host_dir . 'flux-modules.js', 'export {};' );
file_put_contents( $host_dir . 'screen.js', 'export {};' );
file_put_contents( $host_dir . 'flux-modules.css', '' );
file_put_contents( $host_dir . 'chunks.json', wp_json_encode( array(
	'peers'   => array( 'sample' => array( 'version' => '1.0.0', 'digest' => hash( 'sha256', $manifest ) ) ),
	'preload' => array( 'screens' => array( 'flxt-test' => array( 'screen.js' ), 'flxt-partial' => array( 'missing.js' ) ) ),
) ) );
$host = static fn () => array( 'dir' => $host_dir, 'url' => 'https://example.org/host/', 'version' => '3.0' );
add_filter( 'flx_admin_screen_shared_bundle', $host, 999 );
$peer               = $s;
$peer['assets_dir'] = $peer_dir;
$shared             = flx_admin_screen_assets( $peer );
flxt_same( $host_dir, $shared['assets_dir'], 'known build shares the host entry and styles' );
flxt_same( 'https://example.org/host/', $shared['assets_url'], 'shared resources use the host URL' );
flxt_same( '3.0', $shared['version'], 'shared resources use the host version' );
flxt_same( array( 'screen.js' ), flx_admin_screen_chunks( $shared ), 'shared entries preload their own chunks' );
$absent           = $peer;
$absent['module'] = 'flxt-missing';
flxt_same( $absent, flx_admin_screen_assets( $absent ), 'missing module uses its own bundle' );
$absent['module'] = 'flxt-partial';
flxt_same( $absent, flx_admin_screen_assets( $absent ), 'incomplete host build uses the working local module' );
$older            = $peer;
$older['version'] = '0.9.0';
flxt_same( $older, flx_admin_screen_assets( $older ), 'an older version keeps its own UI: it may lack the fields of the newer screens' );
$newer            = $peer;
$newer['version'] = '1.0.1';
flxt_same( $newer, flx_admin_screen_assets( $newer ), 'without a stylesheet hash only the known version is compatible' );
// Manifests are read once per request: other cases stand in their own folders.
$build = static function ( string $slug, array $peer_cfg, array $host_peer, string $version ) use ( $dir, $s ): array {
	$own  = $dir . 'case-' . $slug . '/' . $slug . '/assets/flux/';
	$host = $dir . 'case-' . $slug . '/host/';
	wp_mkdir_p( $own );
	wp_mkdir_p( $host );
	$raw = (string) wp_json_encode( $peer_cfg );
	file_put_contents( $own . 'chunks.json', $raw );
	foreach ( array( 'flux-modules.js', 'flux-modules.css', 'screen.js' ) as $f ) {
		file_put_contents( $host . $f, '' );
	}
	file_put_contents( $host . 'chunks.json', wp_json_encode( array(
		'main'    => 'flux-modules-new.js',
		'css'     => 'c2',
		'preload' => array( 'screens' => array( 'flxt-test' => array( 'screen.js' ) ) ),
		'peers'   => $host_peer ? array( $slug => $host_peer + array( 'digest' => hash( 'sha256', $raw ) ) ) : array(),
	) ) );
	$use = static fn () => array( 'dir' => $host, 'url' => 'https://example.org/host/', 'version' => '3.0' );
	add_filter( 'flx_admin_screen_shared_bundle', $use, 999 );
	$got = flx_admin_screen_assets( array_merge( $s, array( 'assets_dir' => $own, 'version' => $version ) ) );
	remove_filter( 'flx_admin_screen_shared_bundle', $use, 999 );
	foreach ( array( $own, $host ) as $folder ) {
		array_map( 'unlink', glob( $folder . '*' ) ?: array() );
	}
	foreach ( array( $own, dirname( $own ), dirname( $own, 2 ), $host, dirname( $host ) ) as $folder ) {
		rmdir( $folder );
	}
	return array( $got['assets_dir'] === $host, $got['version'] );
};
$same = array( 'main' => 'flux-modules-new.js', 'css' => 'c2' );
$old  = array( 'main' => 'flux-modules-old.js', 'css' => 'c1' );
flxt_same( array( true, '3.0' ), $build( 'same', $same, array(), '0.1.0' ), 'the same build is shared whatever the version, also when the host does not know the package' );
flxt_same( array( false, '1.0.0' ), $build( 'styles', array( 'css' => 'c3' ) + $same, array(), '1.0.0' ), 'other styles: another build' );
flxt_same( array( true, '3.0' ), $build( 'later', $old, array( 'version' => '1.0.0' ), '1.2.0' ), 'a later version that still ships the known build shares the host' );
flxt_same( array( false, '0.9.0' ), $build( 'earlier', $old, array( 'version' => '1.0.0' ), '0.9.0' ), 'an earlier one does not' );
flxt_same( array( false, '1.2.0' ), $build( 'unknown', $old, array(), '1.2.0' ), 'an unknown build keeps its own entry' );
file_put_contents( $peer_dir . 'flux-screens.js', 'export {};' );
flxt_same( $peer, flx_admin_screen_assets( $peer ), 'plugin-kit keeps its own screens' );
$new               = $peer;
$new['assets_dir'] = $dir . 'updated/sample/assets/flux/';
wp_mkdir_p( $new['assets_dir'] );
file_put_contents( $new['assets_dir'] . 'chunks.json', '{"mode":"chunks","main":"flux-modules-new.js"}' );
flxt_same( $new, flx_admin_screen_assets( $new ), 'an independent upgrade keeps its own entry' );
remove_filter( 'flx_admin_screen_shared_bundle', $host, 999 );
foreach ( array( $host_dir, $peer_dir, $new['assets_dir'] ) as $folder ) {
	array_map( 'unlink', glob( $folder . '*' ) ?: array() );
	while ( $folder !== untrailingslashit( $dir ) ) {
		rmdir( $folder );
		$folder = dirname( $folder );
	}
}

// The navigator asks for what only this page loads: the page without the screen, its data and the routes.
$flxt_server                         = $_SERVER;
$_SERVER['HTTP_X_FLUX_SCREEN_PARTS'] = '1';
$_SERVER['REQUEST_METHOD']           = 'GET';
ob_start();
$printed = flx_admin_screen_render();
flxt_same( array( true, '' ), array( $printed, (string) ob_get_clean() ), 'a parts request prints no screen' );
$_SERVER['REQUEST_METHOD'] = 'POST';
flxt_same( false, flx_admin_screen_parts_request(), 'only reads ask for parts' );
$_SERVER = $flxt_server;

// A user who turned the new view off: not a screen, no routes for it.
$on = false;
flxt_same( '', flx_admin_screen_current(), 'disabled screen is not current' );

// Navigation can be turned off.
$on = true;
add_filter( 'flx_admin_screens_navigation', '__return_false' );
ob_start();
flx_admin_screen_render();
$html = (string) ob_get_clean();
preg_match( '#window\.FlxScreensConfig=(\{.*?\});</script>#s', $html, $c );
flxt_same( false, json_decode( $c[1] ?? '{}', true )['on'] ?? null, 'flx_admin_screens_navigation false turns navigation off' );
remove_filter( 'flx_admin_screens_navigation', '__return_false' );

// A plugin screens bundle (@fluxwp/plugin-kit): runs on the shared runtime in assets/runtime/.
$pdir = trailingslashit( get_temp_dir() ) . 'flxt-plugin-' . wp_rand() . '/';
wp_mkdir_p( $pdir );
file_put_contents( $pdir . 'flux-screens.js', 'export {};' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
file_put_contents( $pdir . 'flux-screens.css', '' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
file_put_contents( $pdir . 'chunks.json', '{"mode":"screens","entry":"flux-screens.js","files":[]}' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
$GLOBALS['submenu']['flxt-screen'][] = array( 'Plugin', 'manage_options', 'flxt-plugin', 'Plugin screen' );
flx_admin_screen( 'flxt-plugin', array( 'module' => 'flxt-plugin', 'assets_dir' => $pdir, 'assets_url' => 'https://example.org/plugin/flux/', 'version' => '2.0.0' ) );
$ps = flx_admin_screens()['flxt-plugin'];
flxt_same( true, flx_admin_screen_is_plugin_bundle( $ps ), 'flux-screens.js marks a plugin screens bundle' );
flxt_same( true, null !== flx_admin_screen_runtime(), 'the shared runtime ships with Flux GraphQL' );
flxt_same( true, flx_admin_screen_usable( 'flxt-plugin' ), 'plugin screen is usable with the runtime' );
$pb = flx_admin_screen_bundle( $ps );
flxt_same( 'flx-runtime', $pb['id'], 'plugin bundles share the runtime id' );
flxt_same( true, str_contains( $pb['entry'], 'assets/runtime/flux-runtime.js' ), 'plugin route loads the runtime' );
flxt_same( true, str_starts_with( $pb['screens'] ?? '', 'https://example.org/plugin/flux/flux-screens.js?ver=2.0.0-' ), 'plugin screens entry is versioned' );
flxt_same( true, str_starts_with( $pb['screensCss'] ?? '', 'https://example.org/plugin/flux/flux-screens.css' ), 'plugin stylesheet' );
flxt_same( false, isset( flx_admin_screen_bundle( flx_admin_screens()['flxt-screen'] )['screens'] ), 'a FluxWP bundle has no screens entry' );
$_GET['page'] = 'flxt-plugin';
ob_start();
flx_admin_screen_render();
$html = (string) ob_get_clean();
preg_match( '#window\.FlxScreensConfig=(\{.*?\});</script>#s', $html, $c );
$route = json_decode( $c[1] ?? '{}', true )['routes']['flxt-plugin'] ?? array();
$bundle = json_decode( $c[1] ?? '{}', true )['bundles'][ $route['bundle'] ?? '' ] ?? array();
flxt_same( 'flx-runtime', $bundle['id'] ?? null, 'plugin route bundle id' );
flxt_same( true, '' !== ( $bundle['screensId'] ?? '' ), 'plugin route names its screens bundle' );
flxt_same( true, str_contains( $html, 'function go(){return;' ), 'FluxModules does not take a plugin screen' );
array_map( 'unlink', glob( $pdir . '*' ) ?: array() ); // phpcs:ignore WordPress.WP.AlternativeFunctions
rmdir( $pdir ); // phpcs:ignore WordPress.WP.AlternativeFunctions

unset( $_GET['page'], $_GET['tab'] );
delete_user_meta( $admin, FLX_ADMIN_SCREEN_LEARN_META );
// Leave wp-admin: is_admin() stays true for the rest of the process otherwise, and plugins run admin-only
// work on shutdown (WooCommerce's new-store setup turns on coming soon).
$GLOBALS['current_screen'] = null; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
array_map( 'unlink', glob( $dir . '*' ) ?: array() ); // phpcs:ignore WordPress.WP.AlternativeFunctions
rmdir( $dir ); // phpcs:ignore WordPress.WP.AlternativeFunctions

wp_cache_delete( 'alloptions', 'options' );
foreach ( wp_load_alloptions( true ) as $name => $value ) {
	if ( ! array_key_exists( $name, $flxt_options ) ) {
		delete_option( $name );
	} elseif ( $flxt_options[ $name ] !== $value ) {
		update_option( $name, maybe_unserialize( $flxt_options[ $name ] ) );
	}
}

flxt_done();
