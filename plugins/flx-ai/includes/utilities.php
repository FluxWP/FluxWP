<?php
/**
 * Flux Utilities (0.38.0): HTML/SVG → PNG ve HTML → PDF, tarayıcısız harici servis
 * (FluxWP/docker-wordpress images/qr-scan; Hostinger Node.js app ya da Docker). Paylaşımlı sunucuda
 * Chromium çalışmadığı için Gotenberg'in yerine geçer; ayar: Flux AI & MCP › Ayarlar › Görseller.
 *
 * Sıra (flxai_widget_renderer): Flux Utilities → Gotenberg → Imagick (yalnız SVG). Genişlik, yükseklik
 * ve ölçek panelden gelir (render_width / render_height / render_scale); çağıran verirse onunki geçer.
 * Metin satırları genişliğe göre kayar, yükseklik 0 ise görsel içerik kadar uzar.
 *
 * Herkese açık işlevler: flxai_utilities_ready(), flxai_render_png( $html, $args ), flxai_render_pdf( $html, $args ).
 *
 * @flx-lazy
 * @package FLX_AI
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/helpers.php';

/** Servis adresi ayarlı mı? */
function flxai_utilities_ready__lazy() {
	return '' !== trim( (string) flxai_setting( 'utilities_url', '' ) );
}

/** Panelden varsayılan ölçüler: array( width, height, scale ). */
function flxai_render_defaults__lazy() {
	return array(
		'width'  => max( 240, min( 2400, (int) flxai_setting( 'render_width', 720 ) ) ),
		'height' => max( 0, min( 8000, (int) flxai_setting( 'render_height', 0 ) ) ),
		'scale'  => max( 1, min( 3, (int) flxai_setting( 'render_scale', 2 ) ) ),
	);
}

/**
 * Servise JSON gönderir, dosyayı döndürür.
 *
 * @param string $path  /render/png | /render/pdf.
 * @param array  $body  İstek gövdesi.
 * @param array  $conf  url, key (boşsa kayıtlı ayarlar; "Test et" kaydetmeden dener).
 * @return array|WP_Error array( mime, data, via, ms )
 */
function flxai_utilities_post( $path, array $body, array $conf = array() ) {
	$base = isset( $conf['url'] ) && '' !== $conf['url'] ? (string) $conf['url'] : (string) flxai_setting( 'utilities_url', '' );
	$key  = isset( $conf['key'] ) && '' !== $conf['key'] ? (string) $conf['key'] : (string) flxai_setting( 'key_utilities', '' );
	if ( '' === trim( $base ) ) {
		return new WP_Error( 'flxai_utilities_off', __( 'No Flux Utilities address is set: Flux AI & MCP › Settings › Visuals.', 'flx-ai' ) );
	}
	$t = microtime( true );
	$r = wp_remote_post(
		untrailingslashit( trim( $base ) ) . $path,
		array(
			'timeout' => 45,
			'headers' => array(
				'Content-Type'  => 'application/json',
				'Authorization' => 'Bearer ' . $key,
			),
			'body'    => (string) wp_json_encode( $body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ),
		)
	);
	if ( is_wp_error( $r ) ) {
		/* translators: %s: error */
		return new WP_Error( 'flxai_render_http', sprintf( __( 'Could not reach the visual renderer: %s', 'flx-ai' ), $r->get_error_message() ) );
	}
	$code = (int) wp_remote_retrieve_response_code( $r );
	$data = (string) wp_remote_retrieve_body( $r );
	$mime = strtolower( trim( explode( ';', (string) wp_remote_retrieve_header( $r, 'content-type' ) )[0] ) );
	if ( 401 === $code ) {
		return new WP_Error( 'flxai_render_auth', __( 'Flux Utilities rejected the key.', 'flx-ai' ) );
	}
	if ( 404 === $code ) {
		return new WP_Error( 'flxai_render_old', __( 'This Flux Utilities service has no renderer yet; update it to 1.2.0 or later.', 'flx-ai' ) );
	}
	if ( 200 !== $code || 'application/json' === $mime || strlen( $data ) < 50 ) {
		$j   = json_decode( $data, true );
		$msg = is_array( $j ) && ! empty( $j['message'] ) ? ' ' . (string) $j['message'] : '';
		/* translators: 1: HTTP code, 2: service message */
		return new WP_Error( 'flxai_render_failed', sprintf( __( 'Could not convert the visual (HTTP %1$d).%2$s', 'flx-ai' ), $code, mb_substr( $msg, 0, 300 ) ) );
	}
	return array(
		'mime' => $mime,
		'data' => $data,
		'via'  => 'utilities',
		'ms'   => (int) round( ( microtime( true ) - $t ) * 1000 ),
	);
}

/** Dosyaları (ad => array( bytes, mime )) servis biçimine çevirir; yazı tiplerini servis kendi taşır. */
function flxai_utilities_files( array $files ) {
	$out = array();
	foreach ( $files as $n => $f ) {
		$mime = (string) ( $f[1] ?? '' );
		if ( 0 === strpos( $mime, 'font/' ) && preg_match( '/^(figtree|caveat)-/', (string) $n ) ) {
			continue;
		}
		$out[ (string) $n ] = array(
			'data' => base64_encode( (string) ( $f[0] ?? '' ) ), // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode
			'mime' => $mime,
		);
	}
	return $out;
}

