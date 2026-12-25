<?php
/**
 * Kancalar. Her istekte yüklenir; işi yapan sınıflar ilk kullanımda gelir.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'plugins_loaded',
	static function () {
		if ( (int) get_option( 'flxlg_db_version' ) < FLXLG_DB ) {
			FLXLG_Identities::install();
		}
	}
);

add_action(
	'init',
	static function () {
		load_plugin_textdomain( 'flx-login', false, dirname( plugin_basename( FLXLG_FILE ) ) . '/languages' );
	},
	1
);

add_action(
	'init',
	static function () {
		add_shortcode(
			'flx_login',
			static function ( $atts ) {
				return FLXLG_Front::shortcode( $atts );
			}
		);
		add_shortcode(
			'flx_linked_accounts',
			static function () {
				return FLXLG_Account::shortcode();
			}
		);
		FLXLG_Front::register_block();
	}
);

/* ---------- Tarayıcı akışı ---------- */

add_action(
	'wp_loaded',
	static function () {
		// phpcs:disable WordPress.Security -- Yalnız adres ve state öneki okunur; denetim FLXLG_Flow içinde.
		$state = $_POST['state'] ?? $_GET['state'] ?? '';
		if ( isset( $_GET['flx-login'] ) || false !== strpos( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), '/flx-login/' ) || ( is_string( $state ) && 0 === strpos( $state, 'flxlg-' ) ) ) {
			FLXLG_Flow::route();
		}
		// phpcs:enable
	},
	5
);

add_action( 'login_form_flxlg_finish', array( 'FLXLG_Pages', 'finish' ) );
add_action( 'login_form_flxlg_code', array( 'FLXLG_Pages', 'code' ) );

/* Flux Speed'in özel giriş adresi açıkken bu iki sayfa wp-login.php'de çalışmaya devam eder. */
add_filter(
	'flxp_login_passthrough_actions',
	static function ( $allow ) {
		return array_values( array_unique( array_merge( (array) $allow, array( 'flxlg_finish', 'flxlg_code' ) ) ) );
	}
);

/* ---------- Düğmeler ---------- */

add_action(
	'login_form',
	static function () {
		if ( flxlg_any() ) {
			FLXLG_Front::wp_login();
		}
	},
	50
);
add_filter(
	'wp_login_errors',
	static function ( $errors ) {
		return isset( $_GET['flxlg_error'] ) ? FLXLG_Front::login_errors( $errors ) : $errors; // phpcs:ignore WordPress.Security.NonceVerification
	}
);
foreach ( array( 'woocommerce_login_form_end', 'woocommerce_register_form_end' ) as $flxlg_hook ) {
	add_action(
		$flxlg_hook,
		static function () {
			if ( flxlg_any() ) {
				FLXLG_Front::woocommerce();
			}
		},
		20
	);
}
unset( $flxlg_hook );

/* ---------- Bağlı hesaplar ---------- */

add_action( 'show_user_profile', array( 'FLXLG_Account', 'profile' ), 25 );
add_action( 'edit_user_profile', array( 'FLXLG_Account', 'profile' ), 25 );
add_action( 'woocommerce_after_edit_account_form', array( 'FLXLG_Account', 'woocommerce' ) );

/* Hesap silinmeden önce: Apple izni geri alınır, bağlantılar silinir. */
foreach ( array( 'delete_user', 'wpmu_delete_user' ) as $flxlg_hook ) {
	add_action(
		$flxlg_hook,
		static function ( $user_id ) {
			FLXLG_Identities::forget( (int) $user_id );
		}
	);
}
unset( $flxlg_hook );

/* Kişi kendine parola belirleyince "parolası yok" işareti kalkar. */
add_action(
	'wp_set_password',
	static function ( $password, $user_id ) {
		delete_user_meta( (int) $user_id, 'flxlg_no_password' );
	},
	10,
	2
);
add_action(
	'profile_update',
	static function ( $user_id, $old ) {
		$new = get_userdata( (int) $user_id );
		if ( $new instanceof WP_User && $old instanceof WP_User && $new->user_pass !== $old->user_pass ) {
			delete_user_meta( (int) $user_id, 'flxlg_no_password' );
		}
	},
	10,
	2
);

/* E-postayla gelen sıfırlama bağlantısı adresi kanıtlar. */
add_action(
	'after_password_reset',
	static function ( $user ) {
		if ( $user instanceof WP_User ) {
			FLXLG_Accounts::mark_verified( $user->ID, $user->user_email );
		}
	}
);

/* ---------- Uygulamalar ve diğer paketler ---------- */

add_action( 'rest_api_init', array( 'FLXLG_Rest', 'routes' ) );
add_filter(
	'flxapp_token_grant',
	static function ( $user, $grant, $req, $client ) {
		return FLXLG_Rest::token_grant( $user, (string) $grant, $req, (array) $client );
	},
	10,
	4
);

