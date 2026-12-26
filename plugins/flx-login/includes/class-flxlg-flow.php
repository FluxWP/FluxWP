<?php
/**
 * Tarayıcı akışı.
 *
 *   /flx-login/<sağlayıcı>/start    → sağlayıcının giriş sayfası (state + nonce + PKCE, tarayıcıya bağlı)
 *   /flx-login/<sağlayıcı>/         → dönüş (Apple ve gizli anahtarsız Google form POST'u, Google kodu GET)
 *   /flx-login/<sağlayıcı>/link     → giriş yapmış kişi hesabına bağlar (nonce)
 *   /flx-login/<sağlayıcı>/unlink   → bağlantıyı kaldırır (nonce)
 *   wp-login.php?action=flxlg_finish → parola isteme ya da yeni hesap onayı
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Flow {

	const TTL   = 600;
	const STATE = 'flxlg-';

	/**
	 * İstek bizimse sağlayıcı ve adım.
	 *
	 * @return array{0:string,1:string}|null
	 */
	public static function match(): ?array {
		$path = (string) wp_parse_url( (string) wp_unslash( $_SERVER['REQUEST_URI'] ?? '' ), PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		$base = untrailingslashit( (string) wp_parse_url( home_url(), PHP_URL_PATH ) );
		$tail = 0 === strpos( $path, $base . '/flx-login/' ) ? substr( $path, strlen( $base . '/flx-login/' ) ) : '';
		if ( '' === $tail && isset( $_GET['flx-login'] ) && is_string( $_GET['flx-login'] ) && untrailingslashit( $path ) === $base ) { // phpcs:ignore WordPress.Security.NonceVerification
			$tail = sanitize_text_field( wp_unslash( $_GET['flx-login'] ) ); // phpcs:ignore WordPress.Security.NonceVerification
		}
		if ( preg_match( '#^(google|apple)(?:/(start|link|unlink))?/?$#D', $tail, $m ) ) {
			return array( $m[1], $m[2] ?? '' );
		}
		// Filtrelenmiş dönüş adresi (ör. /apple-return.php): yalnız bizim başlattığımız istek.
		$state = self::input( 'state' );
		if ( 0 === strpos( $state, self::STATE ) ) {
			foreach ( FLXLG_Providers::ALL as $p ) {
				if ( (string) wp_parse_url( FLXLG_Providers::redirect_uri( $p ), PHP_URL_PATH ) === $path ) {
					return array( $p, '' );
				}
			}
		}
		return null;
	}

	/** Sağlayıcının gönderdiği alan (POST ya da GET). İmza ve state denetiminden önce hiçbir şeye güvenilmez. */
	private static function input( string $k, int $max = 6000 ): string {
		$v = $_POST[ $k ] ?? $_GET[ $k ] ?? ''; // phpcs:ignore WordPress.Security
		return is_string( $v ) && strlen( $v ) <= $max ? (string) wp_unslash( $v ) : '';
	}

	public static function route(): void {
		$m = self::match();
		if ( ! $m ) {
			return;
		}
		flxlg_nocache();
		list( $provider, $step ) = $m;
		if ( 'start' === $step ) {
			self::start( $provider );
		} elseif ( 'link' === $step || 'unlink' === $step ) {
			self::manage( $provider, $step );
		} else {
			self::back( $provider );
		}
		exit;
	}

	/** Giriş düğmesi. */
	private static function start( string $provider ): void {
		$to   = wp_validate_redirect( esc_url_raw( self::input( 'redirect_to', 2000 ) ), '' );
		$from = wp_validate_redirect( esc_url_raw( self::input( 'from', 2000 ) ), '' );
		if ( is_user_logged_in() ) {
			self::go( FLXLG_Accounts::destination( wp_get_current_user(), $to ) );
		}
		self::begin(
			$provider,
			array(
				'purpose'     => 'login',
				'redirect_to' => $to,
				'from'        => $from,
			)
		);
	}

	/**
	 * İsteği kaydedip sağlayıcıya gönderir.
	 *
	 * @param array<string,mixed> $data purpose, redirect_to, from, user.
	 */
	private static function begin( string $provider, array $data ): void {
		$i = FLXLG_Providers::info( $provider );
		if ( empty( $i['enabled'] ) ) {
			self::fail( flxlg_error( 'not_configured', __( 'Bu giriş yöntemi henüz ayarlanmadı.', 'flx-login' ), 503 ), $data );
		}
		if ( ! flxlg_rate( 'start', 30, 10 * MINUTE_IN_SECONDS ) ) {
			self::fail( flxlg_error( 'rate', __( 'Çok fazla deneme oldu. Biraz sonra yeniden deneyin.', 'flx-login' ), 429 ), $data );
		}
		$state    = self::STATE . FLXLG_Store::token();
		$nonce    = FLXLG_Store::token();
		$verifier = 'code' === $i['flow'] ? FLXLG_Store::token( 32 ) : '';
		$browser  = FLXLG_Store::browser( true );
		$url      = FLXLG_Providers::authorize_url(
			$provider,
			array(
				'state'          => $state,
				'nonce'          => $nonce,
				'code_challenge' => '' !== $verifier ? FLXLG_Jwt::encode( hash( 'sha256', $verifier, true ) ) : '',
			)
		);
		if ( is_wp_error( $url ) ) {
			self::fail( $url, $data );
		}
		FLXLG_Store::put(
			'st',
			$state,
			$data + array(
				'provider' => $provider,
				'nonce'    => $nonce,
				'verifier' => $verifier,
				'client'   => $i['client_id'],
				'uri'      => $i['redirect_uri'],
				'browser'  => hash( 'sha256', $browser ),
			),
			self::TTL
		);
		wp_redirect( $url ); // phpcs:ignore WordPress.Security.SafeRedirect -- Sağlayıcının kendi adresi.
		exit;
	}

	/**
	 * Dönüş. Başka siteden gelen POST'ta tarayıcı çerezi göndermez (SameSite=Lax); gelen alanlar bir dakikalığına saklanır
	 * ve aynı sayfa GET ile açılır, denetim orada çerezle yapılır.
	 */
	private static function back( string $provider ): void {
		if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			$in = array( 'state' => self::input( 'state', 200 ) );
			if ( ! FLXLG_Store::peek( 'st', $in['state'] ) ) {
				self::fail( self::expired() );
			}
			foreach ( array( 'id_token', 'code', 'error', 'user' ) as $k ) {
				$in[ $k ] = self::input( $k );
			}
			$t = FLXLG_Store::token();
			FLXLG_Store::put( 'rt', $t, $in, MINUTE_IN_SECONDS );
			wp_safe_redirect( flxlg_url( $provider, '', array( 'r' => $t ) ), 303 );
			exit;
		}
		$r = self::input( 'r', 100 );
		if ( '' !== $r ) {
			$in = FLXLG_Store::take( 'rt', $r );
		} else {
			$in = array(
				'state' => self::input( 'state', 200 ),
				'code'  => self::input( 'code' ),
				'error' => self::input( 'error', 100 ),
			);
		}
		self::finish( $provider, is_array( $in ) ? $in : array() );
	}

	private static function expired(): WP_Error {
		return flxlg_error( 'state', __( 'Giriş isteğinin süresi doldu ya da başka bir tarayıcıda açıldı. Yeniden deneyin.', 'flx-login' ), 401 );
	}

	/**
	 * state → belirteç → kimlik → hesap.
	 *
	 * @param array<string,mixed> $in state, code, id_token, error, user.
	 */
	private static function finish( string $provider, array $in ): void {
		$state = (string) ( $in['state'] ?? '' );
		$req   = FLXLG_Store::peek( 'st', $state );
		if ( ! $req || $req['provider'] !== $provider || ! FLXLG_Store::same_browser( $req ) || ! FLXLG_Store::take( 'st', $state ) ) {
			self::fail( self::expired() );
		}
		if ( ! empty( $in['error'] ) ) {
			self::fail( flxlg_error( 'cancelled', __( 'Giriş tamamlanmadı.', 'flx-login' ), 400 ), $req );
		}
		$claims = self::claims( $provider, $in, $req );
		if ( is_wp_error( $claims ) ) {
			self::note( $provider, $claims );
			self::fail( $claims, $req );
		}
		if ( 'link' === $req['purpose'] ) {
			$uid = get_current_user_id();
			if ( ! $uid || $uid !== (int) $req['user'] ) {
				self::fail( self::expired(), $req );
			}
			$r = FLXLG_Identities::link( $uid, $provider, (string) $claims['sub'], (string) $claims['email'] );
			if ( is_wp_error( $r ) ) {
				self::fail( $r, $req );
			}
			FLXLG_Identities::keep_refresh( $uid, $provider, (string) $claims['refresh'], (string) $req['client'] );
			FLXLG_Mail::linked( wp_get_current_user(), $provider, false );
			self::go( add_query_arg( 'flxlg_done', 'linked', (string) $req['from'] ) );
		}
		$claims['client'] = (string) $req['client'];
		$r                = FLXLG_Accounts::resolve( $provider, $claims );
		if ( is_wp_error( $r ) ) {
			self::fail( $r, $req );
		}
		self::settle( $provider, $claims, $r, $req );
	}

	/**
	 * @param array<string,mixed> $in  Dönen alanlar.
	 * @param array<string,mixed> $req Kayıtlı istek.
	 * @return array<string,mixed>|WP_Error
	 */
	private static function claims( string $provider, array $in, array $req ) {
		$token   = (string) ( $in['id_token'] ?? '' );
		$refresh = '';
		if ( 'google' === $provider && '' !== $req['verifier'] ) {
			if ( empty( $in['code'] ) ) {
				return self::expired();
			}
			$x = FLXLG_Providers::exchange(
				$provider,
				array(
					'code'         => (string) $in['code'],
					'redirect_uri' => (string) $req['uri'],
					'verifier'     => (string) $req['verifier'],
					'client_id'    => (string) $req['client'],
				)
			);
			if ( is_wp_error( $x ) ) {
				return $x;
			}
			$token = $x['id_token'];
		}
		$c = FLXLG_Providers::verify(
			$provider,
			$token,
			array(
				'nonce'    => (string) $req['nonce'],
				'audience' => (string) $req['client'],
				'user'     => (string) ( $in['user'] ?? '' ),
			)
		);
		if ( is_wp_error( $c ) ) {
			return $c;
		}
		if ( 'apple' === $provider && ! empty( $in['code'] ) && FLXLG_Providers::apple_key_ready() ) {
			$x       = FLXLG_Providers::exchange(
				$provider,
				array(
					'code'         => (string) $in['code'],
					'redirect_uri' => (string) $req['uri'],
					'client_id'    => (string) $req['client'],
				)
			);
			$refresh = is_wp_error( $x ) ? '' : $x['refresh_token']; // Kimlik zaten doğrulandı; iptal belirteci alınamadıysa giriş durmaz.
		}
		$c['refresh'] = $refresh;
		return $c;
	}

	/**
	 * Kararı uygular: gir, bağla, parola iste ya da hesap aç.
	 *
	 * @param array<string,mixed>                 $claims Kimlik.
	 * @param array{do:string,user:WP_User|null} $r      FLXLG_Accounts::resolve().
	 * @param array<string,mixed>                 $req    redirect_to, from.
	 */
	public static function settle( string $provider, array $claims, array $r, array $req ): void {
		if ( 'password' === $r['do'] || ( 'register' === $r['do'] && FLXLG_Accounts::needs_consent( $provider, $claims ) ) ) {
			$t = FLXLG_Store::token();
			FLXLG_Store::put(
				'pd',
				$t,
				array(
					'do'          => $r['do'],
					'provider'    => $provider,
					'claims'      => $claims,
					'user'        => $r['user'] ? $r['user']->ID : 0,
					'redirect_to' => (string) ( $req['redirect_to'] ?? '' ),
					'from'        => (string) ( $req['from'] ?? '' ),
					'browser'     => hash( 'sha256', FLXLG_Store::browser( true ) ),
				),
				900
			);
			self::go( flxlg_page_url( 'flxlg_finish', array( 't' => $t ) ) );
		}
		$user = $r['user'];
		if ( 'register' === $r['do'] ) {
			$user = FLXLG_Accounts::create( $provider, $claims );
		} elseif ( 'link' === $r['do'] ) {
			// Kapalı hesaba bağlanmaz: önce izin, sonra bağlantı.
			$ok = FLXLG_Accounts::allowed( $user, $provider, 'web' );
			$ok = true === $ok ? FLXLG_Accounts::auto_link( $user, $provider, $claims ) : $ok;
			if ( is_wp_error( $ok ) ) {
				self::fail( $ok, $req );
			}
		}
		if ( is_wp_error( $user ) ) {
			self::fail( $user, $req );
		}
		self::enter( $user, $provider, $claims, $req );
	}

	/**
	 * @param array<string,mixed> $claims Kimlik.
	 * @param array<string,mixed> $req    redirect_to, from.
	 */
	public static function enter( WP_User $user, string $provider, array $claims, array $req ): void {
		$ok = FLXLG_Accounts::sign_in( $user, $provider );
		if ( is_wp_error( $ok ) ) {
			self::fail( $ok, $req );
		}
		if ( ! empty( $claims['refresh'] ) ) {
			FLXLG_Identities::keep_refresh( $user->ID, $provider, (string) $claims['refresh'], (string) $claims['client'] );
		}
		self::go( FLXLG_Accounts::destination( $user, (string) ( $req['redirect_to'] ?? '' ) ) );
	}

	/** Bağlı hesaplar: bağla / kaldır. */
	private static function manage( string $provider, string $step ): void {
		$from = wp_validate_redirect( esc_url_raw( self::input( 'from', 2000 ) ), admin_url( 'profile.php' ) );
		$from = remove_query_arg( array( 'flxlg_done', 'flxlg_error' ), $from );
		$req  = array(
			'purpose' => 'link',
			'user'    => get_current_user_id(),
			'from'    => $from,
		);
		if ( ! is_user_logged_in() || ! wp_verify_nonce( self::input( '_wpnonce', 50 ), 'flxlg_' . $step . '_' . $provider ) ) {
			self::fail( flxlg_error( 'nonce_page', __( 'Sayfanın süresi doldu. Yenileyip yeniden deneyin.', 'flx-login' ), 403 ), $req );
		}
		if ( 'link' === $step ) {
			self::begin( $provider, $req );
		}
		$r = FLXLG_Identities::unlink( get_current_user_id(), $provider );
		if ( is_wp_error( $r ) ) {
			self::fail( $r, $req );
		}
		self::go( add_query_arg( 'flxlg_done', 'unlinked', $from ) );
	}

	/** Ayar kaynaklı sorunları panelde göster (kişi hatalarını değil). */
	private static function note( string $provider, WP_Error $e ): void {
		$code = substr( (string) $e->get_error_code(), 6 );
		if ( in_array( $code, array( 'audience', 'signature', 'issuer', 'token' ), true ) ) {
			flxlg_status(
				$provider,
				array(
					'time' => time(),
					'code' => $code,
					'why'  => '',
				)
			);
		}
	}

	/**
	 * Hata: başladığı sayfaya (yoksa giriş ekranına) döner. Metin adreste imzalı ve 5 dakika geçerli taşınır: adresi
	 * değiştiren kişi sayfaya yazı yazdıramaz, ziyaretçi isteği de veritabanına satır açmaz.
	 *
	 * @param array<string,mixed> $req from, redirect_to.
	 * @return never
	 */
	public static function fail( WP_Error $e, array $req = array() ) {
		$from = (string) ( $req['from'] ?? '' );
		$url  = '' !== $from ? $from : wp_login_url( (string) ( $req['redirect_to'] ?? '' ) );
		$t    = ( time() + 5 * MINUTE_IN_SECONDS ) . '.' . FLXLG_Jwt::encode( substr( $e->get_error_message(), 0, 600 ) );
		$t   .= '.' . self::sign( $t );
		self::go( add_query_arg( 'flxlg_error', $t, remove_query_arg( array( 'flxlg_done', 'flxlg_error' ), $url ) ) );
	}

	private static function sign( string $text ): string {
		return substr( hash_hmac( 'sha256', 'flxlg_error|' . $text, wp_salt( 'nonce' ) ), 0, 32 );
	}

	/** Bu sayfada gösterilecek hata metni. */
	public static function message(): string {
		$t = isset( $_GET['flxlg_error'] ) && is_string( $_GET['flxlg_error'] ) ? wp_unslash( $_GET['flxlg_error'] ) : ''; // phpcs:ignore WordPress.Security -- İmzası denetlenir.
		$p = explode( '.', $t );
		if ( 3 !== count( $p ) || (int) $p[0] < time() || ! hash_equals( self::sign( $p[0] . '.' . $p[1] ), $p[2] ) ) {
			return '';
		}
		return wp_check_invalid_utf8( FLXLG_Jwt::decode( $p[1] ), true );
	}

	/** @return never */
	public static function go( string $url ) {
		wp_safe_redirect( $url );
		exit;
	}
}
