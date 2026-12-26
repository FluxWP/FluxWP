<?php
/**
 * Where the site key goes, and how often the catalog is downloaded. Disposable site with FluxWP Panel active;
 * two small web servers are started here (the second plays a foreign host):
 *
 *   FLX_TEST_SITE=1 php updater-http.php /path/to/wordpress
 */
if ( '1' !== getenv( 'FLX_TEST_SITE' ) || empty( $argv[1] ) ) { exit( "Disposable WordPress site required.\n" ); }
$_SERVER['HTTP_HOST']   = '127.0.0.1';
$_SERVER['REQUEST_URI'] = '/';
require rtrim( $argv[1], '/' ) . '/wp-load.php';

/** Failed checks so far. */
function qa_failed( bool $add = false ): int {
	static $n = 0;
	return $n += $add ? 1 : 0;
}
function qa_same( $want, $got, $message ) {
	qa_failed( $want !== $got );
	echo ( $want === $got ? 'PASS ' : 'FAIL ' ) . $message . ( $want === $got ? '' : "\n     " . wp_json_encode( array( 'want' => $want, 'got' => $got ), JSON_UNESCAPED_SLASHES ) ) . PHP_EOL;
}
function qa_port() {
	$s = stream_socket_server( 'tcp://127.0.0.1:0' );
	$p = (int) substr( strrchr( stream_socket_get_name( $s, false ), ':' ), 1 );
	fclose( $s );
	return $p;
}

$qa_dir  = sys_get_temp_dir() . '/flx-http-' . bin2hex( random_bytes( 6 ) );
$qa_port = qa_port();
$qa_far  = qa_port();
mkdir( $qa_dir );
// Every request is logged as "port method path key authorization body"; /away goes to the other host, /near to the same one.
file_put_contents(
	$qa_dir . '/router.php',
	'<?php $far = "http://localhost:' . $qa_far . '"; $key = $_SERVER["HTTP_X_FLUXWP_SITE_KEY"] ?? "-"; $auth = $_SERVER["HTTP_AUTHORIZATION"] ?? "-";
$path = parse_url( $_SERVER["REQUEST_URI"], PHP_URL_PATH );
file_put_contents( __DIR__ . "/log", implode( " ", array( $_SERVER["SERVER_PORT"], $_SERVER["REQUEST_METHOD"], $path, $key, $auth, file_get_contents( "php://input" ) ) ) . "\n", FILE_APPEND );
if ( is_file( __DIR__ . "/moved" ) || "/away" === $path ) { if ( ' . $qa_far . ' != $_SERVER["SERVER_PORT"] ) { header( "Location: $far/taken", true, 307 ); return; } }
if ( "/near" === $path ) { header( "Location: /file", true, 302 ); return; }
header( "Content-Type: application/json" ); echo json_encode( array( "ok" => true, "packages" => array() ) );'
);
$qa_procs = array();
foreach ( array( "127.0.0.1:$qa_port", "localhost:$qa_far" ) as $qa_a ) {
	$qa_procs[] = proc_open( array( PHP_BINARY, '-S', $qa_a, $qa_dir . '/router.php' ), array( array( 'file', '/dev/null', 'r' ), array( 'file', '/dev/null', 'w' ), array( 'file', '/dev/null', 'w' ) ), $qa_pipes );
}
foreach ( array( "tcp://127.0.0.1:$qa_port", "tcp://localhost:$qa_far" ) as $qa_a ) {
	for ( $qa_i = 0; $qa_i < 100 && ! ( $qa_c = @stream_socket_client( $qa_a, $qa_e, $qa_s, 1 ) ); $qa_i++ ) { usleep( 20000 ); }
}
$qa_log = static function () use ( $qa_dir ) {
	$l = is_file( $qa_dir . '/log' ) ? file( $qa_dir . '/log', FILE_IGNORE_NEW_LINES ) : array();
	@unlink( $qa_dir . '/log' );
	return $l;
};
$qa_keys = static function () use ( $qa_log ) {
	return array_map( static function ( $l ) { $p = explode( ' ', $l ); return $p[0] . ' ' . $p[3]; }, $qa_log() );
};
$qa_old  = get_site_option( FLXU_Updater::SETTINGS_OPTION, null );
$qa_up   = FLXU_Updater::instance();
$qa_set  = static function ( $server, $key ) {
	update_site_option( FLXU_Updater::SETTINGS_OPTION, array( 'server' => $server, 'key' => $key, 'auto' => 0, 'health' => 1 ) );
};

