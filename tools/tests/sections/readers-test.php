<?php
/**
 * What the other packages read of a page made of sections: Flux SEO (description, picture, check, FAQ),
 * the chat bot's text, WordPress excerpts, and Flux Lang's AI translation (the AI is scripted here).
 *
 *     wp eval-file tools/tests/sections/readers-test.php --path=<test site> --skip-plugins=flx-ai
 */

defined( 'ABSPATH' ) || exit;

$fails = 0;
$count = 0;
$ok    = static function ( bool $good, string $name, $more = null ) use ( &$fails, &$count ): void {
	++$count;
	if ( ! $good ) {
		++$fails;
		echo "FAIL  $name" . ( null === $more ? '' : "\n      " . ( is_string( $more ) ? $more : wp_json_encode( $more, JSON_UNESCAPED_UNICODE ) ) ) . "\n";
	}
};
$admin = (int) ( get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0] ?? 0 );
wp_set_current_user( $admin );
do_action( 'flx_lazy_load' ); // Readers of packages that load on their own hook only.

$GLOBALS['flx_ai_seen'] = array();
if ( ! function_exists( 'flxai_chat' ) ) {
	/** Scripted AI: JSON values get "EN " in front, markup gets its Merhaba turned into Hello. */
	function flxai_ready( $source = '' ) {
		return true;
	}
	function flxai_chat( array $messages, array $opts = array() ) {
		$text                     = (string) ( end( $messages )['content'] ?? '' );
		$GLOBALS['flx_ai_seen'][] = $text;
		if ( str_contains( $text, 'Return only valid JSON' ) ) {
			$json = (array) json_decode( (string) substr( $text, (int) strpos( $text, "\n" ) + 1 ), true );
			foreach ( $json as $k => $v ) {
				$json[ $k ] = '' === $v ? '' : 'EN ' . $v;
			}
			return array( 'content' => "```json\n" . wp_json_encode( $json ) . "\n```" );
		}
		return array( 'content' => str_replace( 'Merhaba', 'Hello', $text ) );
	}
}

$image = (int) ( get_posts( array( 'post_type' => 'attachment', 'post_mime_type' => 'image', 'numberposts' => 1, 'fields' => 'ids', 'post_status' => 'inherit' ) )[0] ?? 0 );
$block = static fn( array $a ): string => FLXBK_Section_Block::comment( $a + array( 'align' => 'full' ) );
$split = array(
	'type' => 'split',
	'key'  => 'story',
	'look' => 'video',
	'data' => array(
		'heading' => 'Hikâyemiz',
		'body'    => 'Mahallemizde her gün üç yüz kişilik yemek pişiriyoruz ve <strong>kapıya kadar</strong> götürüyoruz.',
		'image'   => array( 'id' => $image, 'alt' => 'Mutfakta gönüllüler', 'focal' => array( 'x' => 0.2, 'y' => 0.4 ) ),
	),
);
$faq   = array(
	'type' => 'faq',
	'key'  => 'sorular',
	'data' => array(
		'heading' => 'Sorular',
		'items'   => array(
			array( 'question' => 'Makbuz verilir mi?', 'answer' => 'Evet.<br><br><a href="/makbuz/">E-postayla</a> gelir.' ),
			array( 'question' => 'Boş' ),
		),
		'link'    => array( 'url' => '/iletisim/', 'label' => 'Bize yazın' ),
	),
);
$id    = (int) wp_insert_post(
	wp_slash(
		array(
			'post_type'    => 'page',
			'post_status'  => 'publish',
			'post_title'   => 'Okuyan paketler',
			'post_content' => $block( $split ) . "\n\n<!-- wp:paragraph -->\n<p>Merhaba dünya</p>\n<!-- /wp:paragraph -->\n\n" . $block( $faq ) . "\n\n<!-- wp:details -->\n<details class=\"wp-block-details\"><summary>Eski soru</summary><!-- wp:paragraph -->\n<p>Eski cevap</p>\n<!-- /wp:paragraph --></details>\n<!-- /wp:details -->",
		)
	)
);
$post  = get_post( $id );
$ok( $image > 0, 'the site has a picture to test with' );

/* ---------- Words ---------- */

$read = (string) apply_filters( 'flx_readable_content', $post->post_content, $post );
$ok( ! str_contains( $read, 'wp:flx/section' ) && str_contains( $read, 'Hikâyemiz</h' ) && str_contains( $read, '<p>Merhaba dünya</p>' ), 'readable content', $read );
$ok( 'plain <b>text</b>' === apply_filters( 'flx_readable_content', 'plain <b>text</b>', $post ), 'other content is not touched' );
$ok( str_contains( get_the_excerpt( $post ), 'üç yüz kişilik' ), 'excerpt', get_the_excerpt( $post ) );

/* ---------- Flux SEO ---------- */

if ( function_exists( 'flxseo_post_description' ) ) {
	$desc = flxseo_post_description( $post );
	$ok( str_starts_with( $desc, 'Mahallemizde her gün üç yüz kişilik yemek pişiriyoruz ve kapıya kadar götürüyoruz.' ), 'SEO description', $desc );
	$ok( $image === ( flxseo_image( $post )['id'] ?? 0 ), 'SEO picture comes from a section', flxseo_image( $post ) );
	$ok(
		array( array( 'Eski soru', 'Eski cevap' ), array( 'Makbuz verilir mi?', 'Evet. E-postayla gelir.' ) ) === flxseo_faq_items( $post ),
		'FAQ data: details blocks and FAQ sections',
		flxseo_faq_items( $post )
	);
	$codes = array_column( flxseo_audit_post( $post ), 'code' );
	$ok( ! in_array( 'h1', $codes, true ) && ! in_array( 'img_alt', $codes, true ), 'SEO check reads headings and alt texts', $codes );
	$plain = get_post( wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'x', 'post_content' => '<!-- wp:paragraph --><p>Only a short text without a question.</p><!-- /wp:paragraph -->' ) ) );
	$ok( array() === flxseo_faq_items( $plain ) && 'Only a short text without a question.' === flxseo_post_description( $plain ), 'a page without sections works as before' );
	wp_delete_post( $plain->ID, true );
} else {
	echo "skip  Flux SEO is off\n";
}

