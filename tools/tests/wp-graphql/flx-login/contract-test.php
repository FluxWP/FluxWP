<?php
/**
 * Flux Login GraphQL contract tests: the persisted operations of the settings screen. The provider is mocked.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-login/contract-test.php
 */

require dirname( __DIR__ ) . '/lib.php';

echo "Flux Login GraphQL\n";

$ops = array();
foreach ( (array) json_decode( (string) file_get_contents( FLXLG_DIR . 'graphql/persisted-queries.json' ), true ) as $doc ) {
	if ( preg_match( '/^(?:query|mutation) (Flx\w+)/', $doc, $m ) ) {
		$ops[ $m[1] ] = $doc;
	}
}
flxt_same( 3, count( $ops ), 'Flux Login ships 3 persisted operations' );
$run = static fn( string $name, array $vars = array(), int $user = 0 ): array => flxt_gql( $ops[ $name ], $vars, $user );

$calls = 0;
add_filter(
	'pre_http_request',
	static function ( $pre, $args, $url ) use ( &$calls ) {
		++$calls;
		$keys = false !== strpos( (string) $url, 'certs' );
		$body = $keys ? array( 'keys' => array( array( 'kty' => 'RSA', 'kid' => 'k', 'n' => 'AQAB', 'e' => 'AQAB' ) ) ) : array( 'error' => 'invalid_client' );
		return array( 'headers' => array(), 'body' => wp_json_encode( $body ), 'response' => array( 'code' => $keys ? 200 : 401, 'message' => '' ), 'cookies' => array(), 'filename' => null );
	},
	1,
	3
);

$admin = 1;
$sub   = (int) wp_insert_user( array( 'user_login' => 'flxlg_sub_' . wp_rand(), 'user_email' => 'flxlg_sub_' . wp_rand() . '@example.com', 'user_pass' => wp_generate_password(), 'role' => 'subscriber' ) );
$keep  = array();
foreach ( array( 'flxlg_settings', 'flxlg_secrets', 'flxlg_status', 'flxlg_jwks_google' ) as $o ) {
	$keep[ $o ] = get_option( $o );
	delete_option( $o );
}

flxt_same( 'UNAUTHENTICATED', flxt_code( $run( 'FlxLoginScreen' ) ), 'screen: visitor' );
flxt_same( 'FORBIDDEN', flxt_code( $run( 'FlxLoginScreen', array(), $sub ) ), 'screen: subscriber' );
flxt_same( 'FORBIDDEN', flxt_code( $run( 'FlxLoginSettingsUpdate', array( 'input' => array( 'consent' => false ) ), $sub ) ), 'update: subscriber' );
flxt_same( 'FORBIDDEN', flxt_code( $run( 'FlxLoginTest', array( 'input' => array( 'provider' => 'GOOGLE' ) ), $sub ) ), 'test: subscriber' );

$r = $run( 'FlxLoginScreen', array(), $admin );
$d = $r['data']['flxLoginSettings'] ?? array();
flxt_same( null, $r['errors'] ?? null, 'screen: no errors for the administrator' );
flxt_same( array( false, false, false, 'SITE', true, 'ID_TOKEN', false, null ), array( $d['google']['on'] ?? null, $d['apple']['on'] ?? null, $d['codeOn'] ?? null, $d['register'] ?? null, $d['consent'] ?? null, $d['google']['flow'] ?? null, $d['google']['secretSet'] ?? null, $d['google']['lastTest'] ?? null ), 'screen: defaults, everything off' );

$errs = static fn( array $r, string $f ): array => array_map( static fn( $e ) => array( $e['code'], $e['field'] ), $r['data'][ $f ]['errors'] ?? array() );
$r    = $run( 'FlxLoginSettingsUpdate', array( 'input' => array( 'googleOn' => true ) ), $admin );
flxt_same( array( array( 'INVALID_INPUT', 'googleClientId' ) ), $errs( $r, 'flxLoginSettingsUpdate' ), 'update: Google needs a client ID' );
flxt_same( false, get_option( 'flxlg_settings' ), 'update: nothing is written when a part is invalid' );

$secret = 'GOCSPX-contract-secret';
$r      = $run( 'FlxLoginSettingsUpdate', array( 'input' => array( 'googleOn' => true, 'googleClientId' => '123-abc.apps.googleusercontent.com', 'googleSecret' => $secret, 'googleAudiences' => array( '123-ios.apps.googleusercontent.com' ), 'register' => 'NEVER' ) ), $admin );
$s      = $r['data']['flxLoginSettingsUpdate']['settings'] ?? array();
flxt_same( array( true, true, 'CODE', array( '123-ios.apps.googleusercontent.com' ), 'NEVER' ), array( $s['google']['on'] ?? null, $s['google']['secretSet'] ?? null, $s['google']['flow'] ?? null, $s['google']['audiences'] ?? null, $s['register'] ?? null ), 'update: saved' );
flxt_ok( false === strpos( (string) wp_json_encode( $r ), $secret ) && false === strpos( (string) wp_json_encode( get_option( 'flxlg_secrets' ) ), $secret ), 'secret: not in the answer, sealed in the database' );
$auto = flxt_gql( '{ __type(name: "FlxSettingsFlxlgSettings") { fields { name } } }', array(), $admin );
flxt_ok( ! preg_match( '/secret|p8/i', (string) wp_json_encode( $auto ) ), 'secret: not in the generated settings type' );
flxt_same( 0, $calls, 'reading and saving never contact the provider' );

$r = $run( 'FlxLoginTest', array( 'input' => array( 'provider' => 'GOOGLE' ) ), $admin );
$t = $r['data']['flxLoginTest']['settings']['google']['lastTest'] ?? array();
flxt_ok( $calls > 0 && false === ( $t['ok'] ?? null ) && count( $t['rows'] ?? array() ) >= 4, 'test: runs only when asked and reports the refused secret', $r );
flxt_ok( false === strpos( (string) wp_json_encode( $r ), $secret ), 'secret: not in the test result' );

foreach ( $keep as $o => $v ) {
	false === $v ? delete_option( $o ) : update_option( $o, $v );
}
require_once ABSPATH . 'wp-admin/includes/user.php';
wp_delete_user( $sub );
flxt_done();
