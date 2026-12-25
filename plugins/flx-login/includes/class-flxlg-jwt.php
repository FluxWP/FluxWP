<?php
/**
 * JWT'nin bu eklentiye gereken iki parçası: RS256 imza doğrulama (Google, Apple) ve ES256 imzalama (Apple istemci
 * parolası). Algoritma belirteçten seçilmez: doğrulama yalnız RS256'dır.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Jwt {

	const MAX = 8192;

	/**
	 * base64url; dolgu, boşluk ya da başka karakter kabul edilmez.
	 *
	 * @return string '' = geçersiz.
	 */
	public static function decode( string $s ): string {
		if ( '' === $s || ! preg_match( '/^[A-Za-z0-9_-]+$/D', $s ) ) {
			return '';
		}
		$raw = base64_decode( strtr( $s, '-_', '+/' ) . str_repeat( '=', ( 4 - strlen( $s ) % 4 ) % 4 ), true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
		return false === $raw ? '' : $raw;
	}

	public static function encode( string $raw ): string {
		return rtrim( strtr( base64_encode( $raw ), '+/', '-_' ), '=' ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode
	}

	/**
	 * Belirteci parçalarına ayırır; imzaya bakmaz.
	 *
	 * @return array{header:array<string,mixed>,claims:array<string,mixed>,signature:string,signed:string}|null
	 */
	public static function parse( string $jwt ): ?array {
		if ( strlen( $jwt ) > self::MAX ) {
			return null;
		}
		$p = explode( '.', $jwt );
		if ( 3 !== count( $p ) ) {
			return null;
		}
		$header = json_decode( self::decode( $p[0] ), true, 4 );
		$claims = json_decode( self::decode( $p[1] ), true, 8 );
		$sig    = self::decode( $p[2] );
		if ( ! is_array( $header ) || ! is_array( $claims ) || '' === $sig ) {
			return null;
		}
		return array(
			'header'    => $header,
			'claims'    => $claims,
			'signature' => $sig,
			'signed'    => $p[0] . '.' . $p[1],
		);
	}

	/**
	 * RS256 imzası bu anahtarla atılmış mı.
	 *
	 * @param array<string,mixed> $jwk Ortak anahtar (n, e).
	 */
	public static function verify_rs256( string $signed, string $signature, array $jwk ): bool {
		$pem = self::rsa_pem( $jwk );
		if ( '' === $pem ) {
			return false;
		}
		$key = openssl_pkey_get_public( $pem );
		if ( false === $key ) {
			return false;
		}
		$d = openssl_pkey_get_details( $key );
		if ( ! is_array( $d ) || OPENSSL_KEYTYPE_RSA !== $d['type'] || $d['bits'] < 2048 ) {
			return false;
		}
		return 1 === openssl_verify( $signed, $signature, $key, OPENSSL_ALGO_SHA256 );
	}

	/**
	 * RSA ortak anahtarı (JWK) → PEM (SubjectPublicKeyInfo).
	 *
	 * @param array<string,mixed> $jwk Anahtar.
	 */
	public static function rsa_pem( array $jwk ): string {
		$n = is_string( $jwk['n'] ?? null ) ? self::decode( $jwk['n'] ) : '';
		$e = is_string( $jwk['e'] ?? null ) ? self::decode( $jwk['e'] ) : '';
		if ( '' === $n || '' === $e ) {
			return '';
		}
		$rsa = self::der( 0x30, self::der_int( $n ) . self::der_int( $e ) );
		$alg = self::der( 0x30, "\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00" ); // rsaEncryption, NULL.
		$spk = self::der( 0x30, $alg . self::der( 0x03, "\x00" . $rsa ) );
		return "-----BEGIN PUBLIC KEY-----\n" . chunk_split( base64_encode( $spk ), 64, "\n" ) . "-----END PUBLIC KEY-----\n"; // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode
	}

	/**
	 * ES256 ile imzalar (Apple istemci parolası).
	 *
	 * @param array<string,mixed> $header Başlık (alg eklenir).
	 * @param array<string,mixed> $claims İçerik.
	 * @param string              $pem    P-256 özel anahtar (.p8).
	 * @return string '' = anahtar geçersiz.
	 */
	public static function sign_es256( array $header, array $claims, string $pem ): string {
		$key = '' === $pem ? false : openssl_pkey_get_private( $pem );
		if ( false === $key ) {
			while ( openssl_error_string() ) {
				continue; // Kuyruk başka eklentinin hatası gibi görünmesin.
			}
			return '';
		}
		$d = openssl_pkey_get_details( $key );
		if ( ! is_array( $d ) || OPENSSL_KEYTYPE_EC !== $d['type'] || 256 !== $d['bits'] ) {
			return '';
		}
		$input = self::encode( (string) wp_json_encode( array( 'alg' => 'ES256' ) + $header ) ) . '.' . self::encode( (string) wp_json_encode( $claims ) );
		$der   = '';
		if ( ! openssl_sign( $input, $der, $key, OPENSSL_ALGO_SHA256 ) ) {
			return '';
		}
		// DER: 30 len 02 rlen r 02 slen s → 32 + 32 bayt.
		$rl = ord( $der[3] );
		$r  = substr( $der, 4, $rl );
		$s  = substr( $der, 6 + $rl, ord( $der[5 + $rl] ) );
		$fx = static function ( string $x ): string {
			return str_pad( ltrim( $x, "\x00" ), 32, "\x00", STR_PAD_LEFT );
		};
		return $input . '.' . self::encode( $fx( $r ) . $fx( $s ) );
	}

	private static function der( int $tag, string $body ): string {
		$n   = strlen( $body );
		$len = $n < 128 ? chr( $n ) : '';
		if ( '' === $len ) {
			$b   = ltrim( pack( 'N', $n ), "\x00" );
			$len = chr( 0x80 | strlen( $b ) ) . $b;
		}
		return chr( $tag ) . $len . $body;
	}

	private static function der_int( string $raw ): string {
		$raw = ltrim( $raw, "\x00" );
		return self::der( 0x02, '' === $raw || ord( $raw[0] ) > 127 ? "\x00" . $raw : $raw );
	}
}
