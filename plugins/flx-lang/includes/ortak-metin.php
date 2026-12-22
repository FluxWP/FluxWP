<?php
/**
 * Paylaşılan sayfaların metinleri: sayfa her dilde aynı kayıttır (flxl_shared_post_ids), metni dile göre değişir.
 *
 * Flux Blocks bölümlerinin (sayfada, header ve footer'da) çevrilebilir metinleri ve menü adları varsayılan dilde
 * yazılır; başka dilde açılan sayfada görüntülenirken sözlükten çevrilir. Karşılığı olmayan metin yazıldığı gibi kalır.
 * Sözlükte önce sitenin kendi karşılığı (seçenek `flxl_words`: dil => [ metin => karşılığı ]), yoksa `flxl_word`
 * filtresiyle gelen (ör. ön ayar eklentisinin kataloğu) kullanılır. Kendi kaydı olan çeviriler (ayrı sayfa) değişmez.
 *
 * @package flx-lang
 */

defined( 'ABSPATH' ) || exit;

const FLXL_WORD_BLOCKS = array( 'flx/section', 'core/navigation-link', 'core/navigation-submenu' );

/** Metnin sözlükteki anahtarı: baştaki, sondaki ve art arda boşluklar ile HTML kodlaması fark etmez. */
function flxl_word_key( $text ) {
	return trim( (string) preg_replace( '/\s+/u', ' ', html_entity_decode( (string) $text, ENT_QUOTES | ENT_HTML5, 'UTF-8' ) ) );
}

/**
 * Sitenin kendi sözlüğü.
 *
 * @return array<string,mixed> anahtar => karşılığı
 */
function flxl_words( $code ) {
	$all = get_option( 'flxl_words', array() );
	$own = is_array( $all ) ? ( $all[ $code ] ?? array() ) : array();
	return is_array( $own ) ? $own : array();
}

/** Metnin verilen dildeki karşılığı; yoksa ''. */
function flxl_word( $text, $code = '' ) {
	$code = '' === (string) $code ? flxl_current_language() : (string) $code;
	$key  = flxl_word_key( $text );
	if ( '' === $key || $code === flxl_default_language() ) {
		return '';
	}
	$own = flxl_words( $code )[ $key ] ?? '';
	/** Varsayılan dildeki bir metnin karşılığı (sitenin sözlüğünde yoksa ''). Ön ayar eklentileri kataloglarını buradan verir. */
	$word = is_string( $own ) && '' !== $own ? $own : apply_filters( 'flxl_word', '', $key, $code );
	return is_string( $word ) ? $word : '';
}

/**
 * Sitenin sözlüğüne yazar; boş karşılık kaydı siler.
 *
 * @param array<string,mixed> $words metin => karşılığı
 */
function flxl_save_words( $code, array $words ) {
	if ( ! flxl_is_language( $code ) || $code === flxl_default_language() ) {
		return false;
	}
	$all = get_option( 'flxl_words', array() );
	$all = is_array( $all ) ? $all : array();
	$own = flxl_words( $code );
	foreach ( $words as $text => $word ) {
		$key = flxl_word_key( $text );
		if ( '' === $key || ! is_string( $word ) ) {
			continue;
		}
		$word = trim( wp_kses_post( $word ) );
		if ( '' === $word ) {
			unset( $own[ $key ] );
		} else {
			$own[ $key ] = $word;
		}
	}
	$all[ $code ] = $own;
	update_option( 'flxl_words', array_filter( $all ), false );
	return true;
}

/** Blok işaretlemesindeki bölüm metinlerini istek dilindeki karşılıklarıyla değiştirir. */
function flxl_translate_words( $content, $code = '' ) {
	if ( ! is_string( $content ) || false === strpos( $content, 'wp:flx/section' ) ) {
		return $content;
	}
	$found = array();
	foreach ( (array) apply_filters( 'flx_content_strings', array(), $content ) as $path => $text ) {
		$word = flxl_word( $text, $code );
		if ( '' !== $word ) {
			$found[ $path ] = $word;
		}
	}
	return $found ? apply_filters( 'flx_content_set_strings', $content, $found ) : $content;
}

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

