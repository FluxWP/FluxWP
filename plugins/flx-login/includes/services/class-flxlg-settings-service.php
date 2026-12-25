<?php
/**
 * Ayar ekranının okuduğu ve yazdığı tek yer. GraphQL bunu çağırır; yetki denetimi çağıranındır (manage_options).
 *
 * Gizli değerler yalnız yazılır: okurken "kayıtlı mı" ve "wp-config.php'den mi" döner. Güncellemenin bir parçası bile
 * geçersizse hiçbir şey yazılmaz.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type FlxlgTestRow array{ok: bool, message: string}
 * @phpstan-type FlxlgTest array{time: int, ok: bool, rows: list<FlxlgTestRow>}
 * @phpstan-type FlxlgProblem array{time: int, message: string}
 * @phpstan-type FlxlgProvider array{id: string, on: bool, client_id: string, audiences: list<string>, redirect_uri: string, flow: string, secret_set: bool, secret_locked: bool, links: int, problem: FlxlgProblem|null, last_test: FlxlgTest|null}
 * @phpstan-type FlxlgView array{google: FlxlgProvider, apple: FlxlgProvider, apple_team_id: string, apple_key_id: string, code_on: bool, code_staff: bool, register: string, consent: bool, on_wp_login: bool, on_woocommerce: bool, delete_data: bool, site_registers: bool, woocommerce: bool, site_kit_google: bool}
 */
final class FLXLG_Settings_Service {

	/** GraphQL girdi alanı => ayar anahtarı. */
	private const BOOLS = array(
		'googleOn'      => 'google_on',
		'appleOn'       => 'apple_on',
		'codeOn'        => 'code_on',
		'codeStaff'     => 'code_staff',
		'consent'       => 'consent',
		'onWpLogin'     => 'on_wp_login',
		'onWoocommerce' => 'on_woocommerce',
		'deleteData'    => 'delete_data',
	);

	/**
	 * @return FlxlgView
	 */
	public static function view(): array {
		$s = self::opts();
		return array(
			'google'          => self::provider( 'google' ),
			'apple'           => self::provider( 'apple' ),
			'apple_team_id'   => self::str( $s['apple_team_id'] ),
			'apple_key_id'    => self::str( $s['apple_key_id'] ),
			'code_on'         => (bool) $s['code_on'],
			'code_staff'      => (bool) $s['code_staff'],
			'register'        => self::str( in_array( $s['register'], array( 'always', 'never' ), true ) ? $s['register'] : 'site' ),
			'consent'         => (bool) $s['consent'],
			'on_wp_login'     => (bool) $s['on_wp_login'],
			'on_woocommerce'  => (bool) $s['on_woocommerce'],
			'delete_data'     => (bool) $s['delete_data'],
			'site_registers'  => get_option( 'users_can_register' ) || ( class_exists( 'WooCommerce' ) && 'yes' === get_option( 'woocommerce_enable_myaccount_registration' ) ),
			'woocommerce'     => class_exists( 'WooCommerce' ),
			'site_kit_google' => flxlg_sitekit_google(),
		);
	}

	/**
	 * @param string $id google | apple.
	 * @return FlxlgProvider
	 */
	public static function provider( string $id ): array {
		$s    = self::opts();
		$i    = flxlg_provider( $id );
		$name = 'google' === $id ? 'google_secret' : 'apple_p8';
		$last = flxlg_status( $id );
		$test = flxlg_status( 'test_' . $id );
		$aud  = array();
		foreach ( flxlg_lines( self::str( $s[ $id . '_audiences' ] ) ) as $a ) {
			$aud[] = self::str( $a );
		}
		return array(
			'id'            => $id,
			'on'            => (bool) $s[ $id . '_on' ],
			'client_id'     => self::str( $s[ $id . '_client_id' ] ),
			'audiences'     => $aud,
			'redirect_uri'  => self::str( $i['redirect_uri'] ?? '' ),
			'flow'          => 'code' === ( $i['flow'] ?? '' ) ? 'code' : 'id_token',
			'secret_set'    => '' !== flxlg_secret( $name ),
			'secret_locked' => flxlg_secret_locked( $name ),
			'links'         => FLXLG_Identities::count( $id ),
			'problem'       => is_array( $last ) ? array(
				'time'    => self::int( $last['time'] ?? 0 ),
				'message' => self::problem_text( $id, self::str( $last['code'] ?? '' ), self::str( $last['why'] ?? '' ) ),
			) : null,
			'last_test'     => is_array( $test ) ? self::test_row( $test ) : null,
		);
	}

