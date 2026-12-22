<?php
/**
 * Section service: types, read, patch (dry and written), conflicts, preview links, REST and MCP tools.
 *
 *     wp eval-file tools/tests/sections/service-test.php --path=<test site>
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
$say    = static fn( $r ): string => $r instanceof WP_Error ? $r->get_error_code() . ': ' . $r->get_error_message() : 'no error';
$status = static fn( $r ): int => $r instanceof WP_Error ? (int) $r->get_error_data()['status'] : 200;
$admin  = (int) ( get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0] ?? 0 );
wp_set_current_user( $admin );
switch_to_locale( 'en_US' );
$S = 'FLXBK_Section_Service';

$quote   = "<!-- wp:quote {\"className\":\"a\"} -->\n<blockquote class=\"wp-block-quote a\"><!-- wp:paragraph -->\n<p>Untouched  &amp; \"exact\"</p>\n<!-- /wp:paragraph --></blockquote>\n<!-- /wp:quote -->";
$intro   = '<!-- wp:flx/section {"type":"text","key":"intro","data":{"heading":"About us","items":[{"body":"One"}]},"align":"full"} /-->';
$cards   = '<!-- wp:flx/section {"type":"cards","look":"icon","data":{"heading":"Programmes","items":[{"title":"Kitchen"},{"title":"School","text":"old"},{"title":"Clinic"}]},"align":"full"} /-->';
$gone    = '<!-- wp:flx/section {"type":"from-another-plugin","data":{"x":1}} /-->';
$content = $intro . "\n\n" . $quote . "\n\n" . $cards . "\n\n" . $gone;
$id      = wp_insert_post( wp_slash( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Service test', 'post_content' => $content ) ) );

/* ---------- Types and reading ---------- */

$types = $S::types();
$ok( count( $types ) === count( FLXBK_Section_Registry::slugs() ) && array() === $S::types( 'nope' ), 'types' );
$ok( 'object' === $types[0]['jsonSchema']['type'] && isset( $types[0]['jsonSchema']['properties']['heading'] ), 'a type has the JSON Schema of its data' );
$page = $S::read( $id );
$ok( array( 'section', 'block', 'section', 'section' ) === array_column( $page['items'], 'kind' ), 'a page is a list of sections and blocks', $page['items'] );
$ok( array( 'intro', '', 'cards', 'from-another-plugin' ) === array_column( $page['items'], 'key' ), 'sections without a key get one', array_column( $page['items'], 'key' ) );
$ok( '“Programmes” (Cards)' === $page['items'][2]['title'] && ! $page['items'][3]['known'], 'names, unknown type', $page['items'][2]['title'] );
$ok( 'Untouched & "exact"' === $page['items'][1]['summary'], 'other blocks: a few words', $page['items'][1]['summary'] );
$base = $page['base'];

/* ---------- Changing ---------- */

$r = $S::patch( $id, array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'items.2.title' => 'Mobile clinic' ) ) ) );
$ok( array( '“Programmes” (Cards), Card 3: Title changed' ) === array_column( $r['changes'], 'message' ) && ! $r['written'], 'one field of one card', $r instanceof WP_Error ? $say( $r ) : $r['changes'] );
$ok( 'items.2.title' === $r['changes'][0]['path'] && 'Clinic' === $r['changes'][0]['before'] && 'Mobile clinic' === $r['changes'][0]['after'], 'path, before and after' );
$ok( get_post( $id )->post_content === $content, 'a dry run writes nothing' );
$ok( str_starts_with( $r['content'], $intro . "\n\n" . $quote . "\n\n" ) && str_ends_with( $r['content'], "\n\n" . $gone ), 'everything else is byte for byte the same', $r['content'] );
$ok( 'School' === $r['items'][2]['data']['items'][1]['title'] && 'old' === $r['items'][2]['data']['items'][1]['text'], 'the other cards stay' );

