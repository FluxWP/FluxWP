<?php
/**
 * Test pages for section types: every look in every tone, with sample, long, short, missing and Arabic words.
 *
 *   wp --path=<disposable site> --user=1 eval-file tools/tests/theme/sections-seed.php [type,type …]
 *
 * Prints { "type/kind": "/path/" }, which sections.mjs opens. Pages are called flx-test-<type>-<kind> and are written over.
 */

defined( 'ABSPATH' ) || exit( 1 );
if ( ! class_exists( 'FLXBK_Section_Registry' ) ) {
	fwrite( STDERR, "Flux Blocks with the section engine is needed.\n" );
	exit( 1 );
}

$types  = isset( $args[0] ) && '' !== $args[0] ? explode( ',', $args[0] ) : FLXBK_Section_Registry::slugs();
$images = get_posts( array( 'post_type' => 'attachment', 'post_mime_type' => array( 'image/jpeg', 'image/png', 'image/webp' ), 'post_status' => 'inherit', 'numberposts' => 12, 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'ASC' ) );
$form   = array_key_first( FLXBK_Section_Sources::forms() );
$words  = array(
	'long'  => 'Gönüllülerimizin hazırladığı sıcak yemekler hafta içi her gün üç yüz yirmi komşumuza ulaşıyor ve Çekoslovakyalılaştıramadıklarımızdan söz ediliyor; ',
	'short' => 'İyi',
	'ar'    => 'نطبخ كل يوم وجبة ساخنة لثلاثمائة وعشرين من جيراننا في الحي ونوصلها إلى بيوتهم ',
);

$fill = static function ( array $fields, string $kind, int $n = 0 ) use ( &$fill, $images, $form, $words ): array {
	$out = array();
	foreach ( $fields as $key => $f ) {
		if ( 'missing' === $kind && ! $f['required'] && 'list' !== $f['type'] && 'form' !== $f['type'] ) {
			continue;
		}
		switch ( $f['type'] ) {
			case 'text':
			case 'textarea':
			case 'rich':
				$text = 'missing' === $kind ? 'Yalnız gerekli alan' : $words[ $kind ];
				if ( 'long' === $kind || 'ar' === $kind ) {
					$max  = 'ar' === $kind ? min( $f['max'], 90 ) : $f['max'];
					$text = rtrim( mb_substr( str_repeat( $text, (int) ceil( $max / mb_strlen( $text ) ) ), 0, $max ) );
				}
				$out[ $key ] = $text;
				break;
			case 'image':
				if ( $images ) {
					$out[ $key ] = array( 'id' => $images[ $n % count( $images ) ] );
				}
				break;
			case 'icon':
				$out[ $key ] = array( 'heart', 'leaf', 'users' )[ $n % 3 ];
				break;
			case 'video':
				$out[ $key ] = array( 'url' => 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' );
				break;
			case 'link':
				$out[ $key ] = array( 'url' => '/', 'label' => 'short' === $kind ? 'Aç' : rtrim( mb_substr( $words[ 'ar' === $kind ? 'ar' : 'long' ], 0, 34 ) ) );
				break;
			case 'form':
				if ( $form ) {
					$out[ $key ] = $form;
				}
				break;
			case 'list':
				$count       = min( $f['max'], max( $f['min'], array( 'long' => 5, 'short' => 2, 'missing' => 3, 'ar' => 3 )[ $kind ] ) );
				$out[ $key ] = array_map( static fn( int $i ): array => $fill( $f['fields'], $kind, $i ), range( 0, max( 1, $count ) - 1 ) );
		}
	}
	return $out;
};

/** The sample of a type, with pictures, a video and a form where it has places for them. */
$sample = static function ( array $def ) use ( $fill, $images, $form ): array {
	$data = $def['example'];
	foreach ( $def['fields'] as $key => $f ) {
		if ( 'form' === $f['type'] && $form ) {
			$data[ $key ] = $form;
		} elseif ( 'image' === $f['type'] && $images ) {
			$data[ $key ] = array( 'id' => $images[0] );
		} elseif ( 'list' === $f['type'] ) {
			$rows = $data[ $key ] ?? array_fill( 0, 7, array() );
			foreach ( $rows as $i => $row ) {
				foreach ( $f['fields'] as $k => $g ) {
					if ( 'image' === $g['type'] && $images ) {
						$rows[ $i ][ $k ] = array( 'id' => $images[ $i % count( $images ) ] );
					} elseif ( 'video' === $g['type'] ) {
						$rows[ $i ][ $k ] = array( 'url' => 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' );
					} elseif ( ! isset( $row[ $k ] ) && 'title' === $k && 'image' === ( $f['fields']['image']['type'] ?? '' ) && 0 === $i % 2 ) {
						$rows[ $i ][ $k ] = 'Mutfakta bir perşembe';
					}
				}
			}
			$data[ $key ] = $rows;
		}
	}
	return $data;
};

$urls = array();
foreach ( $types as $type ) {
	$def = FLXBK_Section_Registry::definition( $type );
	if ( null === $def ) {
		continue;
	}
	foreach ( array( 'sample', 'long', 'short', 'missing', 'ar' ) as $kind ) {
		$data    = 'sample' === $kind ? $sample( $def ) : $fill( $def['fields'], $kind );
		$content = '';
		$n       = 0;
		foreach ( array_keys( $def['looks'] ) as $look ) {
			foreach ( 'sample' === $kind ? $def['tones'] : array( $def['tones'][ $n % count( $def['tones'] ) ] ) as $tone ) {
				$content .= '<!-- wp:flx/section ' . serialize_block_attributes( array( 'type' => $type, 'look' => (string) $look, 'tone' => $tone, 'data' => $data, 'key' => $type . '-' . ++$n, 'align' => 'full' ) ) . " /-->\n\n";
			}
			++$n;
		}
		$slug = 'flx-test-' . $type . '-' . $kind;
		$old  = get_page_by_path( $slug );
		$id   = wp_insert_post( wp_slash( array( 'ID' => $old ? $old->ID : 0, 'post_type' => 'page', 'post_status' => 'publish', 'post_name' => $slug, 'post_title' => "$type $kind", 'post_content' => $content ) ) );
		$urls[ "$type/$kind" ] = (string) wp_parse_url( get_permalink( $id ), PHP_URL_PATH );
	}
}
echo wp_json_encode( $urls, JSON_UNESCAPED_SLASHES );
