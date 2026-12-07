<?php
/**
 * wp eval-file tools/tests/multisite/contract-test.php on a disposable local Multisite installation.
 * Network-activate Flux GraphQL, Flux AI, Flux Files and Flux Backup first.
 */

if ( ! is_multisite() || 'local' !== wp_get_environment_type() ) {
	throw new RuntimeException( 'Use a disposable local Multisite installation.' );
}

require_once WP_PLUGIN_DIR . '/flx-backup/includes/class-flxy-site-export.php';

function flx_ms_ok( bool $value, string $message ): void {
	if ( ! $value ) {
		throw new RuntimeException( $message );
	}
	echo "PASS $message\n";
}

function flx_ms_call( string $method, string $key, array $params = array() ): WP_REST_Response {
	global $wp;
	$wp->query_vars['rest_route'] = '/flx-mcp/v1/mcp';
	wp_set_current_user( 0 );
	$request = new WP_REST_Request( 'POST', '/flx-mcp/v1/mcp' );
	$request->set_header( 'Authorization', 'Bearer ' . $key );
	$request->set_header( 'Content-Type', 'application/json' );
	$request->set_body( wp_json_encode( array( 'jsonrpc' => '2.0', 'id' => 1, 'method' => $method, 'params' => $params ) ) );
	return rest_do_request( $request );
}

$admin_id = 1;
$network = get_current_network_id();
$suffix = strtolower( wp_generate_password( 8, false, false ) );
$sites = array();
$themes = array();
$keys = array();
$test_dir = sys_get_temp_dir() . '/flx-ms-' . $suffix;
mkdir( $test_dir, 0700 );
$_SERVER['REMOTE_ADDR'] ??= '127.0.0.1';
add_filter( 'pre_wp_mail', '__return_true' );

foreach ( array( 'alpha', 'beta' ) as $label ) {
	$id = wpmu_create_blog( $label . '-' . $suffix . '.example.test', '/', ucfirst( $label ), $admin_id, array(), $network );
	flx_ms_ok( is_int( $id ), 'created ' . $label . ' test site' );
	$sites[ $label ] = $id;

	$slug = 'flx-' . $label . '-' . $suffix;
	$dir = WP_CONTENT_DIR . '/themes/' . $slug;
	$themes[ $label ] = 'wp-content/themes/' . $slug;
	wp_mkdir_p( $dir );
	file_put_contents( $dir . '/style.css', "/*\nTheme Name: $slug\nTemplate: twentytwentyfive\n*/\n" );
	file_put_contents( $dir . '/functions.php', "<?php\n// $label\n" );
	switch_to_blog( $id );
	update_option( 'stylesheet', $slug );
	update_option( 'template', 'twentytwentyfive' );
	update_option( 'flxfm_settings', array( 'mcp_write' => 1, 'ai_code' => 1 ) );
	FLXAI_Mcp_Service::set_server( true, false );
	wp_set_current_user( $admin_id );
	$key = FLXAI_Mcp_Service::create_key( $label, array( 'flxfm_list', 'flxfm_read', 'flxfm_write', 'flxfm_replace' ) );
	flx_ms_ok( ! is_wp_error( $key ), 'issued key for ' . $label );
	$keys[ $label ] = $key->key;
	$upload = wp_upload_dir();
	file_put_contents( $upload['path'] . '/' . $label . '.txt', $label );
	restore_current_blog();
}

switch_to_blog( $sites['alpha'] );
$listed = flx_ms_call( 'tools/list', $keys['alpha'] )->get_data();
$names = array_column( $listed['result']['tools'] ?? array(), 'name' );
sort( $names );
flx_ms_ok( array( 'flxfm_list', 'flxfm_read', 'flxfm_replace', 'flxfm_write' ) === $names, 'alpha tool list contains only scoped tools' );
$result = flx_ms_call( 'tools/call', $keys['alpha'], array( 'name' => 'flxfm_list', 'arguments' => array() ) )->get_data();
flx_ms_ok( $themes['alpha'] === ( $result['result']['structuredContent']['path'] ?? '' ), 'default file listing opens alpha theme' );

$css = $themes['alpha'] . '/fixture.css';
$result = flx_ms_call( 'tools/call', $keys['alpha'], array( 'name' => 'flxfm_write', 'arguments' => array( 'path' => $css, 'content' => 'body {}' ) ) )->get_data();
flx_ms_ok(
	empty( $result['result']['isError'] ) && is_file( ABSPATH . $css ),
	'alpha can write CSS in its exclusive child theme' . ( ! empty( $result['result']['isError'] ) ? ' (' . $result['result']['content'][0]['text'] . ')' : '' )
);
foreach ( array( $themes['beta'] . '/style.css', $themes['alpha'] . '/functions.php', $themes['alpha'] . '/fixture.js', $themes['alpha'] . '/fixture.php.css' ) as $blocked ) {
	$result = flx_ms_call( 'tools/call', $keys['alpha'], array( 'name' => 'flxfm_write', 'arguments' => array( 'path' => $blocked, 'content' => 'blocked' ) ) )->get_data();
	flx_ms_ok( ! empty( $result['result']['isError'] ), 'rejected write to ' . basename( $blocked ) );
}
symlink( ABSPATH . $themes['beta'], ABSPATH . $themes['alpha'] . '/other' );
$result = flx_ms_call( 'tools/call', $keys['alpha'], array( 'name' => 'flxfm_read', 'arguments' => array( 'path' => $themes['alpha'] . '/other/style.css' ) ) )->get_data();
flx_ms_ok( ! empty( $result['result']['isError'] ), 'rejected read through symbolic link' );

