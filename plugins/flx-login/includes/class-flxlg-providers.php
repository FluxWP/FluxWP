<?php
/**
 * Google ve Apple: adresler, giriş bağlantısı, kimlik belirtecinin denetimi, kod değişimi ve izin iptali.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Providers {

	const ALL = array( 'google', 'apple' );

	/** Belirteç en çok bu kadar önce verilmiş olabilir. */
	const MAX_AGE = 600;

	/** Saat farkı payı. */
	const SKEW = 60;

	public static function known( string $provider ): bool {
		return in_array( $provider, self::ALL, true );
	}

	/**
	 * Sağlayıcının adresleri. Filtre `flxlg_endpoints` yalnız test içindir (yerel sahte sağlayıcı).
	 *
	 * @return array{issuers:list<string>,authorize:string,token:string,jwks:string,revoke:string,audience:string}
	 */
	public static function endpoints( string $provider ): array {
		$e = 'apple' === $provider
			? array(
				'issuers'   => array( 'https://appleid.apple.com' ),
				'authorize' => 'https://appleid.apple.com/auth/authorize',
				'token'     => 'https://appleid.apple.com/auth/token',
				'jwks'      => 'https://appleid.apple.com/auth/keys',
				'revoke'    => 'https://appleid.apple.com/auth/revoke',
				'audience'  => 'https://appleid.apple.com',
			)
			: array(
				'issuers'   => array( 'https://accounts.google.com', 'accounts.google.com' ),
				'authorize' => 'https://accounts.google.com/o/oauth2/v2/auth',
				'token'     => 'https://oauth2.googleapis.com/token',
				'jwks'      => 'https://www.googleapis.com/oauth2/v3/certs',
				'revoke'    => 'https://oauth2.googleapis.com/revoke',
				'audience'  => '',
			);
		return (array) apply_filters( 'flxlg_endpoints', $e, $provider ) + $e;
	}

	/** @return array<string,mixed> */
	public static function info( string $provider ): array {
		if ( ! self::known( $provider ) ) {
			return array();
		}
		$s   = flxlg_settings();
		$cid = trim( (string) $s[ $provider . '_client_id' ] );
		$sec = 'google' === $provider ? '' !== flxlg_secret( 'google_secret' ) : self::apple_key_ready();
		return array(
			'id'           => $provider,
			'label'        => flxlg_label( $provider ),
			'enabled'      => ! empty( $s[ $provider . '_on' ] ) && '' !== $cid,
			'configured'   => '' !== $cid,
			'client_id'    => $cid,
			'audiences'    => self::audiences( $provider ),
			'redirect_uri' => self::redirect_uri( $provider ),
			'flow'         => 'google' === $provider && $sec ? 'code' : 'id_token',
			'has_secret'   => $sec,
		);
	}

	/** Apple'dan kod değişimi ve iptal için gereken üçlü (takım, anahtar kimliği, .p8) tamam mı. */
	public static function apple_key_ready(): bool {
		return '' !== trim( (string) flxlg_settings( 'apple_team_id' ) ) && '' !== trim( (string) flxlg_settings( 'apple_key_id' ) ) && '' !== flxlg_secret( 'apple_p8' );
	}

	/** Sağlayıcı konsoluna yazılan dönüş adresi. */
	public static function redirect_uri( string $provider ): string {
		/**
		 * Dönüş adresi. Başka bir adres verilirse o adrese gelen, bu eklentinin başlattığı istekler yine burada karşılanır
		 * (state `flxlg-` ile başlar); öbür istekler sitenin kendi sayfasına kalır.
		 *
		 * @param string $uri      Adres.
		 * @param string $provider google | apple.
		 */
		return (string) apply_filters( 'flxlg_redirect_uri', flxlg_url( $provider ), $provider );
	}

	/**
	 * Kabul edilen istemci kimlikleri: web istemcisi + uygulamalar.
	 *
	 * @return list<string>
	 */
	public static function audiences( string $provider ): array {
		$s    = flxlg_settings();
		$list = array_merge( array( trim( (string) $s[ $provider . '_client_id' ] ) ), flxlg_lines( $s[ $provider . '_audiences' ] ) );
		/**
		 * @param string[] $list     İstemci kimlikleri.
		 * @param string   $provider google | apple.
		 */
		$list = (array) apply_filters( 'flxlg_audiences', $list, $provider );
		return array_values( array_unique( array_filter( array_map( 'strval', $list ) ) ) );
	}

	/**
	 * @param array<string,mixed> $args flxlg_authorize_url().
	 * @return string|WP_Error
	 */
	public static function authorize_url( string $provider, array $args ) {
		$i = self::info( $provider );
		if ( ! $i ) {
			return flxlg_error( 'provider', __( 'Bu giriş yöntemi tanınmıyor.', 'flx-login' ), 404 );
		}
		$client = (string) ( $args['client_id'] ?? $i['client_id'] );
		$state  = (string) ( $args['state'] ?? '' );
		$nonce  = (string) ( $args['nonce'] ?? '' );
		if ( '' === $client ) {
			return flxlg_error( 'not_configured', __( 'Bu giriş yöntemi henüz ayarlanmadı.', 'flx-login' ), 503 );
		}
		if ( strlen( $state ) < 16 || strlen( $nonce ) < 16 ) {
			return flxlg_error( 'state', __( 'Giriş isteği eksik.', 'flx-login' ) );
		}
		$apple = 'apple' === $provider;
		$type  = (string) ( $args['response_type'] ?? ( $apple ? 'code id_token' : ( 'code' === $i['flow'] ? 'code' : 'id_token' ) ) );
		$mode  = (string) ( $args['response_mode'] ?? ( 'code' === $type ? '' : 'form_post' ) );
		$q     = array(
			'client_id'     => $client,
			'redirect_uri'  => (string) ( $args['redirect_uri'] ?? $i['redirect_uri'] ),
			'response_type' => $type,
			'scope'         => (string) ( $args['scope'] ?? ( $apple ? 'name email' : 'openid email profile' ) ),
			'state'         => $state,
			'nonce'         => $nonce,
		);
		if ( '' !== $mode ) {
			$q['response_mode'] = $mode;
		}
		if ( ! $apple ) {
			$q['prompt'] = (string) ( $args['prompt'] ?? 'select_account' );
			if ( ! empty( $args['login_hint'] ) ) {
				$q['login_hint'] = (string) $args['login_hint'];
			}
			if ( ! empty( $args['code_challenge'] ) ) {
				$q['code_challenge']        = (string) $args['code_challenge'];
				$q['code_challenge_method'] = 'S256';
			}
		}
		$base = self::endpoints( $provider )['authorize'];
		return $base . ( false === strpos( $base, '?' ) ? '?' : '&' ) . http_build_query( $q, '', '&', PHP_QUERY_RFC3986 );
	}

	/**
	 * Kimlik belirteci. Bütün denetimler geçmeden hiçbir alan dönmez.
	 *
	 * @param array<string,mixed> $args flxlg_verify_id_token().
	 * @return array<string,mixed>|WP_Error
	 */
	public static function verify( string $provider, string $jwt, array $args ) {
		if ( ! self::known( $provider ) ) {
			return flxlg_error( 'provider', __( 'Bu giriş yöntemi tanınmıyor.', 'flx-login' ), 404 );
		}
		$bad = static function ( string $code ) {
			return flxlg_error( $code, __( 'Kimlik doğrulanamadı. Yeniden deneyin.', 'flx-login' ), 401 );
		};
		$allowed = array_values( array_filter( array_map( 'strval', (array) ( $args['audience'] ?? self::audiences( $provider ) ) ) ) );
		if ( ! $allowed ) {
			return flxlg_error( 'not_configured', __( 'Bu giriş yöntemi henüz ayarlanmadı.', 'flx-login' ), 503 );
		}
		$nonce = (string) ( $args['nonce'] ?? '' );
		if ( '' === $nonce ) {
			return $bad( 'nonce' ); // Nonce'suz doğrulama yok: çalınmış eski belirteç yeniden kullanılabilirdi.
		}
		$t = FLXLG_Jwt::parse( $jwt );
		if ( ! $t || 'RS256' !== ( $t['header']['alg'] ?? '' ) || ! is_string( $t['header']['kid'] ?? null ) || isset( $t['header']['crit'] ) ) {
			return $bad( 'token' );
		}
		$key = FLXLG_Keys::find( $provider, $t['header']['kid'] );
		if ( is_wp_error( $key ) ) {
			return $key;
		}
		if ( ! FLXLG_Jwt::verify_rs256( $t['signed'], $t['signature'], $key ) ) {
			return $bad( 'signature' );
		}

		$c   = $t['claims'];
		$now = (int) ( $args['now'] ?? time() );
		if ( ! in_array( $c['iss'] ?? null, self::endpoints( $provider )['issuers'], true ) ) {
			return $bad( 'issuer' );
		}
		if ( ! is_string( $c['aud'] ?? null ) || ! in_array( $c['aud'], $allowed, true ) ) {
			return $bad( 'audience' );
		}
		if ( isset( $c['azp'] ) && ! in_array( $c['azp'], $allowed, true ) ) {
			return $bad( 'audience' );
		}
		if ( ! is_int( $c['exp'] ?? null ) || $c['exp'] <= $now || ! is_int( $c['iat'] ?? null ) || $c['iat'] < $now - self::MAX_AGE || $c['iat'] > $now + self::SKEW ) {
			return $bad( 'expired' );
		}
		if ( ! is_string( $c['nonce'] ?? null ) || ! hash_equals( $nonce, $c['nonce'] ) ) {
			return $bad( 'nonce' );
		}
		if ( ! is_string( $c['sub'] ?? null ) || ! FLXLG_Identities::valid_sub( $provider, $c['sub'] ) ) {
			return $bad( 'subject' );
		}

		$email = is_string( $c['email'] ?? null ) && is_email( $c['email'] ) ? strtolower( $c['email'] ) : '';
		$yes   = static function ( $v ): bool {
			return true === $v || 'true' === $v; // Apple metin olarak da gönderir.
		};
		$sure  = '' !== $email && $yes( $c['email_verified'] ?? false );
		$names = array( $c['given_name'] ?? '', $c['family_name'] ?? '' );
		if ( 'apple' === $provider ) {
			$u     = $args['user'] ?? null; // Apple adı yalnız ilk girişte, belirtecin dışında gönderir: imzalı değildir.
			$u     = is_string( $u ) && strlen( $u ) < 2000 ? json_decode( $u, true, 4 ) : $u;
			$names = array( $u['name']['firstName'] ?? '', $u['name']['lastName'] ?? '' );
		}
		return array(
			'sub'            => $c['sub'],
			'email'          => $email,
			'email_verified' => $sure,
			// Adresin sahibi sağlayıcının kendisi mi: yalnız o zaman e-posta eşleşmesi hesabın sahibini kanıtlar.
			'authoritative'  => $sure && ( 'apple' === $provider || '@gmail.com' === substr( $email, -10 ) || ( is_string( $c['hd'] ?? null ) && '' !== trim( $c['hd'] ) ) ),
			'private_relay'  => $yes( $c['is_private_email'] ?? false ) || '@privaterelay.appleid.com' === substr( $email, -25 ),
			'first'          => self::name( $names[0] ),
			'last'           => self::name( $names[1] ),
		);
	}

	/**
	 * @param mixed $v Ad.
	 */
	public static function name( $v ): string {
		return is_string( $v ) && preg_match( '/^[^<>\p{C}]{1,80}$/uD', $v ) ? trim( $v ) : '';
	}

	/**
	 * Yetki kodunu belirteçlere çevirir.
	 *
	 * @param array<string,string> $a code, redirect_uri, verifier, client_id.
	 * @return array{id_token:string,refresh_token:string}|WP_Error
	 */
	public static function exchange( string $provider, array $a ) {
		$client = (string) ( $a['client_id'] ?? self::info( $provider )['client_id'] );
		$secret = self::client_secret( $provider, $client );
		if ( '' === $secret ) {
			return flxlg_error( 'not_configured', __( 'Bu giriş yöntemi henüz ayarlanmadı.', 'flx-login' ), 503 );
		}
		$body = array(
			'grant_type'    => 'authorization_code',
			'code'          => (string) $a['code'],
			'client_id'     => $client,
			'client_secret' => $secret,
		);
		if ( ! empty( $a['redirect_uri'] ) ) {
			$body['redirect_uri'] = $a['redirect_uri'];
		}
		if ( ! empty( $a['verifier'] ) ) {
			$body['code_verifier'] = $a['verifier'];
		}
		$r = self::post( self::endpoints( $provider )['token'], $body );
		if ( 200 !== $r['status'] ) {
			flxlg_status(
				$provider,
				array(
					'time' => time(),
					'code' => 'exchange',
					'why'  => $r['error'],
				)
			);
			return flxlg_error( 'unavailable', sprintf( /* translators: %s: Google / Apple */ __( '%s girişi tamamlanamadı. Yeniden deneyin.', 'flx-login' ), flxlg_label( $provider ) ), 502 );
		}
		return array(
			'id_token'      => is_string( $r['data']['id_token'] ?? null ) ? $r['data']['id_token'] : '',
			'refresh_token' => is_string( $r['data']['refresh_token'] ?? null ) ? $r['data']['refresh_token'] : '',
		);
	}

	/**
	 * Yenileme belirtecini sağlayıcıda geçersiz kılar.
	 *
	 * @return true|WP_Error
	 */
	public static function revoke( string $provider, string $token, string $client ) {
		$r = self::post(
			self::endpoints( $provider )['revoke'],
			array(
				'token'           => $token,
				'token_type_hint' => 'refresh_token',
				'client_id'       => $client,
				'client_secret'   => self::client_secret( $provider, $client ),
			)
		);
		return 200 === $r['status'] ? true : flxlg_error( 'revoke', sprintf( /* translators: %s: Google / Apple */ __( '%s izni geri alınamadı.', 'flx-login' ), flxlg_label( $provider ) ), 502 );
	}

	/** İstemci parolası: Google'da panelden, Apple'da .p8 ile imzalanan kısa ömürlü JWT. */
	private static function client_secret( string $provider, string $client ): string {
		if ( 'google' === $provider ) {
			return flxlg_secret( 'google_secret' );
		}
		if ( ! self::apple_key_ready() ) {
			return '';
		}
		$now = time();
		return FLXLG_Jwt::sign_es256(
			array( 'kid' => trim( (string) flxlg_settings( 'apple_key_id' ) ) ),
			array(
				'iss' => trim( (string) flxlg_settings( 'apple_team_id' ) ),
				'iat' => $now,
				'exp' => $now + 5 * MINUTE_IN_SECONDS,
				'aud' => self::endpoints( 'apple' )['audience'],
				'sub' => $client,
			),
			flxlg_secret( 'apple_p8' )
		);
	}

	/**
	 * @param array<string,string> $body Alanlar.
	 * @return array{status:int,data:array<string,mixed>,error:string}
	 */
	private static function post( string $url, array $body ): array {
		$r = wp_remote_post(
			$url,
			array(
				'timeout'     => 10,
				'redirection' => 0,
				'body'        => $body,
			)
		);
		if ( is_wp_error( $r ) ) {
			return array(
				'status' => 0,
				'data'   => array(),
				'error'  => sanitize_text_field( substr( $r->get_error_message(), 0, 160 ) ),
			);
		}
		$data = json_decode( wp_remote_retrieve_body( $r ), true, 6 );
		$data = is_array( $data ) ? $data : array();
		$code = (int) wp_remote_retrieve_response_code( $r );
		return array(
			'status' => $code,
			'data'   => $data,
			'error'  => sanitize_key( is_string( $data['error'] ?? null ) ? $data['error'] : 'http_' . $code ),
		);
	}

	/**
	 * Ayarları dener. $remote false ise hiçbir dış istek yapmaz.
	 *
	 * @return list<array{key:string,ok:bool,message:string}>
	 */
	public static function test( string $provider, bool $remote ): array {
		$i    = self::info( $provider );
		$rows = array();
		$add  = static function ( string $key, bool $ok, string $message ) use ( &$rows ): void {
			$rows[] = array(
				'key'     => $key,
				'ok'      => $ok,
				'message' => $message,
			);
		};
		$fmt = 'google' === $provider ? '/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/D' : '/^[A-Za-z0-9.-]+$/D';
		$add( 'client', (bool) preg_match( $fmt, (string) $i['client_id'] ), preg_match( $fmt, (string) $i['client_id'] ) ? __( 'İstemci kimliği doğru biçimde.', 'flx-login' ) : __( 'İstemci kimliği eksik ya da biçimi yanlış.', 'flx-login' ) );
		$uri  = (string) $i['redirect_uri'];
		$safe = 'https' === wp_parse_url( $uri, PHP_URL_SCHEME );
		$add( 'https', $safe, $safe ? __( 'Dönüş adresi HTTPS.', 'flx-login' ) : __( 'Dönüş adresi HTTPS değil; sağlayıcılar yalnız HTTPS kabul eder.', 'flx-login' ) );
		$half = 'apple' === $provider && ! $i['has_secret'] && ( '' !== flxlg_secret( 'apple_p8' ) || '' !== trim( (string) flxlg_settings( 'apple_key_id' ) ) );
		if ( $half ) {
			$add( 'key', false, __( 'Apple anahtarı için takım kimliği, anahtar kimliği ve .p8 dosyası birlikte gerekir.', 'flx-login' ) );
		} elseif ( 'apple' === $provider && $i['has_secret'] ) {
			$ok = '' !== self::client_secret( 'apple', (string) $i['client_id'] );
			$add( 'key', $ok, $ok ? __( '.p8 anahtarı okunuyor.', 'flx-login' ) : __( '.p8 anahtarı okunamadı. Apple\'dan indirilen dosyanın içeriğini olduğu gibi yapıştırın.', 'flx-login' ) );
		}
		if ( ! $remote ) {
			return $rows;
		}
		$keys = FLXLG_Keys::fetch( $provider );
		$add( 'jwks', ! is_wp_error( $keys ), is_wp_error( $keys ) ? $keys->get_error_message() : sprintf( /* translators: %s: Google / Apple */ __( '%s imza anahtarları alındı.', 'flx-login' ), $i['label'] ) );
		$secret = $i['has_secret'] ? self::client_secret( $provider, (string) $i['client_id'] ) : '';
		if ( '' !== $secret ) {
			// Uydurma bir kod: "invalid_grant" kimlik ve parolanın kabul edildiğini, "invalid_client" reddedildiğini söyler.
			$r  = self::post(
				self::endpoints( $provider )['token'],
				array(
					'grant_type'    => 'authorization_code',
					'code'          => 'flx-login-test',
					'client_id'     => (string) $i['client_id'],
					'client_secret' => $secret,
					'redirect_uri'  => $uri,
				)
			);
			$ok = 'invalid_grant' === $r['error'];
			/* translators: 1: Google / Apple, 2: error code */
			$add( 'secret', $ok, $ok ? sprintf( /* translators: %s: Google / Apple */ __( '%s istemci kimliğini ve gizli anahtarı kabul etti.', 'flx-login' ), $i['label'] ) : sprintf( __( '%1$s bilgileri kabul etmedi (%2$s). İstemci kimliğini, gizli anahtarı ve dönüş adresini denetleyin.', 'flx-login' ), $i['label'], $r['error'] ) );
		}
		return $rows;
	}
}
