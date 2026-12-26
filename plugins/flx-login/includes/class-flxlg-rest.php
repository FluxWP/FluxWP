<?php
/**
 * Yerel uygulamalar: REST flx-login/v1.
 *
 *   POST /start    { provider, challenge }                     → { state, nonce, expires_in }
 *   POST /exchange { provider, state, verifier, id_token, … }  → { status: signed_in | password_required | consent_required, … }
 *   POST /complete { ticket, verifier, password | consent }    → aynı
 *
 * Uygulamada çerez yoktur; istek PKCE ile bağlanır: challenge = base64url( SHA-256( verifier ) ). `nonce` sağlayıcıya
 * olduğu gibi verilir. Başarılı yanıttaki tek kullanımlık `grant`, Flux App'in belirteç ucunda normal erişim + yenileme
 * çiftine çevrilir (docs/flx-login/API.md).
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Rest {

	const NS         = 'flx-login/v1';
	const GRANT_TYPE = 'urn:fluxwp:params:oauth:grant-type:flx-login';
	const GRANT_TTL  = 120;

	public static function routes(): void {
		$text = array(
			'type'     => 'string',
			'required' => true,
		);
		$opt  = array( 'type' => 'string' );
		foreach (
			array(
				'start'    => array(
					'provider'  => $text,
					'challenge' => $text,
				),
				'exchange' => array(
					'provider'  => $text,
					'state'     => $text,
					'verifier'  => $text,
					'id_token'  => $text,
					'code'      => $opt,
					'client_id' => $opt,
					'session'   => array(
						'type' => 'string',
						'enum' => array( 'grant', 'cookie' ),
					),
				),
				'complete' => array(
					'ticket'   => $text,
					'verifier' => $text,
					'password' => $opt,
					'consent'  => array( 'type' => 'boolean' ),
				),
			) as $route => $args
		) {
			register_rest_route(
				self::NS,
				'/' . $route,
				array(
					'methods'             => 'POST',
					'args'                => $args,
					'permission_callback' => static function () use ( $route ) {
						return flxlg_rate( 'rest_' . $route, 30, 10 * MINUTE_IN_SECONDS ) ? true : flxlg_error( 'rate', __( 'Çok fazla deneme oldu. Biraz sonra yeniden deneyin.', 'flx-login' ), 429 );
					},
					'callback'            => static function ( WP_REST_Request $req ) use ( $route ) {
						flxlg_nocache();
						return 'start' === $route ? self::start( $req ) : ( 'exchange' === $route ? self::exchange( $req ) : self::complete( $req ) );
					},
				)
			);
		}
	}

	private static function str( WP_REST_Request $req, string $k ): string {
		$v = $req->get_param( $k );
		return is_string( $v ) && strlen( $v ) <= FLXLG_Jwt::MAX ? $v : '';
	}

	private static function proof( string $verifier, string $challenge ): bool {
		return strlen( $verifier ) >= 43 && strlen( $verifier ) <= 128 && hash_equals( $challenge, FLXLG_Jwt::encode( hash( 'sha256', $verifier, true ) ) );
	}

	/** @return array<string,mixed>|WP_Error */
	private static function start( WP_REST_Request $req ) {
		$p         = self::str( $req, 'provider' );
		$challenge = self::str( $req, 'challenge' );
		if ( ! FLXLG_Providers::known( $p ) || ! flxlg_settings( $p . '_on' ) || ! FLXLG_Providers::audiences( $p ) ) {
			return flxlg_error( 'not_configured', __( 'Bu giriş yöntemi henüz ayarlanmadı.', 'flx-login' ), 503 );
		}
		if ( ! preg_match( '/^[A-Za-z0-9_-]{43}$/D', $challenge ) ) {
			return flxlg_error( 'challenge', __( 'Giriş isteği eksik.', 'flx-login' ) );
		}
		$state = FLXLG_Store::token();
		$nonce = FLXLG_Store::token();
		FLXLG_Store::put(
			'ns',
			$state,
			array(
				'provider'  => $p,
				'nonce'     => $nonce,
				'challenge' => $challenge,
			),
			FLXLG_Flow::TTL
		);
		return array(
			'state'      => $state,
			'nonce'      => $nonce,
			'expires_in' => FLXLG_Flow::TTL,
		);
	}

	/** @return array<string,mixed>|WP_Error */
	private static function exchange( WP_REST_Request $req ) {
		$p     = self::str( $req, 'provider' );
		$state = self::str( $req, 'state' );
		$d     = FLXLG_Store::peek( 'ns', $state );
		if ( ! $d || $d['provider'] !== $p || ! self::proof( self::str( $req, 'verifier' ), (string) $d['challenge'] ) || ! FLXLG_Store::take( 'ns', $state ) ) {
			return flxlg_error( 'state', __( 'Giriş isteğinin süresi doldu. Yeniden deneyin.', 'flx-login' ), 401 );
		}
		$token  = self::str( $req, 'id_token' );
		$claims = FLXLG_Providers::verify(
			$p,
			$token,
			array(
				'nonce' => (string) $d['nonce'],
				'user'  => $req->get_param( 'user' ),
			)
		);
		if ( is_wp_error( $claims ) ) {
			return $claims;
		}
		$aud               = (string) ( FLXLG_Jwt::parse( $token )['claims']['aud'] ?? '' );
		$claims['client']  = $aud;
		$claims['refresh'] = '';
		$code              = self::str( $req, 'code' );
		if ( 'apple' === $p && '' !== $code && FLXLG_Providers::apple_key_ready() ) {
			$x = FLXLG_Providers::exchange(
				$p,
				array(
					'code'      => $code,
					'client_id' => $aud,
				)
			);
			$claims['refresh'] = is_wp_error( $x ) ? '' : $x['refresh_token'];
		}
		$ctx = array(
			'provider' => $p,
			'session'  => 'cookie' === $req->get_param( 'session' ) ? 'cookie' : 'grant',
			'client'   => self::str( $req, 'client_id' ),
		);
		$r   = FLXLG_Accounts::resolve( $p, $claims );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		if ( 'password' === $r['do'] || ( 'register' === $r['do'] && FLXLG_Accounts::needs_consent( $p, $claims ) ) ) {
			$t = FLXLG_Store::token();
			FLXLG_Store::put(
				'np',
				$t,
				$ctx + array(
					'do'        => $r['do'],
					'user'      => $r['user'] ? $r['user']->ID : 0,
					'claims'    => $claims,
					'challenge' => $d['challenge'],
				),
				900
			);
			return array(
				'status'     => 'password' === $r['do'] ? 'password_required' : 'consent_required',
				'ticket'     => $t,
				'expires_in' => 900,
				'profile'    => array_intersect_key( $claims, array_flip( array( 'email', 'first', 'last', 'private_relay' ) ) ),
			);
		}
		$user = $r['user'];
		if ( 'register' === $r['do'] ) {
			$user = FLXLG_Accounts::create( $p, $claims );
		} elseif ( 'link' === $r['do'] ) {
			$ok   = FLXLG_Accounts::allowed( $user, $p, 'cookie' === $ctx['session'] ? 'web' : 'app' );
			$ok   = true === $ok ? FLXLG_Accounts::auto_link( $user, $p, $claims ) : $ok;
			$user = true === $ok ? $user : $ok;
		}
		return is_wp_error( $user ) ? $user : self::enter( $user, $claims, $ctx );
	}

	/** @return array<string,mixed>|WP_Error */
	private static function complete( WP_REST_Request $req ) {
		$t = self::str( $req, 'ticket' );
		$d = FLXLG_Store::peek( 'np', $t );
		if ( ! $d || ! self::proof( self::str( $req, 'verifier' ), (string) $d['challenge'] ) ) {
			return flxlg_error( 'state', __( 'Giriş isteğinin süresi doldu. Yeniden deneyin.', 'flx-login' ), 401 );
		}
		$u = 'password' === $d['do'] ? FLXLG_Pages::with_password( $d, wp_slash( self::str( $req, 'password' ) ) ) : FLXLG_Pages::with_consent( $d, true === $req->get_param( 'consent' ) );
		if ( is_wp_error( $u ) ) {
			return $u;
		}
		if ( ! FLXLG_Store::take( 'np', $t ) ) {
			return flxlg_error( 'state', __( 'Giriş isteğinin süresi doldu. Yeniden deneyin.', 'flx-login' ), 401 );
		}
		return self::enter( $u, $d['claims'], $d );
	}

	/**
	 * @param array<string,mixed> $claims Kimlik.
	 * @param array<string,mixed> $ctx    provider, session, client.
	 * @return array<string,mixed>|WP_Error
	 */
	private static function enter( WP_User $user, array $claims, array $ctx ) {
		$p = (string) $ctx['provider'];
		if ( ! empty( $claims['refresh'] ) ) {
			FLXLG_Identities::keep_refresh( $user->ID, $p, (string) $claims['refresh'], (string) $claims['client'] );
		}
		$out = array(
			'status' => 'signed_in',
			'user'   => array(
				'id'    => $user->ID,
				'name'  => $user->display_name,
				'email' => $user->user_email,
			),
		);
		if ( 'cookie' === $ctx['session'] ) {
			// Çerez yalnız kendi sayfamız ya da yerel uygulama için: başka bir site, ziyaretçiyi kendi hesabına sokamaz.
			$origin = get_http_origin();
			$own    = wp_parse_url( home_url() );
			$home   = ( $own['scheme'] ?? '' ) . '://' . ( $own['host'] ?? '' ) . ( isset( $own['port'] ) ? ':' . $own['port'] : '' );
			if ( $origin && ! in_array( $origin, (array) apply_filters( 'flxlg_app_origins', array( $home ) ), true ) ) {
				return flxlg_error( 'origin', __( 'Bu adresten giriş yapılamaz.', 'flx-login' ), 403 );
			}
			$ok = FLXLG_Accounts::sign_in( $user, $p );
			return is_wp_error( $ok ) ? $ok : $out;
		}
		$ok = FLXLG_Accounts::allowed( $user, $p, 'app' );
		if ( is_wp_error( $ok ) ) {
			return $ok;
		}
		/**
		 * Kendi uygulama oturumunu veren paket (ör. siteye özel eklenti) alanlarını burada döndürür; o zaman `grant` üretilmez.
		 *
		 * @param array<string,mixed>|WP_Error|null $fields Yanıta eklenecek alanlar.
		 * @param WP_User                  $user   Kullanıcı.
		 * @param array<string,mixed>      $ctx    provider, client.
		 */
		$own = apply_filters( 'flxlg_app_session', null, $user, array_intersect_key( $ctx, array_flip( array( 'provider', 'client' ) ) ) );
		if ( is_wp_error( $own ) ) {
			return $own;
		}
		if ( is_array( $own ) ) {
			FLXLG_Accounts::signed_in( $user, $p, 'app' );
			return $out + $own;
		}
		$g = FLXLG_Store::token( 32 );
		FLXLG_Store::put(
			'gr',
			$g,
			array(
				'user'     => $user->ID,
				'provider' => $p,
				'client'   => (string) $ctx['client'],
			),
			self::GRANT_TTL
		);
		return $out + array(
			'grant'      => $g,
			'grant_type' => self::GRANT_TYPE,
			'expires_in' => self::GRANT_TTL,
		);
	}

	/**
	 * Flux App belirteç ucu (`flxapp_token_grant`): tek kullanımlık izin → kullanıcı.
	 *
	 * @param mixed                $user   Önceki karar.
	 * @param string               $grant  grant_type.
	 * @param array<string,mixed>  $client Flux App istemcisi.
	 * @return mixed WP_User | WP_Error | önceki değer.
	 */
	public static function token_grant( $user, $grant, WP_REST_Request $req, array $client ) {
		if ( self::GRANT_TYPE !== $grant || null !== $user ) {
			return $user;
		}
		$g = self::str( $req, 'grant' );
		$d = FLXLG_Store::take( 'gr', $g );
		if ( ! $d || ! hash_equals( (string) ( $client['id'] ?? '' ), (string) $d['client'] ) ) {
			return flxlg_error( 'grant', 'invalid_grant', 400 );
		}
		$u  = get_userdata( (int) $d['user'] );
		$ok = $u instanceof WP_User ? FLXLG_Accounts::allowed( $u, (string) $d['provider'], 'app' ) : flxlg_error( 'grant', 'invalid_grant', 400 );
		if ( is_wp_error( $ok ) ) {
			return $ok;
		}
		FLXLG_Accounts::signed_in( $u, (string) $d['provider'], 'app' );
		return $u;
	}
}