$r = $S::patch( $id, array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'items.0.title' => 'x' ) ) ), false );
$ok( 400 === $status( $r ), 'writing needs base', $say( $r ) );
$r = $S::patch( $id, array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'items.0.title' => 'x' ) ) ), false, 'ffffffffffffffff' );
$ok( 409 === $status( $r ), 'an old base is a conflict', $say( $r ) );
$ok( get_post( $id )->post_content === $content, 'nothing was written' );

$r = $S::patch(
	$id,
	array(
		array( 'op' => 'update', 'key' => 'cards', 'look' => 'list', 'tone' => 'soft', 'data' => array( 'intro' => 'Four <b>programmes</b><script>1</script>', 'items' => array( array( 'title' => 'School', 'text' => 'old' ), array( 'title' => 'Kitchen' ), array( 'title' => 'Clinic' ) ) ) ),
		array( 'op' => 'add', 'type' => 'cards', 'key' => 'reasons', 'after' => 'intro', 'data' => array( 'heading' => 'Why us', 'items' => array( array( 'title' => 'Open books', 'link' => array( 'page' => $id, 'label' => 'Read' ) ) ) ) ),
		array( 'op' => 'move', 'key' => 'cards', 'at' => 'start' ),
		array( 'op' => 'remove', 'key' => 'from-another-plugin' ),
	),
	false,
	$base
);
$ok( ! $r instanceof WP_Error && $r['written'], 'several operations are written', $say( $r ) );
$words = $r instanceof WP_Error ? array() : array_column( $r['changes'], 'message' );
$ok(
	array(
		'“Programmes” (Cards): Introduction was filled in',
		'“Programmes” (Cards): the order of Cards changed',
		'“Programmes” (Cards): look changed from “Icon” to “Rows”',
		'“Programmes” (Cards): tone changed from “Page colour” to “Soft”',
		'“Why us” (Cards): added',
		'“Programmes” (Cards): moved from place 4 to 1',
		'from-another-plugin: removed',
	) === $words,
	'changes in words',
	$words
);
$now = get_post( $id )->post_content;
$ok( array( 'cards', 'intro', 'reasons', '' ) === array_column( $S::read( $id )['items'], 'key' ), 'the new order', array_column( $S::read( $id )['items'], 'key' ) );
$ok( str_contains( $now, $intro ) && str_contains( $now, $quote ) && ! str_contains( $now, 'script' ), 'untouched parts are the same, new data is clean', $now );
$ok( $r['base'] === $S::read( $id )['base'], 'the answer has the new base' );
$ok( ! str_contains( $now, "\n\n\n" ), 'no gaps pile up' );
$revisions = array_column( wp_get_post_revisions( $id ), 'post_content' );
$ok( in_array( $content, $revisions, true ), 'the old content is in the revisions', count( $revisions ) );
$ok( str_contains( do_blocks( $now ), '<h3 class="flx-cards__title"' ), 'the page draws' );

$r = $S::patch( $id, array( array( 'op' => 'replace_all', 'sections' => array( array( 'type' => 'text', 'data' => array( 'heading' => 'New' ) ), array( 'type' => 'text', 'data' => array( 'heading' => 'Two' ) ) ) ) ) );
$ok( array( 'text', 'text-2' ) === array_column( $r['items'], 'key' ) && 6 === count( $r['changes'] ), 'replace_all', $r instanceof WP_Error ? $say( $r ) : array_column( $r['changes'], 'message' ) );
$r = $S::patch( $id, array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'intro' => null, 'items' => array( array( 'title' => 'School', 'text' => 'old' ), array( 'title' => 'Clinic' ) ) ) ) ) );
$ok( array( '“Programmes” (Cards): Introduction was emptied', '“Programmes” (Cards): Card “Kitchen” was removed or changed' ) === array_column( $r['changes'], 'message' ), 'null clears a field; a removed card is named', $r instanceof WP_Error ? $say( $r ) : array_column( $r['changes'], 'message' ) );