	/**
	 * Son sorunun açıklaması.
	 *
	 * @param string $provider google | apple.
	 * @param string $code     keys | exchange | audience | signature | issuer | token.
	 * @param string $why      Teknik ayrıntı (kişi bilgisi içermez).
	 */
	public static function problem_text( string $provider, string $code, string $why ): string {
		$name = flxlg_label( $provider );
		if ( 'keys' === $code ) {
			/* translators: 1: Google / Apple, 2: technical detail */
			return sprintf( __( '%1$s imza anahtarlarına ulaşılamadı (%2$s).', 'flx-login' ), $name, $why );
		}
		if ( 'exchange' === $code ) {
			/* translators: 1: Google / Apple, 2: technical detail */
			return sprintf( __( '%1$s giriş kodunu kabul etmedi (%2$s).', 'flx-login' ), $name, $why );
		}
		if ( 'audience' === $code ) {
			/* translators: %s: Google / Apple */
			return sprintf( __( '%s kimliği başka bir istemci için verilmişti.', 'flx-login' ), $name );
		}
		/* translators: %s: Google / Apple */
		return sprintf( __( '%s kimliği doğrulanamadı.', 'flx-login' ), $name );
	}

	/**
	 * Ayarları tek seferde değiştirir. Verilmeyen alan olduğu gibi kalır; gizli alan boşsa saklı değer kalır,
	 * `__clear__` siler.
	 *
	 * @param array<string,mixed> $in GraphQL girdisi.
	 * @return FlxlgView|WP_Error
	 */
	public static function update( array $in ) {
		$s = self::opts();
		foreach ( self::BOOLS as $field => $key ) {
			if ( isset( $in[ $field ] ) ) {
				$s[ $key ] = (int) (bool) $in[ $field ];
			}
		}
		$rules = array(
			'googleClientId' => array( 'google_client_id', '/^([0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com)?$/D', __( 'Google istemci kimliği "…apps.googleusercontent.com" ile biter.', 'flx-login' ) ),
			'appleClientId'  => array( 'apple_client_id', '/^[A-Za-z0-9.-]{0,150}$/D', __( 'Services ID yalnız harf, rakam, nokta ve tire içerir (ör. com.ornek.web).', 'flx-login' ) ),
			'appleTeamId'    => array( 'apple_team_id', '/^([A-Z0-9]{10})?$/D', __( 'Takım kimliği 10 karakterdir.', 'flx-login' ) ),
			'appleKeyId'     => array( 'apple_key_id', '/^([A-Z0-9]{10})?$/D', __( 'Anahtar kimliği 10 karakterdir.', 'flx-login' ) ),
		);
		foreach ( $rules as $field => $r ) {
			if ( isset( $in[ $field ] ) ) {
				$v = trim( self::str( $in[ $field ] ) );
				if ( 1 !== preg_match( $r[1], $v ) ) {
					return self::invalid( $field, $r[2] );
				}
				$s[ $r[0] ] = $v;
			}
		}
		foreach ( array( 'googleAudiences' => 'google_audiences', 'appleAudiences' => 'apple_audiences' ) as $field => $key ) {
			if ( isset( $in[ $field ] ) && is_array( $in[ $field ] ) ) {
				$list = array();
				foreach ( $in[ $field ] as $v ) {
					$v = trim( self::str( $v ) );
					if ( '' === $v ) {
						continue;
					}
					if ( 1 !== preg_match( '/^[A-Za-z0-9._-]{3,200}$/D', $v ) ) {
						return self::invalid( $field, __( 'Uygulama kimliği yalnız harf, rakam, nokta, tire ve alt çizgi içerir.', 'flx-login' ) );
					}
					$list[] = $v;
				}
				$s[ $key ] = implode( "\n", array_unique( $list ) );
			}
		}
		if ( isset( $in['register'] ) ) {
			$v = self::str( $in['register'] );
			if ( ! in_array( $v, array( 'site', 'always', 'never' ), true ) ) {
				return self::invalid( 'register', __( 'Yeni hesap seçeneğini seçin.', 'flx-login' ) );
			}
			$s['register'] = $v;
		}
		if ( $s['google_on'] && '' === $s['google_client_id'] ) {
			return self::invalid( 'googleClientId', __( 'Google ile girişi açmak için istemci kimliği gerekir.', 'flx-login' ) );
		}
		if ( $s['apple_on'] && '' === $s['apple_client_id'] ) {
			return self::invalid( 'appleClientId', __( 'Apple ile girişi açmak için Services ID gerekir.', 'flx-login' ) );
		}
		$secrets = array();
		foreach ( array( 'googleSecret' => 'google_secret', 'appleP8' => 'apple_p8' ) as $field => $name ) {
			$v = trim( self::str( $in[ $field ] ?? '' ) );
			if ( '' === $v || flxlg_secret_locked( $name ) ) {
				continue;
			}
			if ( '__clear__' !== $v && 'apple_p8' === $name && '' === FLXLG_Jwt::sign_es256( array(), array(), $v ) ) {
				return self::invalid( $field, __( '.p8 anahtarı okunamadı. Apple\'dan indirilen dosyanın içeriğini "BEGIN PRIVATE KEY" satırlarıyla birlikte yapıştırın.', 'flx-login' ) );
			}
			if ( '__clear__' !== $v && 'google_secret' === $name && 1 !== preg_match( '/^[\x21-\x7E]{10,200}$/D', $v ) ) {
				return self::invalid( $field, __( 'Gizli anahtar geçersiz görünüyor. Google konsolundan olduğu gibi kopyalayın.', 'flx-login' ) );
			}
			$secrets[ $name ] = '__clear__' === $v ? '' : $v;
		}

		foreach ( $secrets as $name => $v ) {
			if ( ! flxlg_secret_set( $name, $v ) ) {
				return self::invalid( 'google_secret' === $name ? 'googleSecret' : 'appleP8', __( 'Gizli değer şifrelenemedi; kaydedilmedi. Sunucuda PHP sodium eklentisini denetleyin.', 'flx-login' ) );
			}
		}
		update_option( 'flxlg_settings', $s, true );
		return self::view();
	}

