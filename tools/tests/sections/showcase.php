<?php
/**
 * Showcase of the page sections, for looking at and for gates.mjs. Writes pages and invented demo content on a
 * test site; never run it on a site somebody uses.
 *
 *     wp eval-file tools/tests/sections/showcase.php --path=<test site>
 *
 * Pages: /sections-showcase/ every type × look × tone, /sections-home/ a home page of eight sections,
 * /sections-long/ every text at its limit, /sections-bare/ only what is required, /sections-rtl/ Arabic,
 * /sections-attack/ hostile attributes, and /sections-<type>/ every look of one type.
 */

defined( 'ABSPATH' ) || exit;
require_once ABSPATH . 'wp-admin/includes/image.php';
require_once ABSPATH . 'wp-admin/includes/file.php';

wp_set_current_user( (int) ( get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0] ?? 0 ) );

/* ---------- Demo content of an invented association ---------- */

$ids = array_filter( (array) get_option( 'flxt_demo', array() ), 'wp_attachment_is_image' );
if ( ! $ids ) {
	$grounds = array( array( 201, 150, 98, 92, 60, 44 ), array( 126, 160, 140, 34, 58, 50 ), array( 170, 186, 200, 48, 64, 88 ), array( 240, 236, 228, 214, 190, 160 ), array( 150, 140, 180, 50, 44, 80 ) );
	foreach ( array( array( 2000, 1300 ), array( 1400, 1700 ), array( 1800, 1200 ), array( 1200, 1500 ), array( 1200, 1500 ), array( 1600, 1000 ) ) as $i => $size ) {
		$im = imagecreatetruecolor( $size[0], $size[1] );
		$g  = $grounds[ $i % 5 ];
		for ( $y = 0; $y < $size[1]; $y++ ) {
			$t = $y / $size[1];
			imageline( $im, 0, $y, $size[0], $y, imagecolorallocate( $im, (int) ( $g[0] + ( $g[3] - $g[0] ) * $t ), (int) ( $g[1] + ( $g[4] - $g[1] ) * $t ), (int) ( $g[2] + ( $g[5] - $g[2] ) * $t ) ) );
		}
		mt_srand( $i ); // phpcs:ignore WordPress.WP.AlternativeFunctions.rand_seeding_mt_srand
		for ( $n = 0; $n < 9; $n++ ) {
			$r = mt_rand( 160, 620 ); // phpcs:ignore WordPress.WP.AlternativeFunctions.rand_mt_rand
			imagefilledellipse( $im, mt_rand( 0, $size[0] ), mt_rand( (int) ( $size[1] * .3 ), $size[1] ), $r, (int) ( $r * 1.25 ), imagecolorallocatealpha( $im, mt_rand( 40, 250 ), mt_rand( 40, 230 ), mt_rand( 40, 210 ), 80 ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.rand_mt_rand
		}
		$file = wp_upload_dir()['path'] . "/sections-demo-$i.jpg";
		imagejpeg( $im, $file, 84 );
		$id = wp_insert_attachment( array( 'post_mime_type' => 'image/jpeg', 'post_title' => "Sections demo $i", 'post_status' => 'inherit' ), $file );
		wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $file ) );
		update_post_meta( $id, '_wp_attachment_image_alt', 'Volunteers at a long table' );
		$ids[] = $id;
	}
	update_option( 'flxt_demo', $ids, false );
}
$ids = array_values( $ids );
update_option(
	'flx_profile',
	array(
		'name'        => 'Open Table',
		'legal_name'  => 'Open Table Solidarity Association',
		'founded'     => '2009',
		'tax_office'  => 'Harbour Tax Office',
		'tax_no'      => '1234567890',
		'address'     => "12 Harbour Street\n34000 Istanbul, Türkiye",
		'phone'       => '+90 212 555 01 23',
		'whatsapp'    => '+90 530 555 01 23',
		'email'       => 'hello@example.org',
		'map_url'     => 'https://www.openstreetmap.org/',
		'iban'        => 'TR330006100519786457841326',
		'bank_name'   => 'Example Bank',
		'bank_holder' => 'Open Table Solidarity Association',
	)
);
update_option( 'woocommerce_bacs_accounts', array( array( 'account_name' => 'Open Table Solidarity Association', 'bank_name' => 'Harbour Bank', 'iban' => 'DE89370400440532013000', 'bic' => 'COBADEFFXXX' ) ) );
foreach ( array( 'Forty flats are warm again', 'The mobile clinic adds two villages to its route', 'Twelve new scholarships for the autumn term', 'What we spent in the third quarter', 'A Friday in the kitchen' ) as $i => $title ) {
	if ( ! get_page_by_path( 'demo-post-' . $i, OBJECT, 'post' ) ) {
		$id = wp_insert_post(
			array(
				'post_type'    => 'post',
				'post_status'  => 'publish',
				'post_title'   => $title,
				'post_name'    => 'demo-post-' . $i,
				'post_excerpt' => 'The boiler was replaced in four days. Three families stayed with neighbours, and everybody is home again before the first snow of the year.',
				'post_content' => '<!-- wp:paragraph --><p>Text.</p><!-- /wp:paragraph -->',
				'post_date'    => gmdate( 'Y-m-d H:i:s', time() - $i * 6 * DAY_IN_SECONDS ),
			)
		);
		if ( $i < 4 ) {
			set_post_thumbnail( $id, $ids[ $i ] );
		}
	}
}
if ( class_exists( 'FLXB_Types' ) && ! FLXB_Types::get_by_slug( 'meals' ) ) {
	foreach ( array( array( 'Hot meals', 'meals', 'One portion for somebody who cannot cook today.', 4, 50000 ), array( 'Scholarships', 'scholarships', 'A month of support for a student from ninth grade to graduation.', 40, 120000 ), array( 'Mobile clinic', 'clinic', 'Fuel, medicine and a nurse for a day on the road.', 25, 0 ) ) as $i => $t ) {
		FLXB_Types::save( array( 'title' => $t[0], 'slug' => $t[1], 'description' => $t[2], 'status' => 'active', 'currency' => 'EUR', 'goal_amount' => $t[4], 'image_id' => $ids[ $i ], 'allow_free' => 1, 'options' => array( array( 'key' => 'one', 'label' => 'One', 'price' => $t[3], 'active' => 1 ) ) ) );
	}
	foreach ( flxb_get_types() as $t ) {
		set_transient( 'flxb_progress_' . $t['id'], array( 'currency' => 'EUR', 'raised' => 31200.0, 'gifts' => 410, 'donors' => 288, 'other' => array() ), DAY_IN_SECONDS * 30 );
	}
}
if ( class_exists( 'FLXF_Blocks' ) && ! FLXBK_Section_Sources::forms() ) {
	FLXF_Blocks::save(
		0,
		'Write to us',
		array(
			array( 'type' => 'form', 'steps' => '1', 'formName' => 'Write to us', 'email' => '', 'trackingCode' => '1', 'button_single_text' => 'Send' ),
			array( 'id_' => '1', 'dataId' => '1', 'type' => 'step', 'name' => 'Write to us', 'step' => '1', 'amount' => '1' ),
			array( 'id_' => 'n1', 'dataId' => 'n1-id', 'type' => 'text', 'name' => 'Your name', 'required' => '1', 'step' => '1', 'amount' => '2' ),
			array( 'id_' => 'e1', 'dataId' => 'e1-id', 'type' => 'email', 'name' => 'E-mail', 'required' => '1', 'step' => '1', 'amount' => '3' ),
			array( 'id_' => 'm1', 'dataId' => 'm1-id', 'type' => 'textarea', 'name' => 'Message', 'required' => '1', 'step' => '1', 'amount' => '4' ),
		)
	);
}
if ( function_exists( 'flxs_save_event' ) && ! flxs_get_events() ) {
	foreach ( array( array( 'Planting day at the lake', 21, '10:00', 'Lake meadow, north gate', 2000, 640, 0 ), array( 'Winter table for the whole street', 5, '18:30', 'Harbour hall', 0, 0, 1 ), array( 'Course: repairing instead of buying', 60, '', '', 0, 0, null ), array( 'Autumn planting day', -40, '09:30', 'Old quarry', 500, 512, 3 ) ) as $e ) {
		$made = flxs_save_event( array( 'name' => $e[0], 'event_date' => gmdate( 'Y-m-d', time() + $e[1] * DAY_IN_SECONDS ), 'event_time' => $e[2], 'loc_name' => $e[3], 'loc_map' => '' !== $e[3] ? 'https://www.openstreetmap.org/' : '', 'target' => $e[4], 'base_count' => $e[5], 'image_id' => null === $e[6] ? 0 : $ids[ $e[6] ], 'summary' => 'Bring warm gloves; spades, soup and tea are there. Children are welcome with an adult.', 'create_post' => 1 ) );
		echo is_wp_error( $made ) ? $made->get_error_message() . "\n" : '';
	}
}
$target = get_page_by_path( 'sections-target' );
$target = $target ? $target->ID : wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Donate', 'post_name' => 'sections-target' ) );
$forms  = array_keys( FLXBK_Section_Sources::forms() );

