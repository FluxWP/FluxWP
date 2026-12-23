<?php
/**
 * IndexNow: yayınlanan/güncellenen sayfalar Bing, Yandex, Seznam, Naver ve (Bing üzerinden) DuckDuckGo'ya anında bildirilir.
 * Anahtar dosyası /<anahtar>.txt adresinden sunulur; kurulum gerekmez.
 *
 * @flx-lazy transition_post_status, update_option_flxseo, update_option_blog_public
 * @flx-lazy-order 8
 * @package flx-seo
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const FLXSEO_INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

/** Site başına sabit anahtar (ilk istekte üretilir).
 * @return string
 */
function flxseo_indexnow_key__lazy() {
	$key = (string) get_option( 'flxseo_indexnow_key' );
	if ( ! preg_match( '/^[a-f0-9]{32}$/', $key ) ) {
		$key = md5( wp_generate_password( 32, false ) . home_url() );
		update_option( 'flxseo_indexnow_key', $key, true );
	}
	return $key;
}

/**
 * @return bool
 */
function flxseo_indexnow_enabled__lazy() {
	if ( ! flxseo_opt( 'indexnow' ) || ! get_option( 'blog_public' ) || wp_get_environment_type() === 'local' ) {
		return false;
	}
	$host = (string) wp_parse_url( home_url(), PHP_URL_HOST );
	return '' !== $host && ! preg_match( '/^(localhost|127\.|10\.|192\.168\.)|\.(local|test)$/', $host );
}

/**
 * Adresleri gönderir (en çok 10.000). Engellemesiz değilse sonucu döner.
 *
 * @param string[] $urls     Adresler.
 * @param bool     $blocking Sonuç beklensin mi.
 * @return true|WP_Error
 */
function flxseo_indexnow_send__lazy( $urls, $blocking = false ) {
	$host = (string) wp_parse_url( home_url(), PHP_URL_HOST );
	$urls = array_values( array_unique( array_filter( (array) $urls, fn( $u ) => wp_parse_url( $u, PHP_URL_HOST ) === $host ) ) );
	if ( ! $urls ) {
		return new WP_Error( 'flxseo_indexnow_empty', __( 'No URLs to submit.', 'flx-seo' ) );
	}
	$key = flxseo_indexnow_key();
	$r   = wp_remote_post(
		FLXSEO_INDEXNOW_ENDPOINT,
		array(
			'blocking' => $blocking,
			'timeout'  => $blocking ? 20 : 3,
			'headers'  => array( 'Content-Type' => 'application/json; charset=utf-8' ),
			'body'     => wp_json_encode(
				array(
					'host'        => $host,
					'key'         => $key,
					'keyLocation' => home_url( '/' . $key . '.txt' ),
					'urlList'     => array_slice( $urls, 0, 10000 ),
				)
			),
		)
	);
	if ( is_wp_error( $r ) ) {
		return $r;
	}
	if ( $blocking ) {
		$code = (int) wp_remote_retrieve_response_code( $r );
		update_option( 'flxseo_indexnow_last', array( 'time' => time(), 'code' => $code, 'count' => count( $urls ) ), false );
		if ( $code >= 400 ) {
			/* translators: %d: HTTP durum kodu */
			return new WP_Error( 'flxseo_indexnow_http', sprintf( __( 'IndexNow returned %d.', 'flx-seo' ), $code ) );
		}
	}
	return true;
}

/** Bir yazının bildirilecek adresleri (Flux Lang diğer dillerdeki karşılıklarını ekleyebilir). */
function flxseo_indexnow_post_urls( $post ) {
	$post = get_post( $post );
	if ( ! $post || 'publish' !== $post->post_status || ! in_array( $post->post_type, flxseo_post_types(), true ) || ! is_post_type_viewable( $post->post_type ) ) {
		return array();
	}
	if ( flxseo_get( $post->ID, 'noindex' ) || post_password_required( $post ) ) {
		return array();
	}
	// Sepet, ödeme ve Hesabım sayfaları (ve alt sayfaları, ör. order-received) noindex ise bildirilmez.
	if ( flxseo_opt( 'noindex_shop' ) && 'page' === $post->post_type ) {
		$shop = array_filter( array_map( 'intval', array( get_option( 'woocommerce_cart_page_id' ), get_option( 'woocommerce_checkout_page_id' ), get_option( 'woocommerce_myaccount_page_id' ) ) ) );
		if ( $shop && array_intersect( array_merge( array( (int) $post->ID ), array_map( 'intval', get_post_ancestors( $post ) ) ), $shop ) ) {
			return array();
		}
	}
	return (array) apply_filters( 'flxseo_indexnow_urls', array( get_permalink( $post ) ), $post );
}

add_action(
	'transition_post_status',
	function ( $new, $old, $post ) {
		if ( ! flxseo_indexnow_enabled() || wp_is_post_revision( $post ) || wp_is_post_autosave( $post ) ) {
			return;
		}
		if ( 'publish' === $new ) {
			// Kalıcı bağlantı ve meta kaydı bitsin diye adres istek sonunda hesaplanır.
			add_action(
				'shutdown',
				function () use ( $post ) {
					flxseo_indexnow_queue( flxseo_indexnow_post_urls( $post->ID ) );
				},
				5
			);
		} elseif ( 'publish' === $old ) {
			// Yayından kalkan sayfa da bildirilir (arama motoru 404'ü görüp çıkarır).
			flxseo_indexnow_queue( array( get_permalink( $post ) ) );
		}
	},
	10,
	3
);

/** Tüm site: yayındaki tüm içerik adresleri (Ayarlar'daki "Tüm siteyi bildir" düğmesi).
 * @return list<string>
 */
function flxseo_indexnow_all_urls__lazy() {
	$urls = array( home_url( '/' ) );
	$ids  = get_posts(
		array(
			'post_type'      => flxseo_post_types(),
			'post_status'    => 'publish',
			'posts_per_page' => 9000,
			'fields'         => 'ids',
			'has_password'   => false,
			'no_found_rows'  => true,
		)
	);
	foreach ( $ids as $id ) {
		$urls = array_merge( $urls, flxseo_indexnow_post_urls( $id ) );
	}
	// Kategori arşivleri (etiketler noindex ise atlanır).
	$taxes = array_filter( array( 'category', 'product_cat', flxseo_opt( 'noindex_tags' ) ? '' : 'post_tag' ), 'taxonomy_exists' );
	if ( $taxes ) {
		$terms = get_terms(
			array(
				'taxonomy'   => array_values( $taxes ),
				'hide_empty' => true,
				'number'     => 500,
			)
		);
		foreach ( is_wp_error( $terms ) ? array() : $terms as $t ) {
			$link = get_term_link( $t );
			if ( ! is_wp_error( $link ) ) {
				$urls[] = $link;
			}
		}
	}
	return array_values( array_unique( (array) apply_filters( 'flxseo_indexnow_all_urls', $urls ) ) );
}

/** IndexNow yeniden açılınca ya da site arama motorlarına açılınca ilk bildirim tekrarlanır. */
add_action(
	'update_option_flxseo',
	function ( $old, $new ) {
		if ( empty( $old['indexnow'] ) && ! empty( $new['indexnow'] ) ) {
			delete_option( 'flxseo_indexnow_init' );
			delete_transient( 'flxseo_indexnow_init_lock' );
		}
	},
	10,
	2
);
add_action(
	'update_option_blog_public',
	function ( $old, $new ) {
		if ( ! $old && $new ) {
			delete_option( 'flxseo_indexnow_init' );
			delete_transient( 'flxseo_indexnow_init_lock' );
		}
	},
	10,
	2
);
