<?php
/**
 * Texts of the pages that are one record in every language (flxl_shared_post_ids): sections, menu names, the text
 * other packages read, and the tool that writes translations. Disposable site with Flux Blocks and Flux SEO:
 *
 *   FLX_TEST_SITE=1 php shared-texts.php /path/to/wordpress
 */
if ( '1' !== getenv( 'FLX_TEST_SITE' ) || empty( $argv[1] ) ) { exit( "Disposable WordPress site required.\n" ); }
$_SERVER['HTTP_HOST']   = '127.0.0.1';
$_SERVER['REQUEST_URI'] = '/';
const QA_PAGE = 990001; // Known before the list of shared pages is read (once a request).
$GLOBALS['wp_filter'] = array( 'flxl_shared_post_ids' => array( 10 => array( 'qa' => array( 'function' => static fn( $ids ) => array_merge( (array) $ids, array( QA_PAGE ) ), 'accepted_args' => 1 ) ) ) );
require rtrim( $argv[1], '/' ) . '/wp-load.php';
wp_set_current_user( (int) get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0] );

$qa_pass = 0;
$qa_fail = 0;
function qa_same( $want, $got, $message ) {
	global $qa_pass, $qa_fail;
	$ok = $want === $got;
	$ok ? ++$qa_pass : ++$qa_fail;
	echo ( $ok ? 'PASS ' : 'FAIL ' ) . $message . ( $ok ? '' : "\n     " . wp_json_encode( array( 'want' => $want, 'got' => $got ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) ) . PHP_EOL;
}

$was = array( get_option( 'flxl_settings' ), get_option( 'flxl_words' ) );
update_option( 'flxl_settings', array( 'default' => 'en', 'languages' => array( 'en' => array( 'name' => 'English', 'locale' => 'en_US', 'active' => 1 ), 'lv' => array( 'name' => 'Latviešu', 'locale' => 'lv', 'active' => 1 ), 'tr' => array( 'name' => 'Türkçe', 'locale' => 'tr_TR', 'active' => 1 ) ) ) + (array) $was[0] );
delete_option( 'flxl_words' );
add_filter(
	'flxl_word',
	static function ( $word, $text, $code ) {
		$list = array( 'lv' => array( 'About us' => 'Par mums', 'Read & learn' => 'Lasi un mācies', 'First <strong>fact</strong>' => 'Pirmais <strong>fakts</strong>', 'Is it free?' => 'Vai tas ir bez maksas?', 'Yes.' => 'Jā.' ) );
		return $word ?: ( $list[ $code ][ $text ] ?? '' );
	},
	10,
	3
);

$section = static fn( $attrs ) => get_comment_delimited_block_content( 'flx/section', $attrs, '' );
$content = $section( array( 'type' => 'page-head', 'key' => 'head', 'data' => array( 'heading' => 'About us', 'intro' => 'Read & learn' ) ) )
	. $section( array( 'type' => 'text', 'key' => 'text', 'data' => array( 'items' => array( array( 'title' => 'About us', 'body' => 'First <strong>fact</strong>' ), array( 'body' => 'Only in English' ) ) ) ) )
	. $section( array( 'type' => 'faq', 'key' => 'faq', 'data' => array( 'heading' => 'Questions', 'items' => array( array( 'question' => 'Is it free?', 'answer' => 'Yes.' ) ) ) ) );
$menu    = '<!-- wp:navigation-submenu {"label":"About us","url":"/about/","kind":"custom"} --><!-- wp:navigation-link {"label":"Is it free?","url":"/free/","kind":"custom"} /--><!-- /wp:navigation-submenu --><!-- wp:navigation-link {"label":"Read \u0026amp; learn","url":"/learn/","kind":"custom"} /-->';
$page    = wp_insert_post( wp_slash( array( 'import_id' => QA_PAGE, 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'QA shared', 'post_content' => $content ) ) );
$own     = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'QA own' ) );
$nav     = wp_insert_post( wp_slash( array( 'post_type' => 'wp_navigation', 'post_status' => 'publish', 'post_title' => 'QA menu', 'post_content' => $menu ) ) );
$stored = get_post( $page )->post_content;
$draw   = static fn( $what ) => html_entity_decode( do_blocks( $what ), ENT_QUOTES );

