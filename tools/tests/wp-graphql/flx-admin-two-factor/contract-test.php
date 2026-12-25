<?php
/**
 * Flux Admin two-step verification: codes, the session gate, backup codes, the pause after wrong codes, the policy
 * and its GraphQL operations.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-admin-two-factor/contract-test.php
 */

require dirname( __DIR__ ) . '/lib.php';
do_action( 'flx_lazy_load' );

echo "Flux Admin two-step verification\n";

$mails = array();
add_filter(
	'pre_wp_mail',
	static function ( $r, $a ) use ( &$mails ) {
		$mails[] = $a;
		return true;
	},
	99,
	2
);
$before = get_option( 'flxr_2fa' );
delete_option( 'flxr_2fa' );
$uid = (int) wp_insert_user( array( 'user_login' => 'flx2fa_' . wp_rand(), 'user_email' => 'flx2fa_' . wp_rand() . '@example.com', 'user_pass' => 'secret-pass', 'role' => 'flx_personel' ) );

// TOTP: RFC 6238 appendix B (SHA-1, last 6 digits), base32 of RFC 4648.
$rfc = '12345678901234567890';
flxt_same( array( '287082', '081804', '050471', '005924', '279037' ), array_map( static fn( $t ) => flxr_2fa_totp( $rfc, intdiv( $t, 30 ) ), array( 59, 1111111109, 1111111111, 1234567890, 2000000000 ) ), 'totp: RFC 6238 vectors' );
flxt_same( 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', flxr_2fa_base32( $rfc ), 'totp: base32 key' );
$step = intdiv( time(), 30 );
flxt_same( 0, flxr_2fa_totp_step( $rfc, flxr_2fa_totp( $rfc, $step - 3 ) ), 'totp: an old code is refused' );
$enc = flxr_2fa_encrypt( $rfc );
flxt_ok( false === strpos( $enc . base64_decode( $enc ), $rfc ) && $rfc === flxr_2fa_decrypt( $enc ), 'secret: stored encrypted, readable again' );
flxt_same( '', flxr_2fa_decrypt( base64_encode( random_bytes( 80 ) ) ), 'secret: unreadable with other keys → empty' );

// Turning it on.
$r = flxr_2fa_turn_on( $uid, 'email', '123456' );
flxt_same( 'flxr_2fa_method', is_wp_error( $r ) ? $r->get_error_code() : $r, 'on: a method the site does not offer is refused' );
$secret = flxr_2fa_new_secret( $uid );
flxt_same( $secret, flxr_2fa_new_secret( $uid ), 'on: reloading the page keeps the key' );
$codes = flxr_2fa_turn_on( $uid, 'totp', flxr_2fa_totp( $secret, $step ) );
flxt_ok( is_array( $codes ) && 10 === count( $codes ) && array( 'totp' ) === array_keys( flxr_2fa_methods_of( $uid ) ), 'on: authenticator app on, 10 backup codes' );
flxt_ok( false === strpos( (string) wp_json_encode( get_user_meta( $uid, 'flx_2fa', true ) ), (string) $codes[0] ), 'on: backup codes are stored hashed' );
flxt_ok( 1 === count( $mails ) && false === strpos( (string) $mails[0]['message'], flxr_2fa_base32( $secret ) ), 'on: the person is told by e-mail, without the key' );

// The session waits for the code.
$m     = WP_Session_Tokens::get_instance( $uid );
$token = $m->create( time() + HOUR_IN_SECONDS );
$user  = get_userdata( $uid );
flxt_same( 'wait', $m->get( $token )['flx2fa'] ?? null, 'session: a new sign-in waits' );
flxt_same( 'verify', flxr_2fa_session_state( $user, $m->get( $token ) ), 'session: asks for the code' );
flxt_same( 'ended', flxr_2fa_session_state( $user, array( 'login' => time() - HOUR_IN_SECONDS ) + $m->get( $token ) ), 'session: a sign-in left waiting ends' );
flxt_same( 'verify', flxr_2fa_session_state( $user, array( 'login' => time() - DAY_IN_SECONDS ) ), 'session: one made without the check (other site, check off) is asked too' );
$_COOKIE[ LOGGED_IN_COOKIE ] = wp_generate_auth_cookie( $uid, time() + HOUR_IN_SECONDS, 'logged_in', $token );
flxt_same( 0, (int) apply_filters( 'determine_current_user', false ), 'session: nobody until the code is entered' );
flxt_same( true, flxr_2fa_check( $uid, 'totp', flxr_2fa_totp( $secret, $step + 1 ) ), 'code: right code' );
flxr_2fa_pass( $uid );
flxt_same( $uid, (int) apply_filters( 'determine_current_user', false ), 'session: signed in after the code' );
flxt_ok( is_wp_error( flxr_2fa_check( $uid, 'totp', flxr_2fa_totp( $secret, $step + 1 ) ) ), 'code: works once' );
flxt_same( true, flxr_2fa_check( $uid, 'backup', strtoupper( str_replace( '-', ' ', $codes[0] ) ) ), 'backup: works, however it is typed' );
flxt_ok( is_wp_error( flxr_2fa_check( $uid, 'backup', $codes[0] ) ), 'backup: works once' );

// What the setup of one session prepares, another one cannot see.
$k1 = flxr_2fa_new_key( $uid );
$s1 = flxr_2fa_new_secret( $uid );
flxr_2fa_session( 0, array( 'id' => $uid, 'token' => 'another-session', 'state' => '' ), true );
flxt_ok( $k1 !== flxr_2fa_new_key( $uid ) && $s1 !== flxr_2fa_new_secret( $uid ), 'setup key: every session has its own' );
flxt_same( false, flxr_2fa_recent( $uid ), 'changes: a session without a fresh code has to confirm' );
flxr_2fa_session( 0, array( 'id' => $uid, 'token' => $token, 'state' => '' ), true );
flxt_same( true, flxr_2fa_recent( $uid ), 'changes: right after the code no second one' );
flxt_same( array( true, true, false ), array( is_protected_meta( 'flx_2fa', 'user' ), is_protected_meta( ' FLX_2fa_devices', 'user' ), is_protected_meta( 'flx_phone', 'user' ) ), 'meta: closed to the WooCommerce API' );

// Wrong codes.
flxr_2fa_check( $uid, 'backup', $codes[1] );
for ( $i = 0; $i < 5; $i++ ) {
	$r = flxr_2fa_check( $uid, 'totp', '000000' );
}
flxt_same( 'flxr_2fa_locked', is_wp_error( $r ) ? $r->get_error_code() : $r, 'pause: after 5 wrong codes' );
$r = flxr_2fa_check( $uid, 'backup', $codes[2] );
flxt_same( 'flxr_2fa_locked', is_wp_error( $r ) ? $r->get_error_code() : $r, 'pause: a right code waits too' );
delete_user_meta( $uid, 'flx_2fa_fail' );
flxt_same( true, flxr_2fa_check( $uid, 'backup', $codes[2] ), 'pause: that code was not used up' );

// Sent codes.
flxr_2fa_save( $uid, array( 'methods' => array( 'email' => array( 'at' => time() ) ) ) + flxr_2fa_data( $uid ) );
$mails = array();
flxt_same( FLXR_2FA_RESEND, flxr_2fa_send( $uid, 'use', 'email', flxr_2fa_target( $uid, 'email' ) ), 'sent: code goes out' );
flxr_2fa_send( $uid, 'use', 'email', flxr_2fa_target( $uid, 'email' ) );
flxt_same( 1, count( $mails ), 'sent: not again within the pause' );
preg_match( '/>\s*(\d{6})\s*</', (string) $mails[0]['message'], $c );
flxt_ok( ! str_contains( (string) $mails[0]['subject'], (string) ( $c[1] ?? 'x' ) ), 'sent: code not in the subject' );
flxt_ok( ! flxr_2fa_sent_code_ok( $uid, 'new', 'email', flxr_2fa_target( $uid, 'email' ), (string) ( $c[1] ?? '' ) ), 'sent: a sign-in code cannot turn a method on' );
flxt_same( true, flxr_2fa_check( $uid, 'email', (string) ( $c[1] ?? '' ) ), 'sent: right code' );

wp_update_user( array( 'ID' => $uid, 'user_email' => 'other_' . wp_rand() . '@example.com' ) );
$d = flxr_2fa_data( $uid );
$d['methods']['email']['to'] = 'first@example.com';
flxr_2fa_save( $uid, $d );
flxt_same( 'first@example.com', flxr_2fa_target( $uid, 'email' ), 'sent: a changed account address does not count until confirmed' );
$sms = (int) wp_insert_user( array( 'user_login' => 'flx2sms_' . wp_rand(), 'user_email' => 'flx2sms_' . wp_rand() . '@example.com', 'user_pass' => 'x', 'role' => 'subscriber' ) );
flxr_2fa_save( $sms, array( 'methods' => array( 'whatsapp' => array( 'phone' => '905321234567' ) ), 'primary' => 'whatsapp', 'backup' => array() ) );
if ( ! flxr_2fa_available( 'whatsapp' ) ) {
	flxt_same( array( 'email' ), flxr_2fa_usable( $sms ), 'connection removed: the code goes to the account address' );
}
update_option( 'flxr_2fa', array( 'methods' => array( 'whatsapp' ) ) );
flxt_same( ! flxr_2fa_available( 'whatsapp' ), flxr_2fa_offered( 'totp' ), 'connection removed: the authenticator app is offered' );
delete_option( 'flxr_2fa' );

// Password without a browser.
flxt_same( true, apply_filters( 'flxapp_otp_second_step', false, $user ), 'app: a sign-in code alone is not enough' );

// Policy.
$ops = array();
foreach ( (array) json_decode( (string) file_get_contents( FLXA_DIR . 'graphql/persisted-queries.json' ), true ) as $doc ) {
	if ( preg_match( '/^(?:query|mutation) (Flx(?:SecurityScreen|TwoFactor\w+))/', $doc, $n ) ) {
		$ops[ $n[1] ] = $doc;
	}
}
flxt_same( 'UNAUTHENTICATED', flxt_code( flxt_gql( $ops['FlxSecurityScreen'] ) ), 'screen: visitor → UNAUTHENTICATED' );
flxt_same( 'FORBIDDEN', flxt_code( flxt_gql( $ops['FlxSecurityScreen'], array(), $uid ) ), 'screen: staff → FORBIDDEN' );
$r = flxt_gql( $ops['FlxSecurityScreen'], array(), 1 );
flxt_same( null, $r['errors'] ?? null, 'screen: opens for the administrator' );
$row = array_values( array_filter( $r['data']['flxTwoFactor']['people'] ?? array(), static fn( $p ) => $uid === $p['databaseId'] ) )[0] ?? array();
flxt_same( array( array( flxr_2fa_method_label( 'email' ) ), true ), array( $row['methods'] ?? null, $row['canReset'] ?? null ), 'screen: person with their method' );
$save = static fn( array $in ) => flxt_gql( $ops['FlxTwoFactorSave'], array( 'input' => $in ), 1 )['data']['flxTwoFactorSave'] ?? array();
flxt_same( 'methods', $save( array( 'methods' => array() ) )['errors'][0]['field'] ?? null, 'save: one method has to stay on' );
flxt_same( 'requiredRoles', $save( array( 'requiredRoles' => array( 'nope' ) ) )['errors'][0]['field'] ?? null, 'save: unknown role' );
flxt_same( 'graceDays', $save( array( 'graceDays' => 5 ) )['errors'][0]['field'] ?? null, 'save: unknown period' );
flxt_same( false, get_option( 'flxr_2fa' ), 'save: nothing written on errors' );
$r = $save( array( 'requiredRoles' => array( 'flx_personel' ), 'graceDays' => 0, 'methods' => array( 'totp', 'email' ) ) );
flxt_same( array( array(), 0 ), array( $r['errors'] ?? null, $r['settings']['graceDays'] ?? null ), 'save: policy saved' );
$r = flxr_2fa_turn_off( $uid, 'email' );
flxt_same( 'flxr_2fa_required', is_wp_error( $r ) ? $r->get_error_code() : $r, 'required: the last method cannot be turned off' );

// Reset.
$r = flxt_gql( $ops['FlxTwoFactorReset'], array( 'input' => array( 'userId' => $uid ) ), 1 );
flxt_same( array(), $r['data']['flxTwoFactorReset']['errors'] ?? null, 'reset: administrator' );
flxt_same( array( array(), array() ), array( flxr_2fa_methods_of( $uid ), $m->get_all() ), 'reset: methods and sessions gone' );
flxt_same( 'setup', flxr_2fa_session_state( $user, array( 'login' => time() ) ), 'required: setup comes next' );
$save( array( 'requiredRoles' => array(), 'enabled' => false ) );
flxt_same( '', flxr_2fa_session_state( $user, array( 'login' => time(), 'flx2fa' => 'wait' ) ), 'off: nothing is asked' );

unset( $_COOKIE[ LOGGED_IN_COOKIE ] );
false === $before ? delete_option( 'flxr_2fa' ) : update_option( 'flxr_2fa', $before );
wp_set_current_user( 0 );
require_once ABSPATH . 'wp-admin/includes/user.php';
wp_delete_user( $uid );
wp_delete_user( $sms );
flxt_done();
