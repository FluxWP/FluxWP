<?php
/**
 * Bloklardaki site içi bağlantılar: İngilizce sayfada "/hakkimizda/" bağlantısı İngilizce karşılığa
 * (yoksa yedek gösterimde /en/hakkimizda/) gider. Menü (core/navigation-link), düğme ve metin
 * bağlantıları için; tema koduna dokunmadan çalışır.
 *
 * @flx-lazy
 * @package flx-lang
 */

defined( 'ABSPATH' ) || exit;

/**
 * Site içi adresi istek dilindeki karşılığına çevirir.
 */
function flxl_translate_url__lazy( $url, $code = '' ) {
	static $memo = array();
	$code = $code ? $code : flxl_current_language();
	$url  = (string) $url;
	$key  = $code . '|' . $url;
	if ( isset( $memo[ $key ] ) ) {
		return $memo[ $key ];
	}
	$out = $url;
	$rel = '/' === substr( $url, 0, 1 ) && '//' !== substr( $url, 0, 2 );
	if ( ! $rel && ! flxl_is_internal( $url ) ) {
		return $memo[ $key ] = $url; // Site dışı.
	}
	$abs = flxl_url_for_language( $url, flxl_default_language() );
	$path = (string) wp_parse_url( $abs, PHP_URL_PATH );
	$base = flxl_root_path();
	if ( '' !== $base && 0 === strpos( $path, $base ) ) {
		$path = substr( $path, strlen( $base ) );
	}
	if ( flxl_path_is_neutral( $path ) ) {
		return $memo[ $key ] = $url;
	}
	$full = $rel ? flxl_root() . substr( $abs, strlen( $base ) ) : $abs;
	$id   = flxl_raw(
		function () use ( $full ) {
			return url_to_postid( $full );
		}
	);
	if ( $id ) {
		$target = flxl_get_translation( $id, $code, true );
		$link   = get_permalink( $target ? $target : $id );
		if ( $link ) {
			$tail = '';
			$q    = wp_parse_url( $url, PHP_URL_QUERY );
			$f    = wp_parse_url( $url, PHP_URL_FRAGMENT );
			if ( $q ) {
				$tail .= '?' . $q;
			}
			if ( $f ) {
				$tail .= '#' . $f;
			}
			$out = $link . $tail;
			if ( $rel ) {
				$out = (string) wp_make_link_relative( $out );
			}
		}
	} else {
		$out = flxl_url_for_language( $url, $code );
	}
	return $memo[ $key ] = $out;
}