/* Flux Cloud: "Google ile devam et" düğmesi bu eklentinin girişini kullanabilsin. Site Kit bulunduysa o kalır. */
add_filter(
	'flxcl_google_login_existing',
	static function ( $found ) {
		$g = flxlg_provider( 'google' );
		if ( ( is_array( $found ) && ! empty( $found['source'] ) ) || empty( $g['enabled'] ) ) {
			return $found;
		}
		return array(
			'source'    => 'flx-login',
			'label'     => 'Flux Login',
			'client_id' => $g['client_id'],
		);
	}
);

/* Flux reCAPTCHA: kod isteme formunun panelde aç/kapa satırı. */
add_filter(
	'flx_captcha_contexts',
	static function ( $c ) {
		$c = is_array( $c ) ? $c : array();
		if ( flxlg_settings( 'code_on' ) ) {
			$c['flxlg_code'] = array(
				'label'   => __( 'E-posta koduyla giriş', 'flx-login' ),
				'desc'    => __( 'Kod isteme formu', 'flx-login' ),
				'group'   => 'fluxwp',
				'default' => 1,
				'action'  => 'flxlg_code',
			);
		}
		return $c;
	}
);

/* ---------- GraphQL ---------- */

add_action(
	'flx_gql_register',
	static function () {
		if ( function_exists( 'flx_gql_all_caps' ) ) {
			require_once FLXLG_DIR . 'includes/graphql/schema.php';
		}
	}
);
add_filter(
	'flx_gql_persisted_manifests',
	static function ( $m ) {
		$m              = is_array( $m ) ? $m : array();
		$m['flx-login'] = FLXLG_DIR . 'graphql/persisted-queries.json';
		return $m;
	}
);

/* ---------- Panel ---------- */

add_action( 'admin_menu', array( 'FLXLG_Admin', 'menu' ), 60 );
add_action( 'admin_head', array( 'FLXLG_Admin', 'menu_logo' ) );
add_filter(
	'plugin_action_links_' . plugin_basename( FLXLG_FILE ),
	static function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( flxlg_admin_url() ) . '">' . esc_html__( 'Ayarlar', 'flx-login' ) . '</a>' );
		return $links;
	}
);
add_filter(
	'flxu_package_icons',
	static function ( $icons, $slug ) {
		if ( 'flx-login' === $slug && ! $icons ) {
			$url   = FLXLG_URL . 'assets/icon.svg?ver=' . FLXLG_VERSION;
			$icons = array(
				'svg' => $url,
				'1x'  => $url,
				'2x'  => $url,
			);
		}
		return $icons;
	},
	10,
	2
);
add_filter(
	'flxa_page_heads',
	static function ( $map ) {
		$map['flx-login'] = 'flx-login';
		return $map;
	}
);
add_filter(
	'flxa_package_heads',
	static function ( $heads ) {
		$heads['flx-login'] = array( 'Flux Login', __( 'Google, Apple ve e-posta koduyla giriş', 'flx-login' ) );
		return $heads;
	}
);
add_filter(
	'flxa_menu_logos',
	static function ( $m ) {
		$m['flx-login'] = 'flx-login.svg';
		return $m;
	}
);
/* Logo Flux Admin'in ortak klasöründe yoksa paketin kendi dosyası. */
add_filter(
	'flxa_package_logo_url',
	static function ( $url, $file, $style = '' ) {
		return 'flx-login.svg' === $file && '' === (string) $url ? FLXLG_URL . 'assets/' . ( 'pastel' === $style ? 'icon-pastel' : 'icon' ) . '.svg?ver=' . FLXLG_VERSION : $url;
	},
	10,
	3
);
add_filter(
	'flxa_default_groups',
	static function ( $groups ) {
		if ( isset( $groups['system'][1] ) && is_array( $groups['system'][1] ) && ! in_array( 'flx-login', $groups['system'][1], true ) ) {
			$groups['system'][1][] = 'flx-login';
		}
		return $groups;
	}
);

/* Flux App: ayar ekranı yerel ekran olarak da açılır (veri GraphQL'den). */
add_filter(
	'flxapp_modules',
	static function ( $m ) {
		$m                    = is_array( $m ) ? $m : array();
		$m['flxlg-settings'] = array(
			'title'   => __( 'Giriş', 'flx-login' ),
			'cap'     => 'manage_options',
			'menu'    => 'flx-login',
			'url'     => flxlg_admin_url(),
			'api'     => home_url( '/graphql' ),
			'icon'    => 'lock',
			'version' => FLXLG_VERSION,
			'order'   => 91,
		);
		return $m;
	}
);
