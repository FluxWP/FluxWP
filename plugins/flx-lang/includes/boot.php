<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-lang
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/baglanti.php ---------- */

/**
 * Menü bağlantıları (attribute içinde).
 */
add_filter(
	'render_block_data',
	function ( $block ) {
		if ( flxl_current_language() === flxl_default_language() || flxl_is_backend() ) {
			return $block;
		}
		if ( in_array( $block['blockName'] ?? '', array( 'core/navigation-link', 'core/navigation-submenu', 'core/home-link' ), true ) && ! empty( $block['attrs']['url'] ) ) {
			$block['attrs']['url'] = flxl_translate_url( $block['attrs']['url'] );
		}
		return $block;
	},
	20
);

/**
 * Yaprak blokların HTML'indeki href'ler.
 */
add_filter(
	'render_block',
	function ( $html, $block ) {
		static $containers = array( 'core/template-part', 'core/post-content', 'core/block', 'core/pattern', 'core/navigation', 'core/query', 'core/post-template' );
		if ( '' === $html || ! empty( $block['innerBlocks'] ) || false === strpos( $html, 'href=' ) || in_array( $block['blockName'] ?? '', $containers, true ) ) {
			return $html;
		}
		if ( flxl_current_language() === flxl_default_language() || flxl_is_backend() ) {
			return $html;
		}
		if ( in_array( $block['blockName'] ?? '', (array) apply_filters( 'flxl_skip_link_blocks', array( 'flx-lang/secici', 'fluxwp/dil-secici' ) ), true ) ) {
			return $html;
		}
		$host = preg_quote( (string) preg_replace( '#^https?:#', '', flxl_root() ), '#' );
		return preg_replace_callback(
			'#<a\s[^>]*>#i',
			function ( $tag ) use ( $host ) {
				// Dil seçici ve hreflang'lı bağlantılar bilerek başka dile gider.
				if ( false !== stripos( $tag[0], 'hreflang=' ) || false !== stripos( $tag[0], 'data-flxl' ) ) {
					return $tag[0];
				}
				return preg_replace_callback(
					'#\bhref=(["\'])((?:https?:' . $host . ')?/[^"\'\s]*)\1#i',
					function ( $m ) {
						if ( 0 === strpos( $m[2], '//' ) && ! flxl_is_internal( $m[2] ) ) {
							return $m[0];
						}
						if ( flxl_url_language( $m[2] ) !== flxl_default_language() ) {
							return $m[0]; // Zaten önekli.
						}
						return 'href=' . $m[1] . esc_url( flxl_translate_url( $m[2] ) ) . $m[1];
					},
					$tag[0]
				);
			},
			$html
		);
	},
	20,
	2
);

/* ---------- includes/gorsel.php ---------- */

/**
 * İçerik ve şablon görselleri (wp-image-<ID> sınıflı img; kapak bloğu dahil).
 */
add_filter(
	'wp_content_img_tag',
	function ( $img, $context, $id ) {
		if ( ! $id || ! flxl_front_lang_active() ) {
			return $img;
		}
		$alt = flxl_image_alt( $id );
		$v   = flxl_image_variant( $id );
		if ( $v ) {
			$size = preg_match( '/\bsize-([a-z0-9_-]+)/i', $img, $m ) ? $m[1] : 'full';
			$src  = wp_get_attachment_image_src( $v, $size );
			if ( $src ) {
				$img = preg_replace( '/\ssrc="[^"]*"/', ' src="' . esc_url( $src[0] ) . '"', $img, 1 );
				$img = preg_replace( '/\s(srcset|sizes)="[^"]*"/', '', $img );
				$set = wp_get_attachment_image_srcset( $v, $size );
				if ( $set ) {
					$img = str_replace( '<img ', '<img srcset="' . esc_attr( $set ) . '" sizes="' . esc_attr( (string) wp_get_attachment_image_sizes( $v, $size ) ) . '" ', $img );
				}
				if ( ! empty( $src[1] ) && ! empty( $src[2] ) ) {
					$img = preg_replace( '/\swidth="\d+"/', ' width="' . (int) $src[1] . '"', $img );
					$img = preg_replace( '/\sheight="\d+"/', ' height="' . (int) $src[2] . '"', $img );
				}
				$img = preg_replace( '/\bwp-image-' . (int) $id . '\b/', 'wp-image-' . (int) $v, $img );
			}
		}
		if ( '' !== $alt ) {
			$img = preg_match( '/\salt="[^"]*"/', $img )
				? preg_replace( '/\salt="[^"]*"/', ' alt="' . esc_attr( $alt ) . '"', $img, 1 )
				: str_replace( '<img ', '<img alt="' . esc_attr( $alt ) . '" ', $img );
		}
		return $img;
	},
	20,
	3
);

