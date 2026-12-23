<?php
/**
 * Live security check + hardening. Run with wp eval-file in a disposable WordPress with Flux SEO active.
 * HTTP answers are mocked (pre_http_request); the TLS handshake and DNS go nowhere and must fail cleanly.
 */
if ( function_exists( 'do_action' ) ) {
	do_action( 'flx_lazy_load' ); // The live check loads on its own hook only.
}
if ( ! defined( 'WP_CLI' ) || ! WP_CLI || ! function_exists( 'flxseo_live_run' ) ) {
	throw new RuntimeException( 'Requires WordPress and Flux SEO.' );
}
$checks = 0;
$assert = function ( $ok, $message ) use ( &$checks ) {
	if ( ! $ok ) {
		throw new RuntimeException( $message );
	}
	++$checks;
};

// Local address: refused, nothing stored.
$assert( ! flxseo_live_available(), 'Local site is not checked from outside' );
$assert( is_wp_error( flxseo_live_run() ), 'Local run returns an error' );

// Pretend to be a public site.
$home = function () {
	return 'https://site.invalid-tld-for-tests.com';
};
add_filter( 'home_url', fn( $url, $path ) => 'https://site.invalid-tld-for-tests.com/' . ltrim( (string) $path, '/' ), 99, 2 );
add_filter( 'flx_host_ips', fn( $pre, $host ) => array( '203.0.113.10' ), 10, 2 ); // Never resolved: own host skips the check.
$assert( flxseo_live_available(), 'Public domain is checked' );

$seen = array();
add_filter(
	'pre_http_request',
	function ( $pre, $args, $url ) use ( &$seen ) {
		$seen[] = $args['method'] . ' ' . $url;
		$p      = (string) wp_parse_url( $url, PHP_URL_PATH ) . ( wp_parse_url( $url, PHP_URL_QUERY ) ? '?' . wp_parse_url( $url, PHP_URL_QUERY ) : '' );
		$r      = function ( $code, $body = '', $headers = array() ) {
			return array(
				'headers'  => new WpOrg\Requests\Utility\CaseInsensitiveDictionary( $headers ),
				'body'     => $body,
				'response' => array( 'code' => $code, 'message' => '' ),
				'cookies'  => array(),
				'filename' => null,
			);
		};
		if ( 0 === strpos( $url, 'http://' ) ) {
			return $r( 200, 'plain' );
		}
		switch ( $p ) {
			case '/':
				return $r( 200, '<html></html>', array( 'x-powered-by' => 'PHP/8.3.1', 'x-content-type-options' => 'nosniff', 'strict-transport-security' => 'max-age=31536000' ) );
			case '/.env':
				return $r( 200, "DB_PASSWORD=secret\nAPP_KEY=x" );
			case '/wp-content/uploads/':
				return $r( 200, '<html><title>Index of /wp-content/uploads</title>' );
			case '/wp-json/wp/v2/users':
				return $r( 200, '[{"id":1,"slug":"adminx"}]' );
			case '/?author=1':
				return $r( 301, '', array( 'location' => 'https://site.invalid-tld-for-tests.com/author/adminx/' ) );
			case '/xmlrpc.php':
				return $r( 200, '<methodResponse><params/></methodResponse>' );
			case '/readme.html':
				return $r( 200, '<h1>WordPress</h1> Version 6.9' );
			case '/wp-admin/install.php':
				return $r( 200, 'already installed' );
			default:
				return $r( 404, 'not found' );
		}
	},
	10,
	3
);
$e = flxseo_live_run();
$assert( is_array( $e ) && 'site.invalid-tld-for-tests.com' === $e['host'], 'Run stores this site' );
$rows = array();
foreach ( $e['rows'] as $r ) {
	$rows[ $r[0] ] = $r;
}
$assert( 'ok' === $rows['reach'][1], 'Home reached' );
$assert( 'bad' === $rows['cert'][1], 'Unreachable TLS port: certificate unreadable is a problem' );
$assert( 'warn' === $rows['https'][1], 'http without redirect warns' );
$assert( 'ok' === $rows['hsts'][1] && 'ok' === $rows['nosniff'][1], 'Present headers pass' );
$assert( 'warn' === $rows['referrer'][1] && 'warn' === $rows['permissions'][1] && 'warn' === $rows['frame'][1], 'Missing headers warn' );
$assert( 'warn' === $rows['powered'][1], 'Version in X-Powered-By warns' );
$assert( 'bad' === $rows['path:/.env'][1], 'Exposed .env is a problem' );
$assert( 'ok' === $rows['path:/.git/config'][1], '404 path passes' );
$assert( 'warn' === $rows['listing:/wp-content/uploads/'][1], 'Directory listing warns' );
$assert( 'warn' === $rows['rest-users'][1] && false !== strpos( $rows['rest-users'][2], 'adminx' ), 'REST user list warns with a sample' );
$assert( 'warn' === $rows['author'][1], 'Author redirect warns' );
$assert( 'warn' === $rows['xmlrpc'][1], 'Open xmlrpc warns' );
$assert( 'ok' === $rows['install'][1], 'Installed site: install screen passes' );
$assert( 'warn' === $rows['readme'][1], 'readme.html warns' );
$assert( ! preg_grep( '#/author/adminx#', $seen ), 'Redirects are not followed' );

