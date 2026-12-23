<?php
/**
 * Ziyaretçiye dil önerisi. Varsayılan: ilk girişte tarayıcı dili sitede varsa o dile, yoksa ülkesinin diline, o da yoksa İngilizceye açılır.
 *
 * Sayfa herkese aynı gelir (önbellek güvenli); karar tarayıcıda verilir:
 *  1. flxl_pref çerezi varsa (ziyaretçi dil seçmiş) hiçbir şey yapılmaz.
 *  2. Arama motoru / önizleme botları hariç.
 *  3. Tarayıcı dili (navigator.languages sırası) sitede etkinse o dil; ülke sorgusu beklenmez.
 *  4. Yoksa ülke: /wp-json/flx-lang/v1/geo (Cloudflare CF-IPCountry vb. başlıklar) → yoksa saat dilimi (Europe/Istanbul = TR).
 *     Ev ülkesi (TR, KKTC) → ülkenin dili ya da varsayılan dil; diğer ülkeler → ülkenin dili etkinse o.
 *  5. Hiçbiri yoksa ayardaki dil (en).
 *  6. Önerilen dil şu anki dilden farklıysa: "redirect" (varsayılan) sayfa çizilmeden yönlendirir ve tercihi çereze yazar;
 *     sonraki girişlerde de seçtiği dile açılır; dil seçiciden Türkçe seçerse Türkçe kalır. "banner" üstte öneri bandı gösterir.
 *  Betik <head> içinde, erteleme olmadan yüklenir (yönlendirmede Türkçe sayfa görünmesin).
 *
 * @flx-lazy rest_api_init
 * @flx-lazy-order 9
 * @package flx-lang
 */

defined( 'ABSPATH' ) || exit;

/**
 * Ülke kodu başlıkları (sırayla denenir). Hostinger CDN / Cloudflare / LiteSpeed GeoIP.
 */
function flxl_geo_headers() {
	return (array) apply_filters(
		'flxl_geo_headers',
		array( 'HTTP_CF_IPCOUNTRY', 'HTTP_X_COUNTRY_CODE', 'HTTP_X_GEO_COUNTRY', 'HTTP_CLOUDFRONT_VIEWER_COUNTRY', 'HTTP_X_VERCEL_IP_COUNTRY', 'HTTP_X_APPENGINE_COUNTRY', 'GEOIP_COUNTRY_CODE', 'HTTP_GEOIP_COUNTRY_CODE', 'MM_COUNTRY_CODE' )
	);
}

/**
 * Ziyaretçinin ülkesi (başlıktan) ve kaynağı.
 *
 * @return array{country: string, source: string}
 */
function flxl_geo_country__lazy() {
	foreach ( flxl_geo_headers() as $h ) {
		$v = isset( $_SERVER[ $h ] ) ? strtoupper( sanitize_text_field( wp_unslash( $_SERVER[ $h ] ) ) ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		if ( preg_match( '/^[A-Z]{2}$/', $v ) && 'XX' !== $v && 'T1' !== $v ) {
			return array( 'country' => $v, 'source' => $h );
		}
	}
	return array( 'country' => '', 'source' => '' );
}

add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'flx-lang/v1',
			'/geo',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true', // Herkese açık; yalnız ziyaretçinin kendi ülke kodu döner, kayıt yok.
				'callback'            => function () {
					$g = FLXL_Language_Service::visitor_country();
					$res = flx_rest_nocache( new WP_REST_Response( array( 'country' => $g->country ) ) );
					$res->header( 'CDN-Cache-Control', 'no-store' );
					$res->header( 'Vary', 'CF-IPCountry' );
					do_action( 'litespeed_control_set_nocache', 'flx-lang geo' );
					return $res;
				},
			)
		);
	}
);

/**
 * Öneri bandı metinleri, hedef dilde (ziyaretçinin dili; sayfanın dili değil).
 */
function flxl_suggest_texts__lazy() {
	$key  = 'flxl_suggest_texts_' . md5( FLXL_VERSION . wp_json_encode( flxl_languages() ) );
	$data = get_transient( $key );
	if ( is_array( $data ) ) {
		return $data;
	}
	$data = array();
	foreach ( flxl_languages() as $code => $l ) {
		$switched = switch_to_locale( flxl_language_locale( $code ) );
		$data[ $code ] = array(
			/* translators: %s: language name, e.g. English */
			'msg'  => sprintf( __( 'This page is available in %s.', 'flx-lang' ), $l['name'] ),
			/* translators: %s: language name */
			'go'   => sprintf( __( 'Switch to %s', 'flx-lang' ), $l['name'] ),
			'stay' => __( 'Stay on this version', 'flx-lang' ),
			'close' => __( 'Close', 'flx-lang' ),
		);
		if ( $switched ) {
			restore_previous_locale();
		}
	}
	set_transient( $key, $data, WEEK_IN_SECONDS );
	return $data;
}

/** Country is a fallback hint when no supported browser language is available. No IP lookup or storage. */
function flxl_country_languages__lazy() {
    $groups = array(
        'tr' => 'TR', 'de' => 'DE AT LI',
        'es' => 'ES MX AR BO CL CO CR CU DO EC GT HN NI PA PE PR PY SV UY VE GQ',
        'fr' => 'FR BE LU MC CI SN BF BJ CD CG GA GN ML NE TD TG',
        'pt-br' => 'BR PT AO MZ CV GW ST TL', 'ja' => 'JP', 'zh' => 'CN TW HK MO SG',
        'ar' => 'SA AE EG JO LB SY IQ QA KW BH OM YE PS MA DZ TN LY SD MR', 'ru' => 'RU BY KZ KG',
    );
    $map = array();
    foreach ( $groups as $language => $countries ) { foreach ( explode( ' ', $countries ) as $country ) { $map[ $country ] = $language; } }
    return (array) apply_filters( 'flxl_country_languages', $map );
}
