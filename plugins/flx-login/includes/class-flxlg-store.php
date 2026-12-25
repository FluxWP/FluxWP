<?php
/**
 * Kısa ömürlü, tek kullanımlık kayıtlar (giriş isteği, yarım kalan giriş, e-posta kodu) ve bunları tarayıcıya bağlayan
 * çerez. Kayıtta belirtecin kendisi değil özeti anahtar olur.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Store {

	const COOKIE = 'flxlg_b';

	/** @param array<string,mixed> $data Veri. */
	public static function put( string $kind, string $token, array $data, int $ttl ): void {
		$data['until'] = time() + $ttl;
		set_transient( self::key( $kind, $token ), $data, $ttl );
	}

	/** @return array<string,mixed>|null */
	public static function peek( string $kind, string $token ): ?array {
		$d = '' === $token ? null : get_transient( self::key( $kind, $token ) );
		return is_array( $d ) && (int) ( $d['until'] ?? 0 ) > time() ? $d : null;
	}

	/**
	 * Kaydı alır ve siler. Aynı anda gelen iki istekten yalnız kaydı gerçekten silen alır.
	 *
	 * @return array<string,mixed>|null
	 */
	public static function take( string $kind, string $token ): ?array {
		$d = self::peek( $kind, $token );
		return $d && delete_transient( self::key( $kind, $token ) ) ? $d : null;
	}

	private static function key( string $kind, string $token ): string {
		return 'flxlg_' . $kind . '_' . substr( hash( 'sha256', $token ), 0, 48 );
	}

	public static function token( int $bytes = 24 ): string {
		return bin2hex( random_bytes( $bytes ) );
	}

	/**
	 * Bu tarayıcının gizli kimliği. SameSite=Lax: başka siteden gelen form gönderiminde taşınmaz.
	 *
	 * @param bool $create Yoksa oluştur (başlıklar gitmeden çağrılmalı).
	 */
	public static function browser( bool $create = false ): string {
		$v = isset( $_COOKIE[ self::COOKIE ] ) && is_string( $_COOKIE[ self::COOKIE ] ) ? $_COOKIE[ self::COOKIE ] : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		if ( preg_match( '/^[a-f0-9]{64}$/D', $v ) ) {
			return $v;
		}
		if ( ! $create || headers_sent() ) {
			return '';
		}
		$v = self::token( 32 );
		setcookie(
			self::COOKIE,
			$v,
			array(
				'expires'  => 0,
				'path'     => defined( 'COOKIEPATH' ) && COOKIEPATH ? COOKIEPATH : '/',
				'domain'   => defined( 'COOKIE_DOMAIN' ) && COOKIE_DOMAIN ? COOKIE_DOMAIN : '',
				'secure'   => is_ssl(),
				'httponly' => true,
				'samesite' => 'Lax',
			)
		);
		$_COOKIE[ self::COOKIE ] = $v;
		return $v;
	}

	/** @param array<string,mixed> $data `browser` alanı taşıyan kayıt. */
	public static function same_browser( array $data ): bool {
		$b = self::browser();
		return '' !== $b && is_string( $data['browser'] ?? null ) && hash_equals( $data['browser'], hash( 'sha256', $b ) );
	}
}