	/**
	 * Kayıtlı ayarları sağlayıcıyla dener. Dış istek yalnız burada, yönetici düğmeye basınca yapılır.
	 *
	 * @param string $id google | apple.
	 * @return FlxlgTest|WP_Error
	 */
	public static function test( string $id ) {
		if ( ! FLXLG_Providers::known( $id ) ) {
			return self::invalid( 'provider', __( 'Bu giriş yöntemi tanınmıyor.', 'flx-login' ) );
		}
		$rows = FLXLG_Providers::test( $id, true );
		$ok   = ! in_array( false, array_column( $rows, 'ok' ), true );
		$log  = array(
			'time' => time(),
			'ok'   => $ok,
			'rows' => $rows,
		);
		flxlg_status( 'test_' . $id, $log );
		if ( $ok ) {
			flxlg_status( $id, false );
		}
		return self::test_row( $log );
	}

	/**
	 * @param array<mixed,mixed> $t Kayıtlı test.
	 * @return FlxlgTest
	 */
	private static function test_row( array $t ): array {
		$rows = array();
		foreach ( is_array( $t['rows'] ?? null ) ? $t['rows'] : array() as $r ) {
			if ( is_array( $r ) ) {
				$rows[] = array(
					'ok'      => ! empty( $r['ok'] ),
					'message' => self::str( $r['message'] ?? '' ),
				);
			}
		}
		return array(
			'time' => self::int( $t['time'] ?? 0 ),
			'ok'   => ! empty( $t['ok'] ),
			'rows' => $rows,
		);
	}

	/**
	 * Varsayılanlarla tamamlanmış ayarlar.
	 *
	 * @return array<string,mixed>
	 */
	private static function opts(): array {
		$s   = flxlg_settings();
		$out = flxlg_defaults();
		foreach ( is_array( $s ) ? $s : array() as $k => $v ) {
			$out[ (string) $k ] = $v;
		}
		return $out;
	}

	private static function invalid( string $field, string $message ): WP_Error {
		return new WP_Error(
			'flxlg_invalid',
			$message,
			array(
				'graphql_code' => 'INVALID_INPUT',
				'field'        => $field,
			)
		);
	}

	/**
	 * @param mixed $v Değer.
	 */
	private static function str( $v ): string {
		return is_scalar( $v ) ? (string) $v : '';
	}

	/**
	 * @param mixed $v Değer.
	 */
	private static function int( $v ): int {
		return is_numeric( $v ) ? (int) $v : 0;
	}
}