$r   = flxseo_audit_report();
$ids = wp_list_pluck( $r['findings'], 'id' );
foreach ( array( 'live-exposed-file', 'live-rest-users', 'live-xmlrpc', 'live-readme', 'live-version-header', 'permissions-policy', 'live-cert', 'live-dir-listing' ) as $id ) {
	$assert( in_array( $id, $ids, true ), 'Finding in the report: ' . $id );
}
$by = array_column( $r['findings'], null, 'id' );
$assert( 'critical' === $by['live-exposed-file']['priority'] && 'security' === $by['live-exposed-file']['category'], 'Exposed file is critical security' );
$assert( in_array( 'live', $by['live-xmlrpc']['sources'], true ), 'Source is live' );
$assert( 'flxseo_xmlrpc' === $by['live-xmlrpc']['fix_id'], 'xmlrpc offers its one-click fix' );
$assert( '' === $by['live-rest-users']['fix_id'], 'User hiding is on by default, so no button' );

$s = flxseo_live_summary();
$assert( $s && $s['counts']['bad'] >= 2 && $s['issues'], 'Summary for MCP' );
$gql = FLXSEO_Audit_Service::live();
$assert( $gql instanceof FLXSEO_Live_Host && count( $gql->rows ) === count( $e['rows'] ), 'Service returns the lines' );
$assert( '' !== $gql->rows[0]->label && '' !== $gql->rows[0]->group_label, 'Lines have labels' );

// Domain changed: the old result no longer counts.
add_filter( 'home_url', fn( $url, $path ) => 'https://other.invalid-tld-for-tests.com/' . ltrim( (string) $path, '/' ), 100, 2 );
$assert( array() === flxseo_live_findings_now() && null === FLXSEO_Audit_Service::live(), 'Result of another domain is ignored' );
remove_all_filters( 'home_url' );
remove_all_filters( 'pre_http_request' );
delete_option( 'flxseo_live' );

// Hardening.
$o = (array) get_option( 'flxseo', array() );
$assert( 1 === (int) flxseo_opt( 'hide_users' ) && 1 === (int) flxseo_opt( 'hide_versions' ) && 0 === (int) flxseo_opt( 'no_xmlrpc' ), 'Defaults' );
wp_set_current_user( 0 );
$routes = rest_get_server()->get_routes();
$assert( ! isset( $routes['/wp/v2/users'] ), 'REST user list hidden from guests' );
$assert( ! wp_sitemaps_get_server()->registry->get_provider( 'users' ), 'User sitemap dropped' );
$fixes = flxseo_system_fixes();
foreach ( array( 'flxseo_users', 'flxseo_xmlrpc', 'flxseo_versions', 'flxseo_permissions' ) as $id ) {
	$assert( isset( $fixes[ $id ] ), 'Fix registered: ' . $id );
}
$assert( ! flxseo_fix_is_on( 'flxseo_xmlrpc' ), 'XML-RPC fix off by default' );
flxseo_fix_apply( 'flxseo_xmlrpc' );
$assert( flxseo_fix_is_on( 'flxseo_xmlrpc' ), 'XML-RPC fix turns the setting on' );
file_put_contents( ABSPATH . 'readme.html', 'WordPress' );
$assert( ! flxseo_fix_is_on( 'flxseo_versions' ), 'readme.html back: fix offered again' );
flxseo_fix_apply( 'flxseo_versions' );
$assert( ! is_file( ABSPATH . 'readme.html' ) && flxseo_fix_is_on( 'flxseo_versions' ), 'Fix deletes readme.html' );
flxseo_fix_apply( 'flxseo_permissions' );
$assert( 1 === (int) flxseo_opt( 'hdr_perm' ) && 'camera=(), microphone=(), geolocation=()' === flxseo_permissions_policy(), 'Permissions-Policy on' );
$steps = flxseo_audit_steps();
$assert( ! in_array( 'live', $steps, true ), 'Local site: no live step in the schedule' );
update_option( 'flxseo', $o );

WP_CLI::success( $checks . ' checks passed.' );