/**
 * Kapak (cover) bloğunda arka plan url() olarak verilmişse.
 */
add_filter(
	'render_block_core/cover',
	function ( $html, $block ) {
		$id = (int) ( $block['attrs']['id'] ?? 0 );
		if ( ! $id || ! flxl_front_lang_active() || ! empty( $block['attrs']['useFeaturedImage'] ) ) {
			return $html;
		}
		$v = flxl_image_variant( $id );
		if ( ! $v ) {
			return $html;
		}
		$old = wp_get_attachment_url( $id );
		$new = wp_get_attachment_url( $v );
		return ( $old && $new ) ? str_replace( $old, $new, $html ) : $html;
	},
	20,
	2
);

/* ---------- includes/icerik.php ---------- */

const FLXL_TAX = 'flxl_lang';
function flxl_register_taxonomy() {
	register_taxonomy(
		FLXL_TAX,
		flxl_post_types(),
		array(
			'public'             => false,
			'show_ui'            => false,
			'show_in_rest'       => false,
			'hierarchical'       => false,
			'rewrite'            => false,
			'query_var'          => false,
			'show_admin_column'  => false,
			'label'              => 'Flux Lang',
		)
	);
}

// Tema içerik türlerini (proje, etkinlik) init'te kaydeder; taksonomi onlardan sonra bağlanır.
add_action( 'init', 'flxl_register_taxonomy', 99 );
foreach ( array( 'deleted_post', 'trashed_post', 'untrashed_post' ) as $flxl_hook ) {
	add_action(
		$flxl_hook,
		function ( $id ) {
			if ( get_post_meta( $id, '_flxl_group', true ) || doing_action( 'deleted_post' ) ) {
				flxl_index_flush();
			}
		}
	);
}

/**
 * Sorgudaki türlerden en az biri çevrilebilir mi.
 */
function flxl_query_has_translatable( WP_Query $q ) {
	$pt = $q->get( 'post_type' );
	if ( empty( $pt ) ) {
		if ( $q->is_search() ) {
			return true;
		}
		if ( $q->is_tax() || $q->is_category() || $q->is_tag() ) {
			return true;
		}
		$pt = array( 'post' );
	}
	if ( 'any' === $pt ) {
		return true;
	}
	return (bool) array_intersect( (array) $pt, flxl_post_types() );
}

