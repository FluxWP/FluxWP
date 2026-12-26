<?php
/**
 * Yalnız yerel test: sahte Google ve Apple. Test sitesinin wp-content/mu-plugins klasörüne bağlanır, pakete girmez.
 * Giriş sayfası başka bir "site"dedir (localhost ↔ 127.0.0.1): çerezlerin SameSite davranışı gerçektekiyle aynıdır.
 *
 *   wp option update flxlg_fake '{"google_uri":"/baglanti.html"}' --format=json   → filtrelenmiş dönüş adresi
 *
 * @package FLX_Login
 */

// phpcs:ignoreFile
defined( 'ABSPATH' ) || exit;

function flxlg_fake_base(): string {
	return str_replace( '://127.0.0.1', '://localhost', (string) get_option( 'home' ) );
}
function flxlg_fake_b64( string $s ): string {
	return rtrim( strtr( base64_encode( $s ), '+/', '-_' ), '=' );
}
function flxlg_fake_key() {
	$pem = get_option( 'flxlg_fake_pem' );
	if ( ! $pem ) {
		openssl_pkey_export( openssl_pkey_new( array( 'private_key_bits' => 2048 ) ), $pem );
		update_option( 'flxlg_fake_pem', $pem, false );
	}
	return openssl_pkey_get_private( $pem );
}
function flxlg_fake_token( string $p, array $who, array $q ): string {
	$c = array(
		'iss'            => 'apple' === $p ? 'https://appleid.apple.com' : 'https://accounts.google.com',
		'aud'            => $q['client_id'],
		'sub'            => $who['sub'],
		'email'          => $who['email'],
		'email_verified' => 'apple' === $p ? 'true' : true,
		'nonce'          => $q['nonce'],
		'iat'            => time(),
		'exp'            => time() + 600,
	);
	if ( 'google' === $p ) {
		$c += array( 'azp' => $q['client_id'], 'given_name' => $who['first'], 'family_name' => $who['last'] );
	}
	$in = flxlg_fake_b64( '{"alg":"RS256","kid":"sahte"}' ) . '.' . flxlg_fake_b64( wp_json_encode( $c ) );
	openssl_sign( $in, $sig, flxlg_fake_key(), OPENSSL_ALGO_SHA256 );
	return $in . '.' . flxlg_fake_b64( $sig );
}
function flxlg_fake_people( string $p ): array {
	return array(
		'yeni'     => array( 'sub' => 'apple' === $p ? 'elma.yeni' : '91001', 'email' => "yeni.$p@gmail.com", 'first' => 'Deniz', 'last' => 'Örnek' ),
		'yonetici' => array( 'sub' => 'apple' === $p ? 'elma.admin' : '91002', 'email' => 'admin@example.test', 'first' => 'Site', 'last' => 'Yöneticisi' ),
		'sirket'   => array( 'sub' => 'apple' === $p ? 'elma.sirket' : '91003', 'email' => 'uye@sirket.test', 'first' => 'Şirket', 'last' => 'Üyesi' ),
		'gmail'    => array( 'sub' => 'apple' === $p ? 'elma.gmail' : '91004', 'email' => 'uye@gmail.com', 'first' => 'Gmail', 'last' => 'Üyesi' ),
	);
}