try {
	$qa_base = "http://127.0.0.1:$qa_port";
	$qa_set( $qa_base, 'flxu_secret' );

	wp_remote_get( $qa_base . '/away' );
	qa_same( array( "$qa_port flxu_secret", "$qa_far -" ), $qa_keys(), 'A redirect to another host does not carry the site key' );
	wp_remote_get( $qa_base . '/near' );
	qa_same( array( "$qa_port flxu_secret", "$qa_port flxu_secret" ), $qa_keys(), 'A redirect on the update server keeps it' );

	touch( $qa_dir . '/moved' );
	$qa_up->fetch_server( FLXU_Sources::main() );
	qa_same( array( "$qa_port flxu_secret" ), $qa_keys(), 'The update check (install id) does not follow a redirect' );
	$qa_url = static function () use ( $qa_base ) { return $qa_base; };
	add_filter( 'flxk_cloud_url', $qa_url );
	$qa_post = new ReflectionMethod( 'FLXK_Cloud', 'post' );
	$qa_post->setAccessible( true );
	$qa_post->invoke( null, '/token', array( 'refresh_token' => 'refresh' ), 'bearer' );
	remove_filter( 'flxk_cloud_url', $qa_url );
	qa_same( 1, count( $qa_log() ), 'Cloud tokens do not follow a redirect' );
	unlink( $qa_dir . '/moved' );

	// The remaining requests are answered here.
	$qa_sent = array();
	$qa_http = static function ( $pre, $args, $url ) use ( &$qa_sent ) {
		$qa_sent[] = array( 'url' => $url, 'key' => (string) ( $args['headers']['X-FluxWP-Site-Key'] ?? '' ) );
		$body      = false !== strpos( $url, 'api.wordpress.org' ) ? '{"plugins":[],"themes":[],"translations":[],"no_update":[],"offers":[]}' : '{"ok":true,"packages":{}}';
		return array( 'headers' => array(), 'body' => $body, 'response' => array( 'code' => 200, 'message' => 'OK' ), 'cookies' => array(), 'filename' => null );
	};
	add_filter( 'pre_http_request', $qa_http, 10, 3 );
	$qa_checks = static function () use ( &$qa_sent ) {
		$r       = array_values( array_filter( $qa_sent, static function ( $s ) { return false !== strpos( $s['url'], '/v1/check' ); } ) );
		$qa_sent = array();
		return $r;
	};
	$qa_set( 'https://one.example', 'flxu_secret' );
	wp_remote_get( 'http://one.example/v1/download/x/1.0.0.zip' );
	wp_remote_get( 'https://one.example/v1/download/x/1.0.0.zip' );
	qa_same( array( '', 'flxu_secret' ), wp_list_pluck( $qa_sent, 'key' ), 'The key is not sent over plain http' );

	$qa_sent = array();
	FLXK_Settings_Service::save( array( 'server' => 'https://one.example/', 'key' => '' ) );
	qa_same( array( 'flxu_secret', 'flxu_secret' ), array( FLXU_Updater::key(), $qa_checks()[0]['key'] ?? null ), 'Saving the same server keeps the key' );
	FLXK_Settings_Service::save( array( 'server' => 'https://two.example', 'key' => '' ) );
	qa_same( array( '', array( array( 'url' => 'https://two.example/v1/check', 'key' => '' ) ) ), array( FLXU_Updater::key(), $qa_checks() ), 'A new server does not get the old key' );
	FLXK_Settings_Service::save( array( 'server' => 'https://three.example', 'key' => 'flxu_three' ) );
	qa_same( 'flxu_three', $qa_checks()[0]['key'] ?? null, 'A key given with the new server is used' );

	// Ten updates: the catalog stays, the new versions are reported once.
	wp_clear_scheduled_hook( FLXU_Updater::REPORT_HOOK );
	$qa_memo = new ReflectionProperty( 'FLXU_Updater', 'catalog' );
	$qa_memo->setAccessible( true );
	for ( $qa_i = 0; $qa_i < 10; $qa_i++ ) {
		$qa_up->after_upgrade( null, array( 'type' => 'plugin', 'action' => 'update', 'plugins' => array( "flx-p$qa_i/flx-p$qa_i.php" ) ) );
		// WordPress asks again after every upgrade, and each step of the Packages screen is its own request.
		$qa_memo->setValue( $qa_up, null );
		delete_site_transient( 'update_plugins' );
		wp_update_plugins();
	}
	qa_same( 0, count( $qa_checks() ), 'Updating ten packages does not download the catalog again' );
	$qa_events = 0;
	foreach ( (array) _get_cron_array() as $qa_hooks ) { $qa_events += count( $qa_hooks[ FLXU_Updater::REPORT_HOOK ] ?? array() ); }
	qa_same( 1, $qa_events, 'One report is scheduled' );
	do_action( FLXU_Updater::REPORT_HOOK );
	qa_same( 1, count( $qa_checks() ), 'The report asks the server once' );
	$qa_up->after_upgrade( null, array( 'type' => 'plugin', 'action' => 'update', 'plugins' => array( plugin_basename( FLXK_FILE ) ) ) );
	qa_same( false, get_site_transient( FLXU_Updater::CATALOG_TRANSIENT ), 'An update of the panel itself reads the catalog anew' );
	remove_filter( 'pre_http_request', $qa_http, 10 );
} finally {
	foreach ( $qa_procs as $qa_p ) { proc_terminate( $qa_p ); proc_close( $qa_p ); }
	array_map( 'unlink', glob( $qa_dir . '/*' ) );
	rmdir( $qa_dir );
	wp_clear_scheduled_hook( FLXU_Updater::REPORT_HOOK );
	null === $qa_old ? delete_site_option( FLXU_Updater::SETTINGS_OPTION ) : update_site_option( FLXU_Updater::SETTINGS_OPTION, $qa_old );
	delete_site_transient( FLXU_Updater::CATALOG_TRANSIENT );
}
echo qa_failed() ? qa_failed() . " failed\n" : "Updater HTTP checks passed.\n";
exit( qa_failed() ? 1 : 0 );