/**
 * HTML (ya da SVG) → PNG / JPEG / WebP.
 *
 * @param string $html HTML parça ya da belge; `svg` => true ise SVG.
 * @param array  $args width, height (0 = içerik kadar), scale, format (png|jpeg|webp), quality, files, css, background, svg (bool), conf (url, key).
 * @return array|WP_Error array( mime, data, via, ms )
 */
function flxai_render_png__lazy( $html, array $args = array() ) {
	$d    = flxai_render_defaults();
	$body = array(
		! empty( $args['svg'] ) ? 'svg' : 'html' => (string) $html,
		'scale'  => isset( $args['scale'] ) ? (float) $args['scale'] : $d['scale'],
		'format' => in_array( $args['format'] ?? '', array( 'png', 'jpeg', 'webp' ), true ) ? $args['format'] : 'png',
		'lang'   => substr( determine_locale(), 0, 2 ),
	);
	// SVG'de genişlik verilmezse SVG'nin kendi genişliği kullanılır.
	if ( isset( $args['width'] ) || empty( $args['svg'] ) ) {
		$body['width'] = (int) ( $args['width'] ?? $d['width'] );
	}
	$h = isset( $args['height'] ) ? (int) $args['height'] : ( empty( $args['svg'] ) ? $d['height'] : 0 );
	if ( $h > 0 ) {
		$body['height'] = $h;
	}
	foreach ( array( 'quality', 'css', 'background', 'color' ) as $k ) {
		if ( isset( $args[ $k ] ) && '' !== $args[ $k ] ) {
			$body[ $k ] = $args[ $k ];
		}
	}
	if ( ! empty( $args['files'] ) ) {
		$body['files'] = flxai_utilities_files( (array) $args['files'] );
	}
	return flxai_utilities_post( '/render/png', $body, (array) ( $args['conf'] ?? array() ) );
}

/**
 * HTML → PDF. Sayfalar kendiliğinden akar; tek sabit sayfa için viewport (sertifika, dua kartı).
 *
 * @param string $html HTML parça ya da belge.
 * @param array  $args size (a4|a5|letter… ya da array( width, height ) px), landscape, margin (px ya da array),
 *                     header, footer (HTML; <span class="pageNumber"></span> / <span class="totalPages"></span>),
 *                     viewport (array( width, height )), title, css, files.
 * @return array|WP_Error array( mime => application/pdf, data, via, ms )
 */
function flxai_render_pdf( $html, array $args = array() ) {
	$body = array(
		'html' => (string) $html,
		'lang' => substr( determine_locale(), 0, 2 ),
	);
	foreach ( array( 'size', 'landscape', 'margin', 'header', 'footer', 'viewport', 'title', 'css', 'background' ) as $k ) {
		if ( isset( $args[ $k ] ) && '' !== $args[ $k ] ) {
			$body[ $k ] = $args[ $k ];
		}
	}
	if ( ! empty( $args['files'] ) ) {
		$body['files'] = flxai_utilities_files( (array) $args['files'] );
	}
	$res = flxai_utilities_post( '/render/pdf', $body, (array) ( $args['conf'] ?? array() ) );
	if ( ! is_wp_error( $res ) && '%PDF' !== substr( $res['data'], 0, 4 ) ) {
		return new WP_Error( 'flxai_render_failed', __( 'The renderer did not return a PDF.', 'flx-ai' ) );
	}
	return $res;
}

/** Ayar ekranındaki "Test et" örneği: başlık, kayan metin, tablo ve QR (genişliğin etkisi görünsün). */
function flxai_utilities_sample() {
	$acc = function_exists( 'flxa_accent' ) ? flxa_accent() : '#1F2937';
	return '<div style="padding:20px">'
		. '<div style="display:flex;align-items:center;gap:16px;margin-bottom:12px">'
		. '<div style="flex:1"><div style="font-size:22px;font-weight:700;color:' . esc_attr( $acc ) . '">Flux Utilities</div>'
		. '<div style="color:#66727e">' . esc_html__( 'Image renderer works', 'flx-ai' ) . ' · ğüşıöç ĞÜŞİÖÇ</div></div>'
		. '<div data-qr="' . esc_attr( home_url( '/' ) ) . '" style="width:64px"></div></div>'
		. '<p style="margin:0 0 12px">' . esc_html__( 'This paragraph wraps at the width you set: a narrower width gives more lines and a taller image.', 'flx-ai' ) . '</p>'
		. '<table style="width:100%;border-collapse:collapse;font-size:14px"><tr style="background:' . esc_attr( $acc ) . ';color:#fff"><th style="text-align:left;padding:6px 8px">#</th><th style="text-align:left;padding:6px 8px">' . esc_html__( 'Name', 'flx-ai' ) . '</th><th style="text-align:right;padding:6px 8px">' . esc_html__( 'Amount', 'flx-ai' ) . '</th></tr>'
		. '<tr><td style="padding:6px 8px;border-bottom:1px solid #e3e6ea">1</td><td style="padding:6px 8px;border-bottom:1px solid #e3e6ea">Şükrü Öztürk</td><td style="padding:6px 8px;border-bottom:1px solid #e3e6ea;text-align:right">8.500 TL</td></tr>'
		. '<tr><td style="padding:6px 8px">2</td><td style="padding:6px 8px">İlknur Çağlayan</td><td style="padding:6px 8px;text-align:right">8.500 TL</td></tr></table></div>';
}