add_filter(
	'flxlg_endpoints',
	static function ( $e, $p ) {
		$e['authorize'] = flxlg_fake_base() . '/?fake-idp=' . $p;
		$e['token']     = 'http://sahte.test/' . $p . '/token';
		$e['jwks']      = 'http://sahte.test/' . $p . '/keys';
		$e['revoke']    = 'http://sahte.test/' . $p . '/revoke';
		return $e;
	},
	10,
	2
);
add_filter(
	'flxlg_redirect_uri',
	static function ( $uri, $p ) {
		$o = (array) get_option( 'flxlg_fake', array() );
		return empty( $o[ $p . '_uri' ] ) ? $uri : home_url( $o[ $p . '_uri' ] );
	},
	10,
	2
);
add_filter(
	'pre_http_request',
	static function ( $pre, $args, $url ) {
		if ( 0 !== strpos( $url, 'http://sahte.test/' ) ) {
			return $pre;
		}
		$code = 200;
		$b    = array();
		if ( substr( $url, -5 ) === '/keys' ) {
			$d = openssl_pkey_get_details( flxlg_fake_key() );
			$b = array( 'keys' => array( array( 'kty' => 'RSA', 'alg' => 'RS256', 'use' => 'sig', 'kid' => 'sahte', 'n' => flxlg_fake_b64( $d['rsa']['n'] ), 'e' => flxlg_fake_b64( $d['rsa']['e'] ) ) ) );
		} elseif ( substr( $url, -6 ) === '/token' ) {
			$r = $args['body'];
			$q = get_transient( 'flxlg_fake_' . md5( (string) $r['code'] ) );
			delete_transient( 'flxlg_fake_' . md5( (string) $r['code'] ) );
			$ok = is_array( $q ) && $q['client_id'] === $r['client_id'] && $q['redirect_uri'] === ( $r['redirect_uri'] ?? '' ) && '' !== $r['client_secret']
				&& ( empty( $q['code_challenge'] ) || flxlg_fake_b64( hash( 'sha256', (string) ( $r['code_verifier'] ?? '' ), true ) ) === $q['code_challenge'] );
			$code = $ok ? 200 : 400;
			$b    = $ok ? array( 'id_token' => flxlg_fake_token( $q['p'], $q['who'], $q ), 'refresh_token' => 'sahte-yenileme' ) : array( 'error' => 'invalid_grant' );
		}
		return array( 'headers' => array(), 'body' => wp_json_encode( $b ), 'response' => array( 'code' => $code, 'message' => '' ), 'cookies' => array(), 'filename' => null );
	},
	10,
	3
);

/* Sağlayıcının giriş sayfası. */
add_action(
	'muplugins_loaded',
	static function () {
		$p = $_GET['fake-idp'] ?? '';
		if ( ! in_array( $p, array( 'google', 'apple' ), true ) || 0 !== strpos( (string) $_SERVER['HTTP_HOST'], 'localhost' ) ) {
			return;
		}
		$q    = array_map( 'strval', $_GET );
		$post = 'form_post' === ( $q['response_mode'] ?? '' );
		echo '<!doctype html><meta charset="utf-8"><title>Sahte ' . esc_html( $p ) . '</title><h1>Sahte ' . esc_html( $p ) . '</h1>';
		$people = array( 'iptal' => null ) + flxlg_fake_people( $p );
		foreach ( $people as $k => $who ) {
			if ( ! $who ) {
				$out = array( 'state' => $q['state'], 'error' => 'access_denied' );
			} else {
				$out = array( 'state' => $q['state'] );
				if ( false !== strpos( $q['response_type'], 'code' ) ) {
					$out['code'] = bin2hex( random_bytes( 12 ) );
					set_transient( 'flxlg_fake_' . md5( $out['code'] ), $q + array( 'p' => $p, 'who' => $who ), 300 );
				}
				if ( false !== strpos( $q['response_type'], 'id_token' ) ) {
					$out['id_token'] = flxlg_fake_token( $p, $who, $q );
				}
				if ( 'apple' === $p ) {
					$out['user'] = wp_json_encode( array( 'name' => array( 'firstName' => $who['first'], 'lastName' => $who['last'] ), 'email' => $who['email'] ) );
				}
			}
			echo '<form method="' . ( $post ? 'post' : 'get' ) . '" action="' . esc_url( $q['redirect_uri'] ) . '">';
			foreach ( $out as $n => $v ) {
				echo '<input type="hidden" name="' . esc_attr( $n ) . '" value="' . esc_attr( $v ) . '">';
			}
			echo '<button id="' . esc_attr( $k ) . '">' . esc_html( $who['email'] ?? 'İptal' ) . '</button></form>';
		}
		exit;
	}
);