/** Menünün üst sırası render_block_data'dan geçmez: adlar menü çizilmeden değişir. */
function flxl_translate_menu( $links ) {
	foreach ( $links as $link ) {
		if ( ! $link instanceof WP_Block ) {
			continue;
		}
		$word = 'flx/section' !== $link->name && in_array( $link->name, FLXL_WORD_BLOCKS, true ) ? flxl_word( $link->parsed_block['attrs']['label'] ?? '' ) : '';
		if ( '' !== $word ) {
			$link->parsed_block['attrs']['label'] = $word;
			$link->attributes                     = array_merge( $link->attributes, array( 'label' => $word ) );
		}
		flxl_translate_menu( $link->inner_blocks );
	}
}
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

/** Sayfanın düz metni (Flux SEO açıklaması, sohbet botu) ve soru-cevap verisi de aynı dilde. */
add_filter(
	'flx_readable_content',
	static function ( $content ) {
		return flxl_words_wanted() ? flxl_translate_words( $content ) : $content;
	},
	5
);
add_filter(
	'flxseo_faq_items',
	static function ( $items, $post = null ) {
		if ( ! $items || ! $post instanceof WP_Post || ! flxl_words_wanted() ) {
			return $items;
		}
		$plain = static fn( $html ): string => flxl_word_key( wp_strip_all_tags( str_replace( '<br>', ' ', (string) $html ) ) );
		$words = array();
		foreach ( (array) apply_filters( 'flx_content_strings', array(), $post->post_content ) as $text ) {
			$word = flxl_word( $text );
			if ( '' !== $word ) {
				$words[ $plain( $text ) ] = $plain( $word );
			}
		}
		foreach ( (array) $items as $i => $row ) {
			foreach ( is_array( $row ) ? $row : array() as $k => $text ) {
				$items[ $i ][ $k ] = $words[ $plain( $text ) ] ?? $text;
			}
		}
		return $items;
	},
	20,
	2
);

/**
 * Paylaşılan yerlerdeki metinler ve verilen dildeki karşılıkları.
 *
 * @param int $id Sayfa; 0 = header, footer ve menüler.
 * @return list<array{text:string,translation:string,own:bool}>
 */
function flxl_shared_texts( $id, $code ) {
	$contents = array();
	if ( $id ) {
		$contents[] = (string) get_post_field( 'post_content', $id, 'raw' );
	} else {
		foreach ( get_block_templates( array(), 'wp_template_part' ) as $part ) {
			$contents[] = (string) $part->content;
		}
		foreach ( get_posts( array( 'post_type' => 'wp_navigation', 'post_status' => 'publish', 'numberposts' => 50 ) ) as $menu ) {
			$contents[] = $menu->post_content;
		}
	}
	$texts = array();
	foreach ( $contents as $content ) {
		foreach ( (array) apply_filters( 'flx_content_strings', array(), $content ) as $text ) {
			$texts[] = $text;
		}
		if ( ! $id && preg_match_all( '/<!--\s+wp:navigation-(?:link|submenu)\s+(\{.*?\})\s+\/?-->/s', $content, $m ) ) {
			foreach ( $m[1] as $json ) {
				$texts[] = (string) ( json_decode( $json, true )['label'] ?? '' );
			}
		}
	}
	$own = flxl_words( $code );
	$out = array();
	foreach ( $texts as $text ) {
		$key = flxl_word_key( $text );
		if ( '' !== $key && ! isset( $out[ $key ] ) ) {
			$out[ $key ] = array(
				'text'        => $text,
				'translation' => flxl_word( $text, $code ),
				'own'         => isset( $own[ $key ] ),
			);
		}
	}
	return array_values( $out );
}