$bad = array(
	'unknown op'      => array( array( array( 'op' => 'explode' ) ), 'ops.0.op' ),
	'unknown key'     => array( array( array( 'op' => 'remove', 'key' => 'nope' ) ), 'ops.0.key' ),
	'unknown type'    => array( array( array( 'op' => 'add', 'type' => 'nope' ) ), 'ops.0.type' ),
	'unknown field'   => array( array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'titel' => 'x' ) ) ), 'ops.0.data.titel' ),
	'missing title'   => array( array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'items' => array( array( 'text' => 'x' ) ) ) ) ), 'ops.0.data.items.0.title' ),
	'no such item'    => array( array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'items.9.title' => 'x' ) ) ), 'ops.0.data.items.9.title' ),
	'too long'        => array( array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'items.0.title' => str_repeat( 'x', 200 ) ) ) ), 'ops.0.data.items.0.title' ),
	'unknown look'    => array( array( array( 'op' => 'update', 'key' => 'cards', 'look' => 'neon' ) ), 'ops.0.look' ),
	'used key'        => array( array( array( 'op' => 'add', 'type' => 'text', 'key' => 'intro' ) ), 'ops.0.key' ),
	'javascript link' => array( array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'link' => array( 'url' => 'javascript:1' ) ) ) ), 'ops.0.data.link' ),
	'nowhere'         => array( array( array( 'op' => 'move', 'key' => 'cards' ) ), 'ops.0' ),
	'nothing'         => array( array(), 'ops' ),
);
foreach ( $bad as $name => $case ) {
	$r = $S::patch( $id, $case[0] );
	$ok( $r instanceof WP_Error && 400 === $status( $r ) && $case[1] === ( $r->get_error_data()['field'] ?? '' ), "refused: $name", $r instanceof WP_Error ? $r->get_error_data() + array( 'm' => $r->get_error_message() ) : 'accepted' );
}
$ok( get_post( $id )->post_content === $now, 'refused changes write nothing' );

/* ---------- Who may ---------- */

$author = wp_insert_user( array( 'user_login' => 'flx-service-test', 'user_pass' => 'x' . wp_generate_password(), 'user_email' => 'flx-service-test@example.org', 'role' => 'author' ) );
wp_set_current_user( $author );
$ok( 403 === $status( $S::read( $id ) ) && 403 === $status( $S::patch( $id, array( array( 'op' => 'remove', 'key' => 'cards' ) ) ) ) && 403 === $status( $S::preview_url( $id, array( array( 'op' => 'remove', 'key' => 'cards' ) ) ) ), 'an author cannot touch someone else\'s page' );
$rest = static function ( string $method, string $route, array $body = array() ) {
	$q = new WP_REST_Request( $method, '/flx-blocks/v1/sections/' . $route );
	foreach ( $body as $k => $v ) {
		$q->set_param( $k, $v );
	}
	return rest_do_request( $q );
};
$ok( 403 === $rest( 'GET', "pages/$id" )->get_status() && 200 === $rest( 'GET', 'types' )->get_status() && 403 === $rest( 'POST', 'render', array( 'attributes' => array( 'type' => 'text' ), 'postId' => $id ) )->get_status(), 'REST asks the same' );
wp_set_current_user( 0 );
foreach ( array( array( 'GET', 'types' ), array( 'GET', "pages/$id" ), array( 'POST', "pages/$id" ), array( 'POST', "pages/$id/preview" ), array( 'POST', 'render' ) ) as $c ) {
	$ok( in_array( $rest( $c[0], $c[1], array( 'ops' => array(), 'attributes' => array( 'type' => 'text' ) ) )->get_status(), array( 400, 401 ), true ), 'a visitor gets nothing: ' . $c[1] );
}
wp_set_current_user( $admin );
$html = $rest( 'POST', 'render', array( 'attributes' => array( 'type' => 'cards', 'data' => array( 'heading' => 'Hi', 'items' => array( array( 'title' => 'T' ) ) ) ), 'postId' => $id, 'level' => 1 ) )->get_data();
$ok( str_contains( $html['html'], '<h1 data-flx-f="heading"' ) && str_contains( $html['html'], 'data-flx-f="items.0.title"' ), 'render for the editor', $html );
$ok( array( 'html' => '', 'known' => false ) === $rest( 'POST', 'render', array( 'attributes' => array( 'type' => 'nope' ) ) )->get_data(), 'an unknown type says so' );
$r = $rest( 'POST', "pages/$id", array( 'ops' => array( array( 'op' => 'remove', 'key' => 'cards' ) ) ) );
$ok( 200 === $r->get_status() && false === $r->get_data()['written'], 'REST is dry unless told otherwise' );

