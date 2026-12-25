<?php
/**
 * Ayarlar, gizli değerler, adresler ve küçük yardımcılar. Her istekte yüklenir; ağır iş yapmaz.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

/**
 * Varsayılan ayarlar. Gizli değerler burada değildir (flxlg_secret()).
 *
 * @return array<string,mixed>
 */
function flxlg_defaults() {
	return array(
		'google_on'        => 0,
		'google_client_id' => '',
		'google_audiences' => '', // Uygulamaların istemci kimlikleri, satır başına bir.
		'apple_on'         => 0,
		'apple_client_id'  => '', // Services ID.
		'apple_audiences'  => '', // Uygulama kimlikleri (bundle ID), satır başına bir.
		'apple_team_id'    => '',
		'apple_key_id'     => '',
		'code_on'          => 0,  // E-posta koduyla giriş.
		'code_staff'       => 0,  // Yönetim yetkisi olan hesaplar da kodla girebilsin.
		'register'         => 'site', // site | always | never.
		'consent'          => 1,  // Yeni hesapta şartlar ve gizlilik onayı.
		'on_wp_login'      => 1,
		'on_woocommerce'   => 1,
		'delete_data'      => 0,
	);
}

/**
 * Ayarlar (dizi) ya da tek alan.
 *
 * @param string|null $key Alan; null = hepsi.
 * @return mixed
 */
function flxlg_settings( $key = null ) {
	$s = get_option( 'flxlg_settings', array() );
	$s = array_merge( flxlg_defaults(), is_array( $s ) ? $s : array() );
	return null === $key ? $s : ( $s[ $key ] ?? null );
}

/** Gizli değerler: ad => wp-config.php sabiti (varsa paneli ezer). */
const FLXLG_SECRETS = array(
	'google_secret' => 'FLXLG_GOOGLE_SECRET',
	'apple_p8'      => 'FLXLG_APPLE_P8',
);

/**
 * Gizli değer wp-config.php'den mi geliyor.
 *
 * @param string $name google_secret | apple_p8.
 * @return bool
 */
function flxlg_secret_locked( $name ) {
	$c = FLXLG_SECRETS[ $name ] ?? '';
	return '' !== $c && defined( $c ) && is_string( constant( $c ) ) && '' !== constant( $c );
}

/** flx_secret_* işlevleri ortak çekirdekle gelir; o yüklenmeden çağrılırsa çekirdeği yükle. */
function flxlg_core() {
	if ( ! function_exists( 'flx_secret_open' ) && function_exists( 'flx_brand_boot' ) ) {
		flx_brand_boot();
	}
	return function_exists( 'flx_secret_open' );
}

/**
 * Gizli değerin düz hali. Yalnız sunucu içinde kullanılır; hiçbir çıktıya yazılmaz.
 *
 * @param string $name google_secret | apple_p8.
 * @return string
 */
function flxlg_secret( $name ) {
	if ( ! isset( FLXLG_SECRETS[ $name ] ) ) {
		return '';
	}
	if ( flxlg_secret_locked( $name ) ) {
		return (string) constant( FLXLG_SECRETS[ $name ] );
	}
	$all = get_option( 'flxlg_secrets', array() );
	$v   = is_array( $all ) && isset( $all[ $name ] ) ? (string) $all[ $name ] : '';
	return 0 === strpos( $v, 'flx1:' ) && flxlg_core() ? flx_secret_open( $v, 'flx-login' ) : '';
}

/**
 * Gizli değeri mühürleyip saklar; boş değer siler.
 *
 * @param string $name  Ad.
 * @param string $plain Düz değer.
 * @return bool
 */
function flxlg_secret_set( $name, $plain ) {
	if ( ! isset( FLXLG_SECRETS[ $name ] ) ) {
		return false;
	}
	$all = get_option( 'flxlg_secrets', array() );
	$all = is_array( $all ) ? $all : array();
	if ( '' === (string) $plain ) {
		unset( $all[ $name ] );
	} else {
		$sealed = flxlg_core() ? flx_secret_seal( (string) $plain, 'flx-login' ) : '';
		if ( '' === $sealed ) {
			return false;
		}
		$all[ $name ] = $sealed;
	}
	update_option( 'flxlg_secrets', $all, false );
	return true;
}

/**
 * Satır ya da virgülle ayrılmış kimlik listesi.
 *
 * @param mixed $text Metin.
 * @return list<string>
 */
function flxlg_lines( $text ) {
	$list = preg_split( '/[\s,]+/', (string) $text, -1, PREG_SPLIT_NO_EMPTY );
	return array_values( array_unique( $list ? $list : array() ) );
}

