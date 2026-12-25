<?php
/**
 * Sağlayıcının imza anahtarları (JWKS), önbellekli. Sağlayıcıya ulaşılamazsa son bilinen anahtarlar en çok 7 gün
 * kullanılır; hiç anahtar yoksa giriş "şu an olmuyor" der, doğrulamasız geçmez.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Keys {

	const FRESH = HOUR_IN_SECONDS;
	const STALE = WEEK_IN_SECONDS;

	/**
	 * Belirteç başlığındaki kid'e ait RS256 anahtarı.
	 *
	 * @return array<string,mixed>|WP_Error
	 */
	public static function find( string $provider, string $kid ) {
		$c   = self::cached( $provider );
		$age = time() - $c['at'];
		$key = self::pick( $c['keys'], $kid );
		if ( $key && $age < self::FRESH ) {
			return $key;
		}
		// Bilinmeyen kid (anahtar değişti) ya da eskimiş önbellek: en çok dakikada bir sor.
		if ( ! $c['keys'] || time() - $c['tried'] >= MINUTE_IN_SECONDS ) {
			$new = self::fetch( $provider );
			if ( ! is_wp_error( $new ) ) {
				$key = self::pick( $new, $kid );
				return $key ? $key : flxlg_error( 'signature', __( 'Kimlik doğrulanamadı. Yeniden deneyin.', 'flx-login' ), 401 );
			}
		}
		if ( $key && $age < self::STALE ) {
			return $key;
		}
		return ! $c['keys'] || $age >= self::STALE
			? flxlg_error( 'unavailable', sprintf( /* translators: %s: Google / Apple */ __( '%s şu an yanıt vermiyor. Biraz sonra yeniden deneyin.', 'flx-login' ), flxlg_label( $provider ) ), 503 )
			: flxlg_error( 'signature', __( 'Kimlik doğrulanamadı. Yeniden deneyin.', 'flx-login' ), 401 );
	}

	/**
	 * Anahtarları sağlayıcıdan alıp saklar.
	 *
	 * @return list<array<string,mixed>>|WP_Error
	 */
	public static function fetch( string $provider ) {
		$c   = self::cached( $provider );
		$end = FLXLG_Providers::endpoints( $provider );
		$r   = wp_remote_get(
			$end['jwks'],
			array(
				'timeout'     => 6,
				'redirection' => 0,
			)
		);
		$why  = is_wp_error( $r ) ? $r->get_error_message() : 'HTTP ' . wp_remote_retrieve_response_code( $r );
		$body = is_wp_error( $r ) || 200 !== (int) wp_remote_retrieve_response_code( $r ) ? null : json_decode( wp_remote_retrieve_body( $r ), true, 6 );
		$keys = array();
		foreach ( is_array( $body ) && is_array( $body['keys'] ?? null ) ? $body['keys'] : array() as $k ) {
			if ( is_array( $k ) && 'RSA' === ( $k['kty'] ?? '' ) && 'RS256' === ( $k['alg'] ?? 'RS256' ) && 'sig' === ( $k['use'] ?? 'sig' ) && is_string( $k['kid'] ?? null ) && is_string( $k['n'] ?? null ) && is_string( $k['e'] ?? null ) ) {
				$keys[] = array(
					'kid' => $k['kid'],
					'n'   => $k['n'],
					'e'   => $k['e'],
				);
			}
		}
		if ( ! $keys ) {
			self::store( $provider, $c['keys'], $c['at'] );
			flxlg_status(
				$provider,
				array(
					'time' => time(),
					'code' => 'keys',
					'why'  => sanitize_text_field( substr( $why, 0, 160 ) ),
				)
			);
			return flxlg_error( 'unavailable', sprintf( /* translators: %s: Google / Apple */ __( '%s şu an yanıt vermiyor. Biraz sonra yeniden deneyin.', 'flx-login' ), flxlg_label( $provider ) ), 503 );
		}
		self::store( $provider, $keys, time() );
		$last = flxlg_status( $provider );
		if ( is_array( $last ) && 'keys' === ( $last['code'] ?? '' ) ) {
			flxlg_status( $provider, false );
		}
		return $keys;
	}

	/**
	 * @param array<int,array<string,mixed>> $keys Anahtarlar.
	 * @return array<string,mixed>|null
	 */
	private static function pick( array $keys, string $kid ): ?array {
		foreach ( $keys as $k ) {
			if ( ( $k['kid'] ?? '' ) === $kid ) {
				return $k;
			}
		}
		return null;
	}

	/** @return array{keys:array<int,array<string,mixed>>,at:int,tried:int} */
	private static function cached( string $provider ): array {
		$c = get_option( 'flxlg_jwks_' . $provider, array() );
		$c = is_array( $c ) ? $c : array();
		return array(
			'keys'  => is_array( $c['keys'] ?? null ) ? $c['keys'] : array(),
			'at'    => (int) ( $c['at'] ?? 0 ),
			'tried' => (int) ( $c['tried'] ?? 0 ),
		);
	}

	/** @param array<int,array<string,mixed>> $keys Anahtarlar. */
	private static function store( string $provider, array $keys, int $at ): void {
		update_option(
			'flxlg_jwks_' . $provider,
			array(
				'keys'  => $keys,
				'at'    => $at,
				'tried' => time(),
			),
			false
		);
	}
}