/* ---------- Chat bot ---------- */

if ( function_exists( 'flxcb_post_text' ) ) {
	$text = flxcb_post_text( $post );
	$ok( str_contains( $text, 'Makbuz verilir mi?' ) && str_contains( $text, 'Merhaba dünya' ) && ! str_contains( $text, '{' ), 'the chat bot reads the sections', $text );
} else {
	echo "skip  Flux AI Chatbot is off\n";
}

/* ---------- Translation ---------- */

$strings = apply_filters( 'flx_content_strings', array(), $post->post_content );
$ok(
	array( '0.heading', '0.body', '0.image.alt', '1.heading', '1.items.0.question', '1.items.0.answer', '1.items.1.question', '1.link.label' ) === array_values( array_intersect( array( '0.heading', '0.body', '0.image.alt', '1.heading', '1.items.0.question', '1.items.0.answer', '1.items.1.question', '1.link.label' ), array_keys( $strings ) ) ) && 8 === count( $strings ),
	'words of the sections by path',
	$strings
);
$ok( $post->post_content === apply_filters( 'flx_content_set_strings', $post->post_content, $strings ), 'the same words change nothing' );
$ok( $post->post_content === apply_filters( 'flx_content_set_strings', $post->post_content, array( '0.look' => 'x', '7.heading' => 'x', '0.image.id' => '9', '1.items.9.question' => 'x' ) ), 'unknown paths are ignored' );

if ( function_exists( 'flxl_ai_job_start' ) && flxl_is_language( 'en' ) && ! defined( 'FLXAI_VERSION' ) ) {
	$parts = flxl_split_content( $post->post_content );
	$ok( 4 === count( $parts ) && implode( '', $parts ) === $post->post_content, 'sections and other blocks are translated in separate parts', array_map( 'strlen', $parts ) );
	$job = flxl_ai_job_start( $id, 'en' );
	$ok( is_array( $job ), 'job starts', $job instanceof WP_Error ? $job->get_error_message() : null );
	$last = array();
	for ( $i = 0; $i < ( $job['steps'] ?? 0 ); $i++ ) {
		$last = flxl_ai_job_step( $job['job'], $i );
	}
	$ok( is_array( $last ) && $last['finished'] && array() === $last['errors'], 'job ends without errors', $last );
	$en     = get_post( $job['post_id'] );
	$blocks = array_values( array_filter( parse_blocks( $en->post_content ), static fn( array $b ): bool => null !== $b['blockName'] ) );
	$a      = $blocks[0]['attrs'] ?? array();
	$ok( 'EN Hikâyemiz' === ( $a['data']['heading'] ?? '' ) && 'EN Mutfakta gönüllüler' === ( $a['data']['image']['alt'] ?? '' ), 'section words are translated', $a );
	$ok( $split['look'] === ( $a['look'] ?? '' ) && 'story' === ( $a['key'] ?? '' ) && $image === ( $a['data']['image']['id'] ?? 0 ) && 0.2 === ( $a['data']['image']['focal']['x'] ?? 0 ), 'everything else stays', $a );
	$b = $blocks[2]['attrs']['data'] ?? array();
	$ok( 'EN Evet.<br><br><a href="/makbuz/">E-postayla</a> gelir.' === ( $b['items'][0]['answer'] ?? '' ) && '/iletisim/' === ( $b['link']['url'] ?? '' ) && 'EN Bize yazın' === ( $b['link']['label'] ?? '' ), 'links and tags stay', $b );
	$ok( str_contains( $en->post_content, '<p>Hello dünya</p>' ) && 4 === count( $blocks ), 'other blocks are translated as before', $en->post_content );
	$ok( ! array_filter( $GLOBALS['flx_ai_seen'], static fn( string $t ): bool => str_contains( $t, 'wp:flx/section' ) ), 'the AI never sees section markup' );

	// A free section keeps its inner blocks, which are translated around it.
	$free = '<!-- wp:flx/section {"type":"free","data":{"heading":"Serbest"}} -->' . "\n<!-- wp:paragraph -->\n<p>Merhaba</p>\n<!-- /wp:paragraph -->\n<!-- /wp:flx/section -->";
	$t    = flxl_ai_translate_markup( $free, 'tr', 'en' );
	$ok( is_string( $t ) && str_contains( $t, '"heading":"EN Serbest"' ) && str_contains( $t, '<p>Hello</p>' ) && ! str_contains( $t, 'flxl:' ) && str_ends_with( $t, '<!-- /wp:flx/section -->' ), 'free section', $t );
	wp_delete_post( $en->ID, true );
} else {
	echo "skip  Flux Lang is off, has no English, or Flux AI is on\n";
}

wp_delete_post( $id, true );
echo $fails ? "$fails of $count FAILED\n" : "$count checks passed\n";
exit( $fails ? 1 : 0 );
