<?php
/**
 * Test yardımcıları: yerelde üretilen anahtarlar ve sahte Google / Apple. Hiçbir istek dışarı çıkmaz.
 *
 * @package FLX_Login
 */

// phpcs:ignoreFile
$GLOBALS['t_ok']   = 0;
$GLOBALS['t_fail'] = 0;
$GLOBALS['t_http'] = array();

function t_ok( $cond, string $name, $got = null ): void {
	++$GLOBALS[ $cond ? 't_ok' : 't_fail' ];
	echo ( $cond ? '  ok   ' : '  FAIL ' ) . $name . ( $cond || null === $got ? '' : ' → ' . wp_json_encode( is_wp_error( $got ) ? array( $got->get_error_code(), $got->get_error_message() ) : $got ) ) . "\n";
}
function t_err( string $code, $got, string $name ): void {
	t_ok( is_wp_error( $got ) && 'flxlg_' . $code === $got->get_error_code(), $name, $got );
}
function t_b64( string $s ): string {
	return rtrim( strtr( base64_encode( $s ), '+/', '-_' ), '=' );
}
/** RSA anahtarı ve JWK'si. */
function t_rsa( string $kid, int $bits = 2048 ): array {
	$k = openssl_pkey_new( array( 'private_key_bits' => $bits, 'private_key_type' => OPENSSL_KEYTYPE_RSA ) );
	$d = openssl_pkey_get_details( $k );
	return array( 'key' => $k, 'jwk' => array( 'kty' => 'RSA', 'alg' => 'RS256', 'use' => 'sig', 'kid' => $kid, 'n' => t_b64( $d['rsa']['n'] ), 'e' => t_b64( $d['rsa']['e'] ) ) );
}
function t_jwt( array $claims, array $rsa, array $header = array() ): string {
	$in = t_b64( wp_json_encode( $header + array( 'alg' => 'RS256', 'typ' => 'JWT', 'kid' => $rsa['jwk']['kid'] ) ) ) . '.' . t_b64( wp_json_encode( $claims ) );
	openssl_sign( $in, $sig, $rsa['key'], OPENSSL_ALGO_SHA256 );
	return $in . '.' . t_b64( $sig );
}
function t_google( array $over = array() ): array {
	return array_filter(
		$over + array( 'iss' => 'https://accounts.google.com', 'aud' => T_GOOGLE, 'azp' => T_GOOGLE, 'sub' => '1000000001', 'email' => 'ayse.test@gmail.com', 'email_verified' => true, 'given_name' => 'Ayşe', 'family_name' => 'Örnek', 'nonce' => T_NONCE, 'iat' => time(), 'exp' => time() + 3600 ),
		static fn( $v ) => null !== $v
	);
}
function t_apple( array $over = array() ): array {
	return array_filter(
		$over + array( 'iss' => 'https://appleid.apple.com', 'aud' => T_APPLE, 'sub' => '001234.abcdef0123456789.0001', 'email' => 'elma@ornek.test', 'email_verified' => 'true', 'nonce' => T_NONCE, 'iat' => time(), 'exp' => time() + 3600 ),
		static fn( $v ) => null !== $v
	);
}
function t_user( string $email, string $role = 'subscriber', string $pass = 'Dogru-Parola-1' ): WP_User {
	$id = wp_insert_user( array( 'user_login' => 't' . wp_generate_password( 12, false ), 'user_email' => $email, 'user_pass' => $pass, 'role' => $role ) );
	return get_userdata( $id );
}
/** REST çağrısı (sunucu içinde). */
function t_rest( string $route, array $body ): array {
	$r = new WP_REST_Request( 'POST', $route );
	$r->set_header( 'Content-Type', 'application/json' );
	$r->set_body( wp_json_encode( $body ) );
	$res = rest_do_request( $r );
	return array( 'http' => $res->get_status() ) + (array) $res->get_data();
}
/** Oran sınırlarını sıfırla. */
function t_reset_rates(): void {
	global $wpdb;
	$wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE '\\_flx\\_rl\\_%'" );
	$wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE '%flxapp\\_rl%'" );
}
