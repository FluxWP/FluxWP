<?php
/**
 * E-posta koduyla giriş (tarayıcı). Kurallar Flux App'in kodlu girişiyle aynıdır: 6 hane, 10 dakika, 5 deneme;
 * deneme sayacı adrese bağlıdır ve yeni kod istemek sıfırlamaz; yanıt hesabın olup olmadığını söylemez; yönetim
 * yetkisi olan hesaplar varsayılan olarak kodla giremez. Kod ayrıca isteyen tarayıcıya bağlıdır.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Code {

	const TTL   = 600;
	const TRIES = 5;

	public static function on(): bool {
		return (bool) flxlg_settings( 'code_on' );
	}

	/** Bu hesap kodla girebilir mi. */
	private static function allowed( WP_User $user ): bool {
		$ok = flxlg_settings( 'code_staff' ) || ! FLXLG_Accounts::manages( $user );
		return (bool) apply_filters( 'flxlg_code_allowed', $ok, $user );
	}

	private static function key( string $email ): string {
		return FLXLG_Store::browser() . '|' . $email;
	}

	private static function hash( string $email, string $code ): string {
		return hash_hmac( 'sha256', $code . '|' . self::key( $email ), wp_salt( 'auth' ) );
	}

	private static function rate_error(): WP_Error {
		return flxlg_error( 'rate', __( 'Çok fazla deneme oldu. Biraz sonra yeniden deneyin.', 'flx-login' ), 429 );
	}

	/**
	 * Kod gönderir. Hesap olsun olmasın aynı sonucu döndürür.
	 *
	 * @return true|WP_Error
	 */
	public static function start( string $email ) {
		$email = strtolower( trim( $email ) );
		if ( ! self::on() ) {
			return flxlg_error( 'code_off', __( 'Kodla giriş kapalı.', 'flx-login' ), 403 );
		}
		if ( ! is_email( $email ) ) {
			return flxlg_error( 'email', __( 'Geçerli bir e-posta adresi yazın.', 'flx-login' ) );
		}
		$ok = apply_filters( 'flx_captcha_verify', true, 'flxlg_code' );
		if ( is_wp_error( $ok ) ) {
			return $ok;
		}
		if ( ! flxlg_rate( 'code_ip', 6, self::TTL ) || ! flxlg_rate( 'code_to|' . $email, 3, self::TTL, false ) ) {
			return self::rate_error();
		}
		FLXLG_Store::browser( true );
		$user  = get_user_by( 'email', $email );
		$known = $user instanceof WP_User;
		if ( $known ? self::allowed( $user ) : FLXLG_Accounts::can_register( 'email', self::claims( $email ) ) ) {
			$code = str_pad( (string) random_int( 0, 999999 ), 6, '0', STR_PAD_LEFT );
			FLXLG_Store::put( 'cd', self::key( $email ), array( 'hash' => self::hash( $email, $code ) ), self::TTL );
			FLXLG_Mail::code( $email, $code );
		}
		return true;
	}

	/**
	 * Kodu denetler.
	 *
	 * @return array<string,mixed>|WP_Error Doğrulanmış kimlik (claims).
	 */
	public static function verify( string $email, string $code ) {
		$email = strtolower( trim( $email ) );
		$code  = (string) preg_replace( '/\D/', '', $code );
		$bad   = flxlg_error( 'code', __( 'Kod yanlış ya da süresi doldu.', 'flx-login' ) );
		if ( ! self::on() || '' === FLXLG_Store::browser() || ! flxlg_rate( 'code_verify', 20, self::TTL ) ) {
			return $bad;
		}
		$d = FLXLG_Store::peek( 'cd', self::key( $email ) );
		if ( ! $d ) {
			return $bad;
		}
		if ( ! flxlg_rate( 'code_try|' . $email, self::TRIES, self::TTL, false ) ) {
			return self::rate_error();
		}
		if ( ! hash_equals( (string) $d['hash'], self::hash( $email, $code ) ) || ! FLXLG_Store::take( 'cd', self::key( $email ) ) ) {
			return $bad;
		}
		$user = get_user_by( 'email', $email );
		return $user instanceof WP_User && ! self::allowed( $user ) ? $bad : self::claims( $email );
	}

	/** @return array<string,mixed> */
	private static function claims( string $email ): array {
		return array(
			'sub'            => '',
			'email'          => $email,
			'email_verified' => true,
			'authoritative'  => true,
			'private_relay'  => false,
			'first'          => '',
			'last'           => '',
		);
	}
}