/* ---------- Data ---------- */

$n = 0;
/** The type's sample with what a sample cannot carry: pictures, a video, a form, a page of this site. */
$full = static function ( array $fields, array $data ) use ( &$full, &$n, $ids, $target, $forms ): array {
	foreach ( $fields as $k => $f ) {
		if ( 'image' === $f['type'] ) {
			$data[ $k ] = array( 'id' => $ids[ $n++ % count( $ids ) ] );
		} elseif ( 'video' === $f['type'] ) {
			$data[ $k ] = array( 'url' => 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' );
		} elseif ( 'form' === $f['type'] && $forms ) {
			$data[ $k ] = $forms[0];
		} elseif ( 'page' === $k ) {
			$data[ $k ] = array( 'page' => $target );
		} elseif ( 'caption' === $k ) {
			$data[ $k ] = 'The kitchen on a Friday morning, before the doors open';
		} elseif ( 'list' === $f['type'] ) {
			foreach ( $data[ $k ] ?? array() as $i => $row ) {
				$data[ $k ][ $i ] = $full( $f['fields'], $row );
			}
		}
	}
	return $data;
};
/** Every text at its limit, in a language with long words. */
$long = static function ( array $fields ) use ( &$long, $ids, $target, $forms ): array {
	$words = 'Donaudampfschifffahrtsgesellschaft Nachbarschaftsunterstützungsverein für gegenseitige Hilfe und Lebensmittelverteilung in den Außenbezirken ';
	$data  = array();
	foreach ( $fields as $k => $f ) {
		switch ( $f['type'] ) {
			case 'text':
			case 'textarea':
			case 'rich':
				$data[ $k ] = trim( mb_substr( str_repeat( $words, 20 ), 0, $f['max'] ) );
				break;
			case 'link':
				$data[ $k ] = array( 'page' => $target, 'label' => 'Jetzt mit einer regelmäßigen Spende unterstützen' );
				break;
			case 'image':
				$data[ $k ] = array( 'id' => $ids[0] );
				break;
			case 'icon':
				$data[ $k ] = 'heart';
				break;
			case 'form':
				$data[ $k ] = $forms[0] ?? null;
				break;
			case 'list':
				$data[ $k ] = array_fill( 0, min( 7, $f['max'] ), $long( $f['fields'] ) );
				break;
		}
	}
	return array_filter( $data, static fn( $v ): bool => null !== $v );
};
/** Only what the schema requires. */
$bare = static function ( array $fields ) use ( &$bare ): array {
	$data = array();
	foreach ( $fields as $k => $f ) {
		if ( 'list' === $f['type'] && $f['min'] > 0 ) {
			$data[ $k ] = array( $bare( $f['fields'] ) );
		} elseif ( $f['required'] && isset( FLXBK_Section_Schema::MAX_TEXT[ $f['type'] ] ) ) {
			$data[ $k ] = 'Kitchen';
		}
	}
	return $data;
};
/** The sample with every word in Arabic. */
$arabic = static function ( array $data ) use ( &$arabic ): array {
	$words = array( 'نطبخ كل يوم ونوصل الطعام إلى الأبواب', 'مطبخ الحي', 'تبرع الآن', 'نحن متطوعون من الحي نعمل معاً منذ عام ٢٠٠٩ ونقدم الطعام والمنح الدراسية والرعاية الصحية', 'اتصل بنا' );
	foreach ( $data as $k => $v ) {
		if ( is_array( $v ) ) {
			$data[ $k ] = $arabic( $v );
		} elseif ( is_string( $v ) && ! in_array( $k, array( 'icon', 'url', 'iban', 'swift', 'phone', 'email', 'number', 'value', 'columns', 'side', 'ratio', 'height', 'order', 'type', 'span', 'level' ), true ) && preg_match( '/[a-z]{3}/i', $v ) && ( str_contains( $v, ' ' ) || preg_match( '/^[A-Z]/', $v ) ) ) {
			$data[ $k ] = mb_strlen( $v ) > 60 ? $words[3] : $words[ crc32( $v ) % 3 ];
		}
	}
	return $data;
};
$section = static function ( string $type, string $look, string $tone, array $data ): string {
	static $i = 0;
	$void     = 'free' !== $type;
	return FLXBK_Section_Block::comment( array( 'type' => $type, 'look' => $look, 'tone' => $tone, 'key' => $type . '-' . ( ++$i ), 'data' => $data, 'align' => 'full' ), $void )
		. ( $void ? '' : "\n<!-- wp:paragraph -->\n<p>Any block can stand here, on the ground of the section, with <a href=\"/\">links</a>.</p>\n<!-- /wp:paragraph -->\n<!-- /wp:flx/section -->" ) . "\n\n";
};
$save = static function ( string $slug, string $title, string $content ): void {
	$old = get_page_by_path( $slug );
	$id  = wp_insert_post( wp_slash( array( 'ID' => $old ? $old->ID : 0, 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => $title, 'post_name' => $slug, 'post_content' => $content, 'page_template' => 'page-full' ) ), true );
	echo $id instanceof WP_Error ? $id->get_error_message() . "\n" : str_pad( (string) $id, 6 ) . get_permalink( $id ) . '  ' . substr_count( $content, '<!-- wp:flx/section' ) . " sections\n";
};

/* ---------- Pages ---------- */

$all   = '';
$most  = '';
$least = '';
$rtl   = '';
foreach ( FLXBK_Section_Registry::slugs() as $type ) {
	$def = FLXBK_Section_Registry::definition( $type );
	$one = '';
	foreach ( array_keys( $def['looks'] ) as $k => $look ) {
		$look = (string) $look;
		$n    = $k;
		$data = $full( $def['fields'], $def['example'] );
		foreach ( $def['tones'] as $tone ) {
			$all .= $section( $type, $look, $tone, $data );
		}
		$tone   = $def['tones'][ $k % count( $def['tones'] ) ];
		$one   .= $section( $type, $look, $tone, $data );
		$most  .= $section( $type, $look, $tone, $long( $def['fields'] ) );
		$least .= $section( $type, $look, $tone, $bare( $def['fields'] ) );
		$rtl   .= $section( $type, $look, $tone, $arabic( $data ) );
	}
	$save( 'sections-' . $type, 'Sections: ' . $type, $one );
}
$save( 'sections-showcase', 'Sections: showcase', $all );
$save( 'sections-long', 'Sections: long words', $most );
$save( 'sections-bare', 'Sections: missing data', $least );
$save( 'sections-rtl', 'Sections: right to left', $rtl );

$home = '';
$n    = 0;
foreach ( FLXBK_Section_Pages::all()['home']['sections'] as $row ) {
	$def   = FLXBK_Section_Registry::definition( $row['type'] );
	$home .= $section( $row['type'], $row['look'], $row['tone'], array_merge( $full( $def['fields'], $def['example'] ), $row['data'] ?? array() ) );
}
$save( 'sections-home', 'Sections: home page', $home );

/*
 * Hostile attributes, written straight to the database: what an old backup, an import or a hole in another
 * plugin could leave behind. The page must draw it harmlessly.
 */
$x      = '"><img src=x onerror=window.flxHacked=1><script>window.flxHacked=1</script>';
$attack = '';
foreach ( FLXBK_Section_Registry::slugs() as $type ) {
	$def  = FLXBK_Section_Registry::definition( $type );
	$evil = static function ( array $fields ) use ( &$evil, $x ): array {
		$data = array( '__proto__' => $x );
		foreach ( $fields as $k => $f ) {
			$data[ $k ] = match ( $f['type'] ) {
				'link'   => array( 'url' => "java\tscript:window.flxHacked=1", 'label' => $x, 'page' => $x ),
				'image'  => array( 'id' => $x, 'alt' => $x, 'url' => 'javascript:1' ),
				'video'  => array( 'url' => 'https://www.youtube.com/watch?v=aqz-KE-bpKQ"onload="window.flxHacked=1' ),
				'list'   => array( $evil( $f['fields'] ), $x, null, 7 ),
				'query'  => array( 'type' => $x, 'count' => 1e9, 'category' => array( $x ), 'order' => $x ),
				'number' => 'NaN',
				'rich'   => '<a href="javascript:window.flxHacked=1" onclick="window.flxHacked=1">x</a><b style="position:fixed;inset:0">y</b>' . $x,
				default  => $x,
			};
		}
		return $data;
	};
	$attack .= FLXBK_Section_Block::comment( array( 'type' => $type, 'look' => $x, 'tone' => 'base;}body{display:none', 'pad' => $x, 'hide' => $x, 'align' => $x, 'key' => $x, 'anchor' => $x, 'className' => 'a" onmouseover="window.flxHacked=1', 'data' => $evil( $def['fields'] ) ) ) . "\n";
}
$attack .= '<!-- wp:flx/section {"type":"' . str_repeat( 'x', 90 ) . '"} /-->' . "\n<!-- wp:flx/section {\"type\":\"../../wp-config\"} /-->\n<!-- wp:flx/section {\"type\":[1],\"data\":\"x\"} /-->\n<!-- wp:flx/section /-->\n";
$attack .= FLXBK_Section_Block::comment( array( 'type' => 'text', 'key' => 'big', 'data' => array( 'heading' => str_repeat( 'A', 2000000 ) ) ) );
$save( 'sections-attack', 'Sections: hostile data', '' );
$GLOBALS['wpdb']->update( $GLOBALS['wpdb']->posts, array( 'post_content' => $attack ), array( 'ID' => get_page_by_path( 'sections-attack' )->ID ) );
clean_post_cache( get_page_by_path( 'sections-attack' )->ID );