function flxl_pre_get_posts( WP_Query $q ) {
	$lang = $q->get( 'flxl_lang' );
	if ( 'all' === $lang || $q->get( 'flxl_skip' ) ) {
		return;
	}
	// Sorguda dil açıkça istendiyse (REST ?lang=, MCP, yönetim süzgeci) yedek gösterim yok.
	$strict = (bool) $lang && ! $q->get( 'flxl_fallback' );
	if ( ! $lang ) {
		if ( flxl_is_backend() ) {
			return; // Yönetimde liste filtresi admin.php'de.
		}
		if ( ( ( defined( 'REST_REQUEST' ) && REST_REQUEST ) || flxl_is_graphql_request() ) && ! flxl_is_explicit() ) {
			return;
		}
		// Tekil içerik çözümü süzülmez; dil uyuşmazlığı template_redirect'te yönlendirilir.
		// Yazılar sayfası (page_for_posts) tekil değil, yazı listesidir: süzülür.
		$posts_page = $q->is_main_query() && $q->is_posts_page;
		foreach ( $posts_page ? array() : array( 'p', 'page_id', 'name', 'pagename', 'attachment', 'attachment_id', 'post__in', 'preview', 'subpost', 'subpost_id' ) as $k ) {
			if ( $q->get( $k ) ) {
				return;
			}
		}
		if ( $q->is_main_query() && ( $q->is_singular() || $q->is_404() ) ) {
			return;
		}
		$lang = flxl_current_language();
	}
	if ( ! flxl_is_language( $lang ) || ! flxl_query_has_translatable( $q ) ) {
		return;
	}
	list( $clause, $exclude ) = flxl_lang_query_parts( $lang, $strict ? false : null );
	if ( $clause ) {
		$tq = $q->get( 'tax_query' );
		$q->set( 'tax_query', $tq ? array( 'relation' => 'AND', $tq, $clause ) : array( $clause ) );
	}
	if ( $exclude ) {
		$q->set( 'post__not_in', array_merge( (array) $q->get( 'post__not_in' ), $exclude ) );
	}
}

add_action( 'pre_get_posts', 'flxl_pre_get_posts', 20 );
foreach ( array( 'page_on_front', 'page_for_posts', 'woocommerce_shop_page_id', 'woocommerce_cart_page_id', 'woocommerce_checkout_page_id', 'woocommerce_myaccount_page_id', 'woocommerce_terms_page_id', 'wp_page_for_privacy_policy' ) as $flxl_opt ) {
	add_filter( 'option_' . $flxl_opt, 'flxl_page_option_filter' );
}
function flxl_filter_permalink( $url, $post ) {
	$post = get_post( $post );
	if ( ! $post ) {
		return $url;
	}
	if ( 'page' === $post->post_type ) {
		$front = flxl_front_page_language( $post->ID );
		if ( '' !== $front ) {
			return flxl_url_for_language( trailingslashit( flxl_root() ), $front );
		}
	}
	$lang = flxl_link_language( $post );
	return '' === $lang ? $url : flxl_url_for_language( $url, $lang );
}

add_filter( 'post_link', 'flxl_filter_permalink', 20, 2 );
add_filter( 'page_link', 'flxl_filter_permalink', 20, 2 );
add_filter(
	'get_pages',
	function ( $pages ) {
		if ( is_array( $pages ) && ! flxl_is_backend() ) {
			flxl_prime_languages( wp_list_pluck( $pages, 'ID' ) );
		}
		return $pages;
	},
	20
);

add_action(
	'template_redirect',
	function () {
		if ( is_preview() || is_feed() || is_robots() || is_trackback() || ! is_singular() ) {
			return;
		}
		$post = get_queried_object();
		if ( ! $post instanceof WP_Post || ! flxl_is_translatable_type( $post->post_type ) || flxl_is_shared( $post->ID ) ) {
			return;
		}
		$cur  = flxl_current_language();
		$lang = flxl_post_language( $post );
		if ( $lang === $cur ) {
			return;
		}
		// Önek yoksa (varsayılan dil adresi) içerik kendi adresine; önek varsa o dildeki çevirisine.
		$tr = flxl_is_explicit() ? flxl_get_translation( $post->ID, $cur, true ) : 0;
		if ( $tr && (int) $tr !== (int) $post->ID ) {
			wp_safe_redirect( get_permalink( $tr ), 301 );
			exit;
		}
		if ( $lang === flxl_default_language() && flxl_fallback() && flxl_is_explicit() ) {
			return; // Yedek gösterim (kanonik Türkçe adres).
		}
		$target = flxl_strict_links(
			function () use ( $post ) {
				return get_permalink( $post );
			}
		);
		if ( $target && untrailingslashit( $target ) !== untrailingslashit( strtok( flxl_current_url(), '?' ) ) ) {
			wp_safe_redirect( $target, 301 );
			exit;
		}
	},
	5
);