/* ---------- Preview ---------- */

$url = $S::preview_url( $id, array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'heading' => 'Only in the preview' ) ) ) );
$ok( is_string( $url ) && str_contains( $url, 'flx_section_preview=' ) && get_post( $id )->post_content === $now, 'a preview link saves nothing', $url );

/* ---------- MCP ---------- */

$tools = apply_filters( 'flxseo_mcp_tools', array() );
$ok( isset( $tools['flxbk_section_types'], $tools['flxbk_section_read'], $tools['flxbk_section_preview'], $tools['flxbk_section_patch'] ) && ! $tools['flxbk_section_patch']['readonly'] && $tools['flxbk_section_preview']['readonly'], 'MCP tools' );
$one = $tools['flxbk_section_types']['run']( array( 'type' => 'cards' ) );
$ok( isset( $one['types'][0]['data_schema'], $one['types'][0]['example'], $one['types'][0]['icons'] ) && ! isset( $tools['flxbk_section_types']['run']( array() )['types'][0]['data_schema'] ), 'schema and example for one type, a short list without' );
$read = $tools['flxbk_section_read']['run']( array( 'post_id' => $id ) );
$ops  = array( array( 'op' => 'update', 'key' => 'cards', 'data' => array( 'heading' => 'From AI' ) ) );
$GLOBALS['flxbk_external_mcp'] = true;
$got = null;
add_filter( 'flxbk_section_pending', static function ( $id, $post_id, $ops, $base, $note ) use ( &$got ) { $got = array( $post_id, $ops, $base, $note ); return 'p1'; }, 10, 5 );
$r = $tools['flxbk_section_patch']['run']( array( 'post_id' => $id, 'base' => $read['base'], 'ops' => $ops, 'note' => 'why' ) );
$ok( false === $r['applied'] && 'p1' === $r['pending_id'] && isset( $r['preview_url'] ) && array( '“Programmes” (Cards): Heading changed' ) === $r['changes'], 'from outside nothing is applied: changes, preview link, pending ID', $r );
$ok( array( $id, $ops, $read['base'], 'why' ) === $got && get_post( $id )->post_content === $now, 'the pending change can be stored; the page is the same' );
$GLOBALS['flxbk_external_mcp'] = false;
$r = $tools['flxbk_section_patch']['run']( array( 'post_id' => $id, 'base' => $read['base'], 'ops' => $ops ) );
$ok( true === $r['applied'] && str_contains( get_post( $id )->post_content, 'From AI' ), 'the site\'s own chat applies after the person says yes', $r );
$message = '';
try {
	$tools['flxbk_section_patch']['run']( array( 'post_id' => $id, 'base' => $read['base'], 'ops' => $ops ) );
} catch ( Throwable $e ) {
	$message = $e->getMessage();
}
$ok( str_starts_with( $message, 'base: The page has been changed' ), 'a conflict is told in words', $message );

wp_delete_post( $id, true );
require_once ABSPATH . 'wp-admin/includes/user.php';
wp_delete_user( $author );
echo ( $fails ? "$fails of $count checks failed" : "$count checks passed" ) . "\n";
if ( $fails ) {
	exit( 1 );
}