$html = $draw( $stored );
qa_same( array( true, false ), array( str_contains( $html, 'About us' ), str_contains( $html, 'Par mums' ) ), 'default language: the text as it was written' );

flxl_switch_language( 'lv' );
$html = $draw( $stored );
qa_same( array( true, true, true, true ), array( str_contains( $html, 'Par mums' ), str_contains( $html, 'Lasi un mācies' ), str_contains( $html, 'Pirmais <strong>fakts</strong>' ), str_contains( $html, 'Only in English' ) ), 'another language: every known text, also in a list; the unknown one stays' );
qa_same( false, str_contains( $html, 'About us' ), 'another language: nothing of the original is left where a translation exists' );
$html = $draw( '<!-- wp:navigation {"ref":' . $nav . '} /-->' );
qa_same( array( true, true, true, false ), array( str_contains( $html, 'Par mums' ), str_contains( $html, 'Vai tas ir' ), str_contains( $html, 'Lasi un mācies' ), str_contains( $html, 'About us' ) ), 'menu names, also below another one' );
qa_same( 'Par mums', flxl_word( "  About \n us " ), 'spaces do not matter' );
$read = (string) apply_filters( 'flx_readable_content', $stored, $page );
qa_same( array( true, false ), array( str_contains( $read, 'Par mums' ), str_contains( $read, 'About us' ) ), 'the text other packages read' );
if ( has_filter( 'flxseo_faq_items' ) ) {
	$rows = (array) apply_filters( 'flxseo_faq_items', array( array( 'q' => 'Is it free?', 'a' => 'Yes.' ) ), get_post( $page ) );
	qa_same( array( 'q' => 'Vai tas ir bez maksas?', 'a' => 'Jā.' ), $rows[0], 'question and answer data' );
}
qa_same( $stored, get_post( $page )->post_content, 'the page itself is never changed' );

flxl_restore_language();
do_action( 'flx_lazy_load' ); // The tools load on their own hook only.
$tool = flxl_tools()['flxl_shared_texts'];
$list = $tool['run']( array( 'lang' => 'lv', 'post_id' => $page, 'missing_only' => true ) );
qa_same( array( 'Only in English', 'Questions' ), array_column( $list['texts'], 'text' ), 'tool: what is missing' );
$tool['run']( array( 'lang' => 'lv', 'post_id' => $page, 'texts' => array( 'Only in English' => 'Tikai angliski<script>alert(1)</script>', 'About us' => 'Par biedrību' ) ) );
qa_same( array( 0, false, 'Par biedrību' ), array( strpos( flxl_word( 'Only in English', 'lv' ), 'Tikai angliski' ), strpos( flxl_word( 'Only in English', 'lv' ), '<script' ), flxl_word( 'About us', 'lv' ) ), 'tool: the words of the site come first, without scripts' );
$list = $tool['run']( array( 'lang' => 'lv', 'post_id' => $page ) );
qa_same( array( 'text' => 'About us', 'translation' => 'Par biedrību', 'own' => true ), $list['texts'][0], 'tool: shows whose translation it is' );
$tool['run']( array( 'lang' => 'lv', 'texts' => array( 'About us' => '' ) ) );
qa_same( 'Par mums', flxl_word( 'About us', 'lv' ), 'tool: an empty text gives the catalog back' );
$all = array_column( $tool['run']( array( 'lang' => 'tr' ) )['texts'], 'text' );
qa_same( true, in_array( 'About us', $all, true ), 'tool: without a page, header, footer and menus' );
foreach ( array( 'default language' => array( 'lang' => 'en' ), 'a page with its own translations' => array( 'lang' => 'lv', 'post_id' => $own ) ) as $what => $args ) {
	$said = '';
	try { $tool['run']( $args ); } catch ( Exception $e ) { $said = $e->getMessage(); }
	qa_same( true, '' !== $said, 'tool: refuses ' . $what );
}

foreach ( array( $page, $own, $nav ) as $id ) { wp_delete_post( $id, true ); }
false === $was[0] ? delete_option( 'flxl_settings' ) : update_option( 'flxl_settings', $was[0] );
false === $was[1] ? delete_option( 'flxl_words' ) : update_option( 'flxl_words', $was[1] );
echo "$qa_pass passed, $qa_fail failed\n";
exit( min( 1, $qa_fail ) );