/**
 * Yedek gösterimde içerik dilini işaretle (ekran okuyucu ve çeviri araçları için).
 */
add_filter(
	'the_content',
	function ( $html ) {
		if ( is_main_query() && in_the_loop() && flxl_is_fallback_view() && '' !== trim( $html ) ) {
			$lang = flxl_hreflang( flxl_post_language( get_queried_object() ) );
			return '<div lang="' . esc_attr( $lang ) . '" class="flxl-fallback">' . $html . '</div>';
		}
		return $html;
	},
	99
);

/* ---------- includes/oneri.php ---------- */

add_action(
	'wp_enqueue_scripts',
	function () {
		if ( count( flxl_languages() ) < 2 ) {
			return;
		}
		$mode = flxl_settings()['suggest'];
		wp_register_script( 'flxl-oneri', FLXL_URL . 'assets/js/oneri.js', array(), FLXL_VERSION, array( 'in_footer' => false ) );
		$alts = array();
		foreach ( flxl_switcher_items() as $i ) {
			$alts[ $i['code'] ] = $i['url'];
		}
		$cfg = array(
			'mode'    => in_array( $mode, array( 'banner', 'redirect' ), true ) && ! is_user_logged_in() ? $mode : 'off',
			'cur'     => flxl_current_language(),
			'explicit' => flxl_is_explicit(),
			'countries' => flxl_country_languages(),
			'def'     => flxl_default_language(),
			'to'      => flxl_settings()['suggest_to'],
			'home'    => array_values( array_map( 'strtoupper', (array) flxl_settings()['home_countries'] ) ),
			'alts'    => $alts,
			'geo'     => rest_url( 'flx-lang/v1/geo' ),
			'texts'   => 'off' === $mode ? array() : flxl_suggest_texts(),
			'path'    => COOKIEPATH ? COOKIEPATH : '/',
		);
		wp_add_inline_script( 'flxl-oneri', 'window.flxlData=' . wp_json_encode( $cfg ) . ';', 'before' );
		wp_enqueue_script( 'flxl-oneri' );
		if ( 'off' !== $cfg['mode'] ) {
			wp_enqueue_style( 'flxl-oneri', FLXL_URL . 'assets/css/oneri.css', array(), FLXL_VERSION );
		}
	}
);

/* ---------- includes/ortak-metin.php ---------- */

const FLXL_WORD_BLOCKS = array( 'flx/section', 'core/navigation-link', 'core/navigation-submenu' );
/** Bu istek çevrilmiş metin göstermeli mi (ön yüz, varsayılan dışında bir dil). */
function flxl_words_wanted() {
	return ! flxl_is_backend() && flxl_current_language() !== flxl_default_language();
}

add_filter(
	'render_block_data',
	static function ( $block ) {
		$name = $block['blockName'] ?? '';
		if ( ! in_array( $name, FLXL_WORD_BLOCKS, true ) || empty( $block['attrs'] ) || ! flxl_words_wanted() ) {
			return $block;
		}
		if ( 'flx/section' !== $name ) {
			$word = flxl_word( $block['attrs']['label'] ?? '' );
			if ( '' !== $word ) {
				$block['attrs']['label'] = $word;
			}
			return $block;
		}
		$was = get_comment_delimited_block_content( $name, $block['attrs'], '' );
		$now = flxl_translate_words( $was );
		if ( $now !== $was ) {
			$block['attrs'] = parse_blocks( $now )[0]['attrs'];
		}
		return $block;
	},
	5 // Temanın kendi kataloğundan önce.
);

add_filter(
	'block_core_navigation_render_inner_blocks',
	static function ( $links ) {
		if ( flxl_words_wanted() ) {
			flxl_translate_menu( $links );
		}
		return $links;
	},
	5
);