update_option( 'flxfm_settings', array( 'mcp_write' => 0, 'ai_code' => 1 ) );
$result = flx_ms_call( 'tools/call', $keys['alpha'], array( 'name' => 'flxfm_write', 'arguments' => array( 'path' => $css, 'content' => 'blocked' ) ) )->get_data();
flx_ms_ok( ! empty( $result['result']['isError'] ) && 'body {}' === file_get_contents( ABSPATH . $css ), 'read-only setting prevents writes' );

update_blog_option( $sites['beta'], 'stylesheet', basename( $themes['alpha'] ) );
flx_ms_ok( ! flxfm_mcp_theme_writable( $css ), 'shared child theme is read-only' );
update_blog_option( $sites['beta'], 'stylesheet', basename( $themes['beta'] ) );
wp_set_current_user( $admin_id );
$count = count( flxai_mcp_keys() );
$bad_key = FLXAI_Mcp_Service::create_key( 'invalid', array( 'not-a-tool' ) );
flx_ms_ok( is_wp_error( $bad_key ) && count( flxai_mcp_keys() ) === $count, 'unknown tool scope cannot create an unrestricted key' );

$file = $test_dir . '/alpha.zip';
$export = FLXY_Site_Export::create( $file );
flx_ms_ok( true === $export, 'created a site package' . ( is_wp_error( $export ) ? ' (' . $export->get_error_message() . ')' : '' ) );
$zip = new ZipArchive();
flx_ms_ok( true === $zip->open( $file ), 'site package is readable' );
$manifest = json_decode( $zip->getFromName( 'manifest.json' ), true );
global $wpdb;
$prefix = $wpdb->get_blog_prefix( $sites['alpha'] );
flx_ms_ok( 'flx-backup-site' === $manifest['plugin'] && $sites['alpha'] === $manifest['site_id'] && $prefix === $manifest['prefix'], 'package identifies the exact source site' );
foreach ( $manifest['tables'] as $table ) {
	flx_ms_ok( str_starts_with( $table, $prefix ), 'site package contains only the source table ' . $table );
}
$entries = array();
for ( $i = 0; $i < $zip->numFiles; ++$i ) {
	$entries[] = $zip->getNameIndex( $i );
}
flx_ms_ok( (bool) preg_grep( '#^uploads/.*/alpha\.txt$#', $entries ) && ! preg_grep( '#beta\.txt$#', $entries ), 'site package excludes other sites’ uploads' );
$zip->close();
flx_ms_ok( is_wp_error( FLXY_Site_Export::create( $file ) ), 'an existing export cannot be overwritten' );
switch_to_blog( $sites['beta'] );
$preview = FLXY_Site_Export::inspect( $file );
$target_prefix = $wpdb->get_blog_prefix( $sites['beta'] );
flx_ms_ok( ! is_wp_error( $preview ) && home_url( '/' ) === $preview['target'], 'import preview identifies the selected target' );
flx_ms_ok( $target_prefix . 'posts' === ( $preview['table_candidates'][ $prefix . 'posts' ] ?? null ), 'import preview proposes a site-specific prefix' );
restore_current_blog();
unlink( $file );
restore_current_blog();

$main = FLXY_Site_Export::create( $test_dir . '/main.zip' );
flx_ms_ok( true === $main, 'created a main site package' );
flx_ms_ok( true === $zip->open( $test_dir . '/main.zip' ), 'main site package is readable' );
$manifest = json_decode( $zip->getFromName( 'manifest.json' ), true );
flx_ms_ok( ! array_intersect( $wpdb->tables( 'global' ), $manifest['tables'] ), 'main site package excludes network tables' );
for ( $i = 0; $i < $zip->numFiles; ++$i ) {
	flx_ms_ok( ! str_starts_with( $zip->getNameIndex( $i ), 'uploads/sites/' ), 'main site package excludes other sites’ media directory' );
}
$zip->close();
unlink( $test_dir . '/main.zip' );
rmdir( $test_dir );

switch_to_blog( $sites['beta'] );
$result = flx_ms_call( 'tools/list', $keys['alpha'] );
flx_ms_ok( 401 === $result->get_status(), 'alpha key is refused by beta' );
restore_current_blog();