/**
 * Sağlayıcının adı.
 *
 * @param string $provider google | apple | email.
 * @return string
 */
function flxlg_label( $provider ) {
	if ( 'email' === $provider ) { // Marka adları init'ten önce de sorulur, çeviri yalnız burada yüklenir.
		return __( 'E-posta', 'flx-login' );
	}
	$l = array(
		'google' => 'Google',
		'apple'  => 'Apple',
	);
	return $l[ $provider ] ?? (string) $provider;
}

/** Bu sitede girişte sunulan bir yöntem var mı (düğmeler basılacak mı). */
function flxlg_any() {
	return ! empty( flxlg_provider( 'google' )['enabled'] ) || ! empty( flxlg_provider( 'apple' )['enabled'] ) || flxlg_settings( 'code_on' );
}

/**
 * Eklentinin kendi adresi: /flx-login/<sağlayıcı>/<adım>. Kalıcı bağlantı kapalıysa ?flx-login=<sağlayıcı>/<adım>.
 *
 * @param string               $provider google | apple.
 * @param string               $step     '' (dönüş) | start | link | unlink.
 * @param array<string,string> $args     Sorgu.
 * @return string
 */
function flxlg_url( $provider, $step = '', array $args = array() ) {
	$tail = $provider . ( '' !== $step ? '/' . $step : '' );
	$url  = get_option( 'permalink_structure' ) ? home_url( '/flx-login/' . $tail . '/' ) : add_query_arg( 'flx-login', $tail, home_url( '/' ) );
	return $args ? add_query_arg( array_map( 'rawurlencode', $args ), $url ) : $url;
}

/** Giriş sayfasındaki eylemlerimizin adresi (flxlg_finish, flxlg_code). */
function flxlg_page_url( $action, array $args = array() ) {
	return add_query_arg( array( 'action' => $action ) + array_map( 'rawurlencode', $args ), site_url( 'wp-login.php', 'login' ) );
}

function flxlg_admin_url() {
	return admin_url( 'admin.php?page=flx-login' );
}

/** Yanıt hiçbir önbelleğe girmesin (LiteSpeed ve CDN dahil). */
function flxlg_nocache() {
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	nocache_headers();
	if ( flxlg_core() ) {
		flx_rest_nocache();
	}
	do_action( 'litespeed_control_set_nocache', 'flx-login' );
}

/** Oran sınırı: pencerede en çok $max istek. */
function flxlg_rate( $key, $max, $window, $by_ip = true ) {
	if ( ! flxlg_core() ) {
		return true;
	}
	return flx_rate_limit( 'flxlg|' . $key . ( $by_ip ? '|' . flx_client_ip() : '' ), (int) $max, (int) $window );
}

/**
 * Hata: kod + HTTP durumu.
 *
 * @param string $code    flxlg_ öneksiz kod.
 * @param string $message Kullanıcıya görünen metin.
 * @param int    $status  HTTP durumu.
 */
function flxlg_error( $code, $message, $status = 400 ) {
	return new WP_Error( 'flxlg_' . $code, $message, array( 'status' => $status ) );
}

/**
 * Son sorun ve son test (panel ve sistem kontrolü için). Kişi bilgisi, belirteç ya da gizli değer yazılmaz.
 *
 * @param string $key   google | apple | test_google | test_apple.
 * @param mixed  $value Yazılacak değer; null = oku, false = sil.
 * @return mixed
 */
function flxlg_status( $key, $value = null ) {
	$s = get_option( 'flxlg_status', array() );
	$s = is_array( $s ) ? $s : array();
	if ( null === $value ) {
		return $s[ $key ] ?? null;
	}
	if ( false === $value ) {
		if ( ! isset( $s[ $key ] ) ) {
			return null;
		}
		unset( $s[ $key ] );
	} else {
		$s[ $key ] = $value;
	}
	update_option( 'flxlg_status', $s, false );
	return $value;
}

/**
 * Google girişini Site Kit zaten sunuyor mu (iki Google düğmesi olmasın).
 *
 * @return bool
 */
function flxlg_sitekit_google() {
	if ( ! defined( 'GOOGLESITEKIT_VERSION' ) ) {
		return false;
	}
	$set = get_option( 'googlesitekit_sign-in-with-google_settings', array() );
	return is_array( $set ) && '' !== trim( (string) ( $set['clientID'] ?? '' ) ) && in_array( 'sign-in-with-google', (array) get_option( 'googlesitekit_active_modules', array() ), true );
}
