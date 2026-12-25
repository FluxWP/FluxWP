<?php
/**
 * Giriş sayfasındaki iki ekran: girişi tamamlama (parola ya da yeni hesap onayı) ve e-posta kodu.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Pages {

	private static function post( string $k ): string {
		return isset( $_POST[ $k ] ) && is_string( $_POST[ $k ] ) ? (string) wp_unslash( $_POST[ $k ] ) : ''; // phpcs:ignore WordPress.Security -- İstek tarayıcı çerezine ve tek kullanımlık kayda bağlı.
	}

	private static function is_post(): bool {
		return 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' );
	}

	/** Sayfa başı ve kart: başlık ile açıklama formun içindedir (giriş ekranı temaları formun dışını yeniden sıralar). */
	private static function head( string $title, string $text, ?WP_Error $error, string $action ): void {
		wp_enqueue_style( 'flxlg-front', FLXLG_URL . 'assets/front.css', array(), FLXLG_VERSION );
		add_filter( 'login_display_language_dropdown', '__return_false' );
		login_header( $title, '', $error );
		echo '<form method="post" class="flxlg-form" action="' . esc_url( flxlg_page_url( $action ) ) . '"><h2 class="flxlg-title">' . esc_html( $title ) . '</h2><p class="flxlg-text">' . esc_html( $text ) . '</p>';
	}

	/** wp-login.php?action=flxlg_finish */
	public static function finish(): void {
		flxlg_nocache();
		$t = isset( $_REQUEST['t'] ) && is_string( $_REQUEST['t'] ) ? sanitize_key( $_REQUEST['t'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		$d = FLXLG_Store::peek( 'pd', $t );
		if ( ! $d || ! FLXLG_Store::same_browser( $d ) ) {
			FLXLG_Flow::fail( flxlg_error( 'state', __( 'Giriş isteğinin süresi doldu ya da başka bir tarayıcıda açıldı. Yeniden deneyin.', 'flx-login' ), 401 ) );
		}
		$error = null;
		if ( self::is_post() ) {
			$done = 'password' === $d['do'] ? self::with_password( $d, isset( $_POST['flxlg_pwd'] ) && is_string( $_POST['flxlg_pwd'] ) ? $_POST['flxlg_pwd'] : '' ) : self::with_consent( $d, '1' === self::post( 'flxlg_consent' ) ); // phpcs:ignore WordPress.Security -- wp_signon() gibi: parola olduğu gibi geçer.
			if ( $done instanceof WP_User ) {
				FLXLG_Store::take( 'pd', $t );
				FLXLG_Flow::enter( $done, (string) $d['provider'], $d['claims'], $d );
			}
			$error = $done;
		}
		'password' === $d['do'] ? self::password_form( $t, $d, $error ) : self::consent_form( $t, $d, $error );
		login_footer();
		exit;
	}

	/**
	 * E-postası eşleşen hesap: mevcut parola doğruysa kimlik bağlanır. Parola WordPress'in kendi girişinden geçer
	 * (deneme sınırlayıcılar, robot denetimi, kapalı hesap).
	 *
	 * @param array<string,mixed> $d        Yarım kalan giriş.
	 * @param string              $password Yazılan parola.
	 * @return WP_User|WP_Error
	 */
	public static function with_password( array $d, string $password ) {
		$user = get_userdata( (int) $d['user'] );
		if ( ! $user instanceof WP_User ) {
			return flxlg_error( 'state', __( 'Giriş isteğinin süresi doldu. Yeniden deneyin.', 'flx-login' ), 401 );
		}
		if ( ! flxlg_rate( 'pwd', 20, 15 * MINUTE_IN_SECONDS ) || ! flxlg_rate( 'pwd_user|' . $user->ID, 5, 15 * MINUTE_IN_SECONDS, false ) ) {
			return flxlg_error( 'rate', __( 'Çok fazla deneme oldu. Biraz sonra yeniden deneyin.', 'flx-login' ), 429 );
		}
		$r = '' === $password ? null : wp_authenticate( $user->user_login, $password );
		if ( ! $r instanceof WP_User || $r->ID !== $user->ID ) {
			$known = is_wp_error( $r ) && ! in_array( $r->get_error_code(), array( 'incorrect_password', 'invalid_username', 'invalid_email', 'empty_password' ), true );
			return $known ? flxlg_error( 'password', wp_strip_all_tags( $r->get_error_message() ), 403 ) : flxlg_error( 'password', __( 'Parola yanlış.', 'flx-login' ), 403 );
		}
		$ok = FLXLG_Identities::link( $user->ID, (string) $d['provider'], (string) $d['claims']['sub'], (string) $d['claims']['email'] );
		if ( is_wp_error( $ok ) ) {
			return $ok;
		}
		FLXLG_Mail::linked( $user, (string) $d['provider'], false );
		return $user;
	}

	/**
	 * Yeni hesap: onay verildiyse açar.
	 *
	 * @param array<string,mixed> $d       Yarım kalan giriş.
	 * @param bool                $consent Onay kutusu.
	 * @return WP_User|WP_Error
	 */
	public static function with_consent( array $d, bool $consent ) {
		$errors = new WP_Error();
		if ( ! $consent && FLXLG_Accounts::needs_consent( (string) $d['provider'], $d['claims'] ) ) {
			$errors->add( 'flxlg_consent', __( 'Hesap açmak için şartları ve gizlilik ilkesini kabul edin.', 'flx-login' ), array( 'status' => 409 ) );
		}
		/**
		 * Sitenin ek alanları (bkz. `flxlg_consent_fields`) burada denetlenir.
		 *
		 * @param mixed               $errors WP_Error; filtre aynı nesneye ekler.
		 * @param array<string,mixed> $claims Kimlik.
		 */
		$found = apply_filters( 'flxlg_register_errors', $errors, $d['claims'] );
		$found = $found instanceof WP_Error ? $found : $errors; // Bozuk filtre onayı atlatamaz.
		if ( $found->has_errors() ) {
			return $found;
		}
		if ( ! FLXLG_Accounts::can_register( (string) $d['provider'], $d['claims'] ) ) {
			return flxlg_error( 'no_account', __( 'Bu e-posta ile bir hesap yok ve bu site yeni hesap açmıyor.', 'flx-login' ), 403 );
		}
		$user = FLXLG_Accounts::create( (string) $d['provider'], $d['claims'] );
		if ( $user instanceof WP_User && $consent ) {
			update_user_meta( $user->ID, 'flxlg_consent_at', time() );
		}
		return $user;
	}

	/** Onay metni (HTML, bağlantılı). */
	public static function consent_text(): string {
		$link = static function ( string $url, string $text ): string {
			return '' !== $url ? '<a href="' . esc_url( $url ) . '" target="_blank" rel="noopener">' . esc_html( $text ) . '</a>' : esc_html( $text );
		};
		$tid  = function_exists( 'wc_terms_and_conditions_page_id' ) ? (int) wc_terms_and_conditions_page_id() : 0;
		/* translators: 1: terms link, 2: privacy link */
		$html = sprintf( esc_html__( '%1$s ve %2$s okudum, kabul ediyorum.', 'flx-login' ), $link( $tid ? (string) get_permalink( $tid ) : '', __( 'Kullanım şartlarını', 'flx-login' ) ), $link( (string) get_privacy_policy_url(), __( 'gizlilik ilkesini', 'flx-login' ) ) );
		return (string) apply_filters( 'flxlg_consent_text', $html );
	}

	/** @param array<string,mixed> $d Yarım kalan giriş. */
	private static function password_form( string $t, array $d, ?WP_Error $error ): void {
		$name = flxlg_label( (string) $d['provider'] );
		self::head(
			sprintf( /* translators: %s: Google / Apple */ __( '%s hesabınızı bağlayın', 'flx-login' ), $name ),
			sprintf( /* translators: 1: e-mail, 2: Google / Apple */ __( '%1$s adresiyle zaten bir üyelik var. Bir kez parolanızı yazın, sonra hep %2$s ile girin.', 'flx-login' ), (string) $d['claims']['email'], $name ),
			$error,
			'flxlg_finish'
		);
		echo '<input type="hidden" name="t" value="' . esc_attr( $t ) . '">';
		echo '<input type="text" name="log" value="' . esc_attr( (string) $d['claims']['email'] ) . '" autocomplete="username" hidden>';
		echo '<p><label for="flxlg_pwd">' . esc_html__( 'Parola', 'flx-login' ) . '</label><input type="password" name="flxlg_pwd" id="flxlg_pwd" class="input" autocomplete="current-password" required autofocus></p>';
		do_action( 'flx_captcha_field', 'login' );
		echo '<p class="submit"><button type="submit" class="button button-primary button-large">' . esc_html__( 'Bağla ve gir', 'flx-login' ) . '</button></p></form>';
		echo '<p id="nav"><a href="' . esc_url( wp_lostpassword_url() ) . '">' . esc_html__( 'Parolamı unuttum', 'flx-login' ) . '</a></p>';
	}

	/** @param array<string,mixed> $d Yarım kalan giriş. */
	private static function consent_form( string $t, array $d, ?WP_Error $error ): void {
		$c = $d['claims'];
		self::head( __( 'Hesabınızı oluşturun', 'flx-login' ), __( 'Bu e-posta ile henüz bir üyelik yok. Onayladığınızda hesabınız açılır.', 'flx-login' ), $error, 'flxlg_finish' );
		$name = trim( $c['first'] . ' ' . $c['last'] );
		echo '<input type="hidden" name="t" value="' . esc_attr( $t ) . '">';
		echo '<p class="flxlg-who">' . ( '' !== $name ? '<strong>' . esc_html( $name ) . '</strong>' : '' ) . '<span>' . esc_html( (string) $c['email'] ) . '</span></p>';
		/** Sitenin ek alanları (ör. pazarlama izni). */
		do_action( 'flxlg_consent_fields', $c );
		echo '<p class="flxlg-check"><label><input type="checkbox" name="flxlg_consent" value="1" required> <span>' . wp_kses_post( self::consent_text() ) . '</span></label></p>';
		echo '<p class="submit"><button type="submit" class="button button-primary button-large">' . esc_html__( 'Hesabı oluştur', 'flx-login' ) . '</button></p></form>';
	}

	/** wp-login.php?action=flxlg_code */
	public static function code(): void {
		flxlg_nocache();
		if ( ! FLXLG_Code::on() ) {
			FLXLG_Flow::go( wp_login_url() );
		}
		FLXLG_Store::browser( true );
		$raw   = static function ( string $k ): string {
			return isset( $_REQUEST[ $k ] ) && is_string( $_REQUEST[ $k ] ) ? (string) wp_unslash( $_REQUEST[ $k ] ) : ''; // phpcs:ignore WordPress.Security
		};
		$req   = array(
			'redirect_to' => wp_validate_redirect( esc_url_raw( $raw( 'redirect_to' ) ), '' ),
			'from'        => wp_validate_redirect( esc_url_raw( $raw( 'from' ) ), '' ),
		);
		$email = sanitize_email( self::post( 'flxlg_email' ) );
		$step  = 'email';
		$error = null;
		if ( self::is_post() && '' !== self::post( 'flxlg_code' ) ) {
			$step  = 'code';
			$c     = FLXLG_Code::verify( $email, self::post( 'flxlg_code' ) );
			$error = is_wp_error( $c ) ? $c : null;
			if ( ! $error ) {
				$r = FLXLG_Accounts::resolve( 'email', $c );
				if ( is_wp_error( $r ) ) {
					FLXLG_Flow::fail( $r, $req );
				}
				if ( $r['user'] ) {
					if ( FLXLG_Accounts::claim( $r['user'] ) ) {
						FLXLG_Mail::linked( $r['user'], 'email', true );
					}
					FLXLG_Accounts::mark_verified( $r['user']->ID, (string) $c['email'] );
				}
				FLXLG_Flow::settle( 'email', $c, $r, $req );
			}
		} elseif ( self::is_post() ) {
			$r     = FLXLG_Code::start( self::post( 'flxlg_email' ) );
			$error = is_wp_error( $r ) ? $r : null;
			$step  = $error ? 'email' : 'code';
		}
		if ( 'code' === $step ) {
			self::head( __( 'Kodu yazın', 'flx-login' ), sprintf( /* translators: %s: e-mail */ __( '%s ile giriş yapılabiliyorsa altı haneli bir kod gönderdik. Kod 10 dakika geçerli.', 'flx-login' ), $email ), $error, 'flxlg_code' );
		} else {
			self::head( __( 'E-posta koduyla gir', 'flx-login' ), __( 'Adresinizi yazın, size tek kullanımlık bir kod gönderelim.', 'flx-login' ), $error, 'flxlg_code' );
		}
		foreach ( array_filter( $req ) as $k => $v ) {
			echo '<input type="hidden" name="' . esc_attr( $k ) . '" value="' . esc_url( $v ) . '">';
		}
		if ( 'code' === $step ) {
			echo '<input type="hidden" name="flxlg_email" value="' . esc_attr( $email ) . '">';
			echo '<p><label for="flxlg_code">' . esc_html__( 'Kod', 'flx-login' ) . '</label><input type="text" name="flxlg_code" id="flxlg_code" class="input flxlg-digits" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required autofocus></p>';
		} else {
			echo '<p><label for="flxlg_email">' . esc_html__( 'E-posta', 'flx-login' ) . '</label><input type="email" name="flxlg_email" id="flxlg_email" class="input" value="' . esc_attr( $email ) . '" autocomplete="email" required autofocus></p>';
			do_action( 'flx_captcha_field', 'flxlg_code' );
		}
		echo '<p class="submit"><button type="submit" class="button button-primary button-large">' . esc_html( 'code' === $step ? __( 'Giriş yap', 'flx-login' ) : __( 'Kod gönder', 'flx-login' ) ) . '</button></p></form>';
		$back = 'code' === $step ? flxlg_page_url( 'flxlg_code', array_filter( $req ) ) : ( '' !== $req['from'] ? $req['from'] : wp_login_url( $req['redirect_to'] ) );
		echo '<p id="nav"><a href="' . esc_url( $back ) . '">' . esc_html( 'code' === $step ? __( 'Başka adres ya da yeni kod', 'flx-login' ) : __( 'Diğer giriş yolları', 'flx-login' ) ) . '</a></p>';
		login_footer();
		exit;
	}
}
