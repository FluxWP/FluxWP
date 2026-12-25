<?php
/**
 * Doğrulanmış kimlikten hesaba: bağlama politikası, yeni hesap ve oturum. Tarayıcı, uygulama ve e-posta kodu aynı
 * kapıdan geçer.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Accounts {

	/** Kullanıcı bilgisi: bu sitede kanıtlanmış son e-posta adresi. */
	const CONFIRMED = 'flxlg_confirmed_email';

	/**
	 * Bu kimlikle ne yapılacak.
	 *
	 * @param array<string,mixed> $claims Doğrulanmış kimlik (`email` sağlayıcısında yalnız adres).
	 * @return array{do:string,user:WP_User|null}|WP_Error do: signin | link (bağla ve gir) | password (önce parola) | register.
	 */
	public static function resolve( string $provider, array $claims ) {
		if ( 'email' !== $provider ) {
			$user = FLXLG_Identities::find_user( $provider, (string) $claims['sub'] );
			if ( $user ) {
				return array(
					'do'   => 'signin',
					'user' => $user,
				);
			}
		}
		$name  = flxlg_label( $provider );
		$email = (string) $claims['email'];
		if ( '' === $email || empty( $claims['email_verified'] ) ) {
			return flxlg_error( 'no_email', sprintf( /* translators: %s: Google / Apple */ __( '%s doğrulanmış bir e-posta adresi paylaşmadı.', 'flx-login' ), $name ), 409 );
		}
		$user = get_user_by( 'email', $email );
		if ( ! $user instanceof WP_User ) {
			return self::can_register( $provider, $claims )
				? array(
					'do'   => 'register',
					'user' => null,
				)
				: flxlg_error( 'no_account', __( 'Bu e-posta ile bir hesap yok ve bu site yeni hesap açmıyor.', 'flx-login' ), 403 );
		}
		if ( 'email' === $provider ) {
			return array(
				'do'   => 'signin',
				'user' => $user,
			);
		}
		if ( isset( FLXLG_Identities::links( $user->ID )[ $provider ] ) ) {
			return flxlg_error( 'other_identity', sprintf( /* translators: %s: Google / Apple */ __( 'Bu üyeliğe başka bir %s hesabı bağlı.', 'flx-login' ), $name ), 409 );
		}
		$safe = ! empty( $claims['authoritative'] ) && ! self::manages( $user );
		/**
		 * E-postası eşleşen hesaba nasıl bağlanacak: auto | password | deny. Yalnız sıkılaştırabilir: adresin sahibi
		 * sağlayıcı değilse ya da hesap yönetim yetkisi taşıyorsa `auto` parola istemeye döner.
		 *
		 * @param string              $policy   auto | password.
		 * @param WP_User             $user     Mevcut hesap.
		 * @param string              $provider google | apple.
		 * @param array<string,mixed> $claims   Kimlik.
		 */
		$policy = (string) apply_filters( 'flxlg_link_policy', $safe ? 'auto' : 'password', $user, $provider, $claims );
		if ( 'auto' === $policy && $safe ) {
			return array(
				'do'   => 'link',
				'user' => $user,
			);
		}
		if ( 'auto' === $policy || 'password' === $policy ) {
			return array(
				'do'   => 'password',
				'user' => $user,
			);
		}
		return flxlg_error( 'refused', sprintf( /* translators: %s: Google / Apple */ __( 'Bu hesaba %s ile girilemiyor. Mevcut giriş yönteminizi kullanın.', 'flx-login' ), $name ), 403 );
	}

	/** Yeni hesap açılabilir mi. */
	public static function can_register( string $provider, array $claims ): bool {
		$mode = (string) flxlg_settings( 'register' );
		$can  = 'always' === $mode || ( 'never' !== $mode && ( get_option( 'users_can_register' ) || ( class_exists( 'WooCommerce' ) && 'yes' === get_option( 'woocommerce_enable_myaccount_registration' ) ) ) );
		/**
		 * @param bool                $can      Ayara göre karar.
		 * @param string              $provider google | apple | email.
		 * @param array<string,mixed> $claims   Kimlik.
		 */
		return (bool) apply_filters( 'flxlg_can_register', $can, $provider, $claims );
	}

	/** Yeni hesap için onay gerekiyor mu. */
	public static function needs_consent( string $provider, array $claims ): bool {
		return (bool) apply_filters( 'flxlg_consent_required', (bool) flxlg_settings( 'consent' ), $provider, $claims );
	}

	/**
	 * Hesap, yeni bir üyenin sahip olmadığı bir yetki taşıyor mu. Liste tutulmaz: yeni üyeye verilen rollerin
	 * yetkileri dışında kalan her yetki yönetim sayılır.
	 */
	public static function manages( WP_User $user ): bool {
		if ( is_multisite() && is_super_admin( $user->ID ) ) {
			return true;
		}
		foreach ( array( 'manage_options', 'edit_users', 'promote_users', 'delete_users', 'install_plugins', 'unfiltered_html', 'edit_posts', 'edit_others_posts', 'manage_woocommerce' ) as $cap ) {
			if ( user_can( $user, $cap ) ) {
				return true;
			}
		}
		$plain = array(
			'read'    => 1,
			'level_0' => 1,
		);
		foreach ( array( 'subscriber', 'customer', (string) get_option( 'default_role' ), self::role() ) as $r ) {
			$role   = get_role( $r );
			$plain += $role ? array_filter( $role->capabilities ) + array( $r => 1 ) : array();
		}
		$plain += array_fill_keys( $user->roles, 1 ); // Rol adları da yetki listesinde durur.
		$manage = (bool) array_diff_key( array_filter( $user->allcaps ), $plain );
		return $manage || (bool) apply_filters( 'flxlg_is_manager', false, $user );
	}

	/** Yeni üyenin rolü: WooCommerce varsa müşteri. Yönetim yetkisi taşıyan varsayılan rol kullanılmaz. */
	public static function role(): string {
		$r    = class_exists( 'WooCommerce' ) && get_role( 'customer' ) ? 'customer' : (string) get_option( 'default_role', 'subscriber' );
		$role = get_role( $r );
		return $role && ! $role->has_cap( 'edit_posts' ) && ! $role->has_cap( 'manage_options' ) ? $r : 'subscriber';
	}

	/**
	 * Yeni hesap. Onay ve kayıt izni denetimi çağıranındır.
	 *
	 * @param array<string,mixed> $claims Kimlik.
	 * @return WP_User|WP_Error
	 */
	public static function create( string $provider, array $claims ) {
		$email = (string) $claims['email'];
		if ( '' === $email || empty( $claims['email_verified'] ) || email_exists( $email ) ) {
			return flxlg_error( 'register', __( 'Hesap açılamadı. Girişi yeniden başlatın.', 'flx-login' ), 409 );
		}
		$first = (string) ( $claims['first'] ?? '' );
		$last  = (string) ( $claims['last'] ?? '' );
		$base  = substr( sanitize_user( (string) strstr( $email, '@', true ), true ), 0, 40 );
		$base  = '' === $base || ! empty( $claims['private_relay'] ) ? 'uye' : $base;
		do {
			$login = $base . wp_rand( 1000, 999999 );
		} while ( username_exists( $login ) );
		$data = array(
			'user_login'   => $login,
			'user_email'   => $email,
			'user_pass'    => wp_generate_password( 40, true, true ),
			'first_name'   => $first,
			'last_name'    => $last,
			'display_name' => trim( "$first $last" ) ? trim( "$first $last" ) : $base,
			'role'         => self::role(),
		);
		/**
		 * wp_insert_user() verisi.
		 *
		 * @param array<string,mixed> $data     Alanlar.
		 * @param string              $provider google | apple | email.
		 * @param array<string,mixed> $claims   Kimlik.
		 */
		$id = wp_insert_user( (array) apply_filters( 'flxlg_user_data', $data, $provider, $claims ) );
		if ( is_wp_error( $id ) ) {
			return flxlg_error( 'register', __( 'Hesap açılamadı. Girişi yeniden başlatın.', 'flx-login' ), 500 );
		}
		update_user_meta( $id, FLXLG_Identities::NO_PASSWORD, 1 );
		if ( 'email' !== $provider ) {
			$r = FLXLG_Identities::link( $id, $provider, (string) $claims['sub'], $email );
			if ( is_wp_error( $r ) ) {
				require_once ABSPATH . 'wp-admin/includes/user.php';
				wp_delete_user( $id ); // Aynı kimlik aynı anda iki kez geldi: yarım hesap kalmasın.
				return $r;
			}
		}
		self::mark_verified( $id, $email );
		$user = get_userdata( $id );
		/**
		 * Sosyal girişle yeni hesap açıldı.
		 *
		 * @param int                 $user_id  Kullanıcı.
		 * @param string              $provider google | apple | email.
		 * @param array<string,mixed> $claims   Kimlik.
		 */
		do_action( 'flxlg_user_created', $id, $provider, $claims );
		return $user instanceof WP_User ? $user : flxlg_error( 'register', __( 'Hesap açılamadı. Girişi yeniden başlatın.', 'flx-login' ), 500 );
	}

	/** Kanıtlanan adres hesabın adresiyse not et; Flux Mail'e de bildir. */
	public static function mark_verified( int $user_id, string $email ): void {
		$u = get_userdata( $user_id );
		if ( ! $u instanceof WP_User || strtolower( $u->user_email ) !== strtolower( $email ) ) {
			return;
		}
		update_user_meta( $user_id, self::CONFIRMED, strtolower( $email ) );
		if ( function_exists( 'flxi_mark_email_verified' ) && ! get_user_meta( $user_id, 'flxi_email_verified', true ) ) {
			flxi_mark_email_verified( $user_id );
		}
	}

	/** Hesabın bugünkü adresi bu sitede daha önce kanıtlanmış mı. */
	public static function confirmed( WP_User $user ): bool {
		$own = strtolower( $user->user_email ) === (string) get_user_meta( $user->ID, self::CONFIRMED, true );
		return (bool) apply_filters( 'flxlg_email_confirmed', $own || get_user_meta( $user->ID, 'flxi_email_verified', true ), $user );
	}

	/**
	 * Adresin sahibi hesaba ilk kez geliyor ve hesabın adresi hiç doğrulanmamış: hesabı başkası bu adresle önceden açmış
	 * olabilir. O kişinin bıraktığı bütün giriş yolları kapanır: parola, uygulama parolaları, bağlı kimlikler, açık
	 * oturumlar ve uygulama belirteçleri. Sahibi yeni parolasını e-postadaki bağlantıyla belirler.
	 *
	 * @return bool Hesap devralındı mı (adres zaten doğrulanmışsa ya da yönetim hesabıysa hayır).
	 */
	public static function claim( WP_User $user ): bool {
		if ( self::confirmed( $user ) || self::manages( $user ) ) {
			return false;
		}
		FLXLG_Identities::forget( $user->ID );
		wp_set_password( wp_generate_password( 40, true, true ), $user->ID );
		update_user_meta( $user->ID, FLXLG_Identities::NO_PASSWORD, 1 );
		WP_Application_Passwords::delete_all_application_passwords( $user->ID );
		WP_Session_Tokens::get_instance( $user->ID )->destroy_all();
		if ( function_exists( 'flxapp_revoke_user' ) ) {
			flxapp_revoke_user( $user->ID );
		}
		return true;
	}

	/**
	 * E-posta eşleşmesiyle kendiliğinden bağlar. Adresi hiç doğrulanmamış hesap önce devralınır (`claim()`).
	 *
	 * @param array<string,mixed> $claims Kimlik.
	 * @return true|WP_Error
	 */
	public static function auto_link( WP_User $user, string $provider, array $claims ) {
		$row = FLXLG_Identities::row( $provider, (string) $claims['sub'] );
		if ( $row && (int) $row['user_id'] !== $user->ID && get_userdata( (int) $row['user_id'] ) ) {
			return FLXLG_Identities::link( $user->ID, $provider, (string) $claims['sub'] ); // Kimlik başkasında: hata döner, hesaba dokunulmaz.
		}
		$claimed = self::claim( $user );
		$r       = FLXLG_Identities::link( $user->ID, $provider, (string) $claims['sub'], (string) $claims['email'] );
		if ( true === $r ) {
			self::mark_verified( $user->ID, (string) $claims['email'] );
			FLXLG_Mail::linked( $user, $provider, $claimed );
		}
		return $r;
	}

	/**
	 * Bu hesap şimdi oturum açabilir mi. Kapatılmış hesap (`wp_authenticate_user`, Flux Roles durumu dahil) ve
	 * `flxlg_session_allowed` burada karar verir. Uygulama belirtecinde iki adımlı doğrulama da sorulur; tarayıcıda
	 * ikinci adımı WordPress oturumunun kendisi bekletir (attach_session_information).
	 *
	 * @param string $channel web | app.
	 * @return true|WP_Error
	 */
	public static function allowed( WP_User $user, string $provider, string $channel ) {
		$no = flxlg_error( 'refused', __( 'Bu hesapla şu an giriş yapılamıyor. Site yöneticisine başvurun.', 'flx-login' ), 403 );
		$u  = apply_filters( 'wp_authenticate_user', $user, '' );
		if ( is_wp_error( $u ) || ! $u instanceof WP_User ) {
			return is_wp_error( $u ) ? new WP_Error( 'flxlg_refused', wp_strip_all_tags( $u->get_error_message() ), array( 'status' => 403 ) ) : $no;
		}
		if ( 'app' === $channel ) {
			/**
			 * Kişi ikinci bir adım tamamlamak zorunda mı. Uygulama belirteci tek adımdır: evet ise belirteç verilmez,
			 * uygulama tarayıcıyla girişe yönlendirir.
			 *
			 * @param bool    $needed Flux App'in ortak sorusu (`flxapp_otp_second_step`).
			 * @param WP_User $user   Kullanıcı.
			 */
			if ( apply_filters( 'flxlg_second_step', (bool) apply_filters( 'flxapp_otp_second_step', false, $user ), $user ) ) {
				return flxlg_error( 'second_step', __( 'Bu hesapta iki adımlı doğrulama açık. Tarayıcıyla giriş yapın.', 'flx-login' ), 403 );
			}
		}
		/**
		 * Oturum açılmadan hemen önceki son söz: true, false ya da WP_Error.
		 *
		 * @param bool|WP_Error       $ok      Karar.
		 * @param WP_User             $user    Kullanıcı.
		 * @param array<string,string> $context provider (google|apple|email), channel (web|app).
		 */
		$ok = apply_filters(
			'flxlg_session_allowed',
			true,
			$user,
			array(
				'provider' => $provider,
				'channel'  => $channel,
			)
		);
		return true === $ok ? true : ( is_wp_error( $ok ) ? $ok : $no );
	}

	/**
	 * Tarayıcı oturumu: wp_signon() ile aynı adımlar (çerez, sonra `wp_login`).
	 *
	 * @return true|WP_Error
	 */
	public static function sign_in( WP_User $user, string $provider ) {
		$ok = self::allowed( $user, $provider, 'web' );
		if ( true !== $ok ) {
			return $ok;
		}
		wp_set_auth_cookie( $user->ID, (bool) apply_filters( 'flxlg_remember', true, $user ) );
		do_action( 'wp_login', $user->user_login, $user ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound
		self::signed_in( $user, $provider, 'web' );
		return true;
	}

	public static function signed_in( WP_User $user, string $provider, string $channel ): void {
		if ( 'email' !== $provider ) {
			FLXLG_Identities::touch( $user->ID, $provider );
		}
		/**
		 * Giriş tamamlandı.
		 *
		 * @param int    $user_id  Kullanıcı.
		 * @param string $provider google | apple | email.
		 * @param string $channel  web | app.
		 */
		do_action( 'flxlg_signed_in', $user->ID, $provider, $channel );
	}

	/** Girişten sonra gidilecek yer; iki adımlı doğrulama ve rol yönlendirmeleri `login_redirect` ile araya girer. */
	public static function destination( WP_User $user, string $wanted ): string {
		$to = '' !== $wanted ? wp_validate_redirect( $wanted, '' ) : '';
		if ( '' === $to ) {
			$shop = function_exists( 'wc_get_page_permalink' ) ? (string) wc_get_page_permalink( 'myaccount' ) : '';
			$to   = user_can( $user, 'edit_posts' ) ? admin_url() : ( '' !== $shop ? $shop : home_url( '/' ) );
		}
		$r = apply_filters( 'login_redirect', $to, $wanted, $user ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound
		return wp_validate_redirect( is_string( $r ) ? $r : $to, $to );
	}
}
