<?php
/**
 * Presets on a site that has its own pages, and changes that wait for approval. Disposable site, Flux Blocks
 * active, a web server on FLX_TEST_HOST (the previews are opened for real):
 *
 *   FLX_TEST_SITE=1 FLX_TEST_HOST=127.0.0.1:8893 php preset-site.php /path/to/wordpress
 *
 * Which page serves which purpose, own details for an empty profile, preview links, the queue of section changes.
 */
if ( '1' !== getenv( 'FLX_TEST_SITE' ) || empty( $argv[1] ) ) { exit( "Disposable WordPress site required.\n" ); }
$_SERVER['HTTP_HOST']   = (string) ( getenv( 'FLX_TEST_HOST' ) ?: '127.0.0.1:8893' );
$_SERVER['REQUEST_URI'] = '/';
require rtrim( $argv[1], '/' ) . '/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/admin.php';
$qa_admin = (int) get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0];
wp_set_current_user( $qa_admin );
add_filter( 'flxk_auto_sync', '__return_false' );

$qa_pass = 0;
$qa_fail = 0;
function qa( $ok, $message, $more = '' ) {
	global $qa_pass, $qa_fail;
	$ok ? ++$qa_pass : ++$qa_fail;
	echo ( $ok ? 'PASS ' : 'FAIL ' ) . $message . ( $ok || '' === $more ? '' : "\n     " . ( is_string( $more ) ? $more : wp_json_encode( $more, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) ) ) . PHP_EOL;
}
function qa_same( $want, $got, $message ) {
	qa( $want === $got, $message, array( 'want' => $want, 'got' => $got ) );
}
/** Opens an address as a signed-in person (0: nobody). */
function qa_open( $url, $user ) {
	$cookies = array();
	if ( $user ) {
		$end     = time() + 600;
		$token   = WP_Session_Tokens::get_instance( $user )->create( $end );
		$cookies = array( constant( 'LOGGED_IN_COOKIE' ) => wp_generate_auth_cookie( $user, $end, 'logged_in', $token ), constant( 'AUTH_COOKIE' ) => wp_generate_auth_cookie( $user, $end, 'auth', $token ) );
	}
	$r = wp_remote_get( $url, array( 'cookies' => $cookies, 'timeout' => 60, 'redirection' => 0 ) );
	return is_wp_error( $r ) ? array( 0, $r->get_error_message() ) : array( wp_remote_retrieve_response_code( $r ), wp_remote_retrieve_body( $r ) );
}
function qa_sections( $id ) {
	clean_post_cache( $id );
	return FLXK_Section_Merge::sections( get_post( $id )->post_content );
}
function qa_err( $r ) {
	return is_wp_error( $r ) ? ( $r->get_error_data()['graphql_code'] ?? $r->get_error_code() ) : '';
}

/* ---------- Site ---------- */
$para  = static fn( $t ) => '<!-- wp:paragraph --><p>' . $t . '</p><!-- /wp:paragraph -->';
$pages = array();
foreach ( array(
	'biz-kimiz'        => array( 'Biz Kimiz?', $para( 'Eski metin' ) ),
	'ulasin'           => array( 'Bize Ulaşın', $para( '<a href="tel:+902121112233">Ara</a> <a href="mailto:ofis@example.org?subject=x">Yaz</a> <a href="https://www.instagram.com/ornekhesap/">I</a> <a href="https://www.facebook.com/sharer.php?u=x">Paylaş</a> <a href="https://wa.me/905321112233">W</a>' ) ),
	'bagis-hesaplari'  => array( 'Bağış Hesapları', $para( 'IBAN' ) ),
	'online'           => array( 'Bağış Yap', '' ),
	'gizlilik'         => array( 'Gizlilik', $para( 'Kısa' ) ),
) as $slug => $p ) {
	$pages[ $slug ] = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_name' => $slug, 'post_title' => $p[0], 'post_content' => $p[1] ) );
}
$old_name = get_option( 'blogname' );
$old_prof = get_option( 'flx_profile', null );
update_option( 'blogname', 'Örnek & Dost' );
delete_option( 'flx_profile' );

$dir = WP_CONTENT_DIR . '/uploads/flxqa-site-' . wp_generate_password( 6, false );
wp_mkdir_p( $dir );
$im = imagecreatetruecolor( 64, 40 );
imagepng( $im, $dir . '/pic.png' );
$preset = array(
	'format'  => 'flx-preset/1', 'id' => 'qa-site', 'name' => 'QA site', 'version' => '1.0.0',
	'media'   => array( 'pic' => array( 'file' => 'pic.png', 'alt' => 'A picture' ) ),
	'profile' => array( 'name' => 'Preset name', 'phone' => '+90 000', 'iban' => 'TR00' ),
	'wp'      => array( 'blogname' => '{profile.name}', 'show_on_front' => 'page', 'page_on_front' => '@page:start' ),
	'theme'   => array( 'templates' => array( 'front-page' => array( 'title' => 'Front', 'body' => '<!-- wp:group {"tagName":"main"} --><main class="wp-block-group qa-front"><!-- wp:post-content /--></main><!-- /wp:group -->' ) ) ),
	'content' => array(
		array( 'type' => 'page', 'key' => 'start', 'title' => 'Start', 'template' => 'page-full', 'sections' => array(
			array( 'key' => 'intro', 'type' => 'hero', 'look' => 'split', 'data' => array( 'heading' => 'Hello from {profile.name}', 'intro' => 'Intro', 'image' => '@media:pic', 'link' => array( 'page' => '@page:kontakt', 'label' => 'Write' ) ) ),
		) ),
		array( 'type' => 'page', 'key' => 'about', 'title' => 'About us', 'sections' => array( array( 'key' => 'head', 'type' => 'page-head', 'data' => array( 'heading' => 'QA about', 'intro' => 'Hi' ) ) ) ),
		array( 'type' => 'page', 'key' => 'kontakt', 'title' => 'Contact', 'sections' => array( array( 'key' => 'head', 'type' => 'page-head', 'data' => array( 'heading' => 'QA contact', 'intro' => 'Hi' ) ) ) ),
		array( 'type' => 'page', 'key' => 'give', 'purpose' => 'donate', 'title' => 'Give', 'sections' => array( array( 'key' => 'head', 'type' => 'page-head', 'data' => array( 'heading' => 'QA give', 'intro' => 'Hi' ) ) ) ),
		array( 'type' => 'page', 'key' => 'extra', 'title' => 'Something else', 'sections' => array( array( 'key' => 'head', 'type' => 'page-head', 'data' => array( 'heading' => 'QA extra', 'intro' => 'Hi' ) ) ) ),
	),
);
file_put_contents( $dir . '/preset.json', wp_json_encode( $preset ) );
add_filter( 'flx_presets', static fn( $p ) => array( 'qa-site' => $dir ) + $p );
$plugin = WPMU_PLUGIN_DIR . '/flxqa-site.php'; // The web server must know the preset too.
wp_mkdir_p( WPMU_PLUGIN_DIR );
file_put_contents( $plugin, '<?php add_filter( "flx_presets", static fn( $p ) => array( "qa-site" => ' . var_export( $dir, true ) . ' ) + $p );' );
flxk_presets( true );
qa_same( true, flxk_validate( $preset ), 'the preset is valid' );

/* ---------- Which page is which ---------- */
$p      = FLXK_Presets_Service::preview( 'preset', 'qa-site', '', 'fill' );
$choice = array();
foreach ( $p['pages'] as $c ) {
	$choice[ $c['key'] ] = array( $c['mode'], $c['pageId'] );
}
qa_same(
	array( 'start' => array( 'new', 0 ), 'about' => array( 'skip', $pages['biz-kimiz'] ), 'kontakt' => array( 'skip', $pages['ulasin'] ), 'give' => array( 'replace', $pages['online'] ), 'extra' => array( 'new', 0 ) ),
	$choice,
	'pages with the same purpose are found by name and address: with content they stay, an empty one is filled'
);
qa( count( $p['sitePages'] ) >= 5 && '' !== $p['pages'][1]['reason'], 'the pages of the site to choose from, and why one was suggested' );
$parent = array();
foreach ( $p['groups'] as $g ) {
	foreach ( $g['rows'] as $r ) {
		$parent[ $r['target'] ] = $r;
	}
}
qa_same( 'content:page:start', $parent['content:page:start#intro']['parent'] ?? '', 'sections are rows below their page' );
qa_same( array( true, 'text' ), array( str_contains( $parent['content:page:start#intro']['new']['text'], 'Hello from' ), $parent['content:page:start#intro']['new']['kind'] ), 'a section says what will be on it' );

/* ---------- Own details ---------- */
$d = array_map( static fn( $x ) => $x['value'], FLXK_Site_Service::details() );
qa_same( array( 'Örnek & Dost', '+902121112233', 'ofis@example.org', '+905321112233', 'https://www.instagram.com/ornekhesap/', false ), array( $d['name'] ?? '', $d['phone'] ?? '', $d['email'] ?? '', $d['whatsapp'] ?? '', $d['social.instagram'] ?? '', isset( $d['social.facebook'] ) ), 'details are found on the site; a share button is not a profile' );
$p    = FLXK_Presets_Service::preview( 'preset', 'qa-site', '', 'fill', false, array( 'site' => true ) );
$rows = array();
foreach ( $p['groups'] as $g ) {
	foreach ( $g['rows'] as $r ) {
		$rows[ $r['target'] ] = $r;
	}
}
qa_same( array( 'Örnek & Dost', 'TR00' ), array( $rows['profile:name']['new']['text'] ?? '', $rows['profile:iban']['new']['text'] ?? '' ), 'own details take the place of the ones of the preset, the rest comes from the preset' );
qa( '' !== ( $rows['profile:name']['detail'] ?? '' ), 'and the row says where it is from' );

/* ---------- Preview links ---------- */
$more = array( 'site' => true, 'pages' => array( 'start' => array( 'mode' => 'new', 'id' => 0 ), 'about' => array( 'mode' => 'append', 'id' => $pages['biz-kimiz'] ), 'kontakt' => array( 'mode' => 'skip', 'id' => $pages['ulasin'] ) ) );
$all  = array();
foreach ( FLXK_Presets_Service::preview( 'preset', 'qa-site', '', 'fill', false, $more )['groups'] as $g ) {
	$all = array_merge( $all, array_column( $g['rows'], 'target' ) );
}
qa( in_array( 'wp:page_on_front', $all, true ) && ! array_intersect( FLXK_FRONT, $all ), 'the home page setting and its layout are one row' );
$snap = static function () { global $wpdb; wp_cache_flush(); return array_merge( $wpdb->get_results( "SELECT * FROM {$wpdb->posts} ORDER BY ID", ARRAY_A ), $wpdb->get_results( "SELECT option_name, option_value FROM {$wpdb->options} WHERE option_name LIKE 'flxk%' OR option_name = 'flx_profile' OR option_name IN ('blogname','page_on_front','show_on_front') ORDER BY option_name", ARRAY_A ) ); };
$link = FLXK_Presets_Service::preview_link( 'preset', 'qa-site', '', 'fill', $more, $all, array( 'wp:page_on_front' ), 'content:page:start', false );
qa( ! is_wp_error( $link ) && '' === $link['before'], 'a new page has an "after" only', $link );
qa_open( home_url( '/' ), 0 ); // WordPress makes its default menu on the first view.
$was = $snap();
list( $code, $html ) = qa_open( $link['after'], 0 );
qa_same( array( 410, false ), array( $code, str_contains( $html, 'Hello from' ) ), 'without signing in the link shows nothing' );
$other = wp_insert_user( array( 'user_login' => 'qa-other', 'user_pass' => wp_generate_password(), 'role' => 'administrator' ) );
qa_same( 410, qa_open( $link['after'], $other )[0], 'nor to another administrator' );
list( $code, $html ) = qa_open( $link['after'], $qa_admin );
qa_same( array( 200, true, true, true, true ), array( $code, str_contains( $html, 'Hello from Örnek &amp; Dost' ) || str_contains( $html, 'Hello from Örnek &#038; Dost' ), str_contains( $html, 'pic.png' ), str_contains( $html, esc_url( get_permalink( $pages['ulasin'] ) ) ), str_contains( $html, 'qa-front' ) ), 'the new home page on the real site: text with own details, picture, link to the kept page, layout' );
qa( str_contains( $html, 'noindex' ) && str_contains( $html, 'role="status"' ), 'it is not indexed and says that nothing is applied' );
qa_same( 410, qa_open( $link['after'], $qa_admin )[0], 'the link works once' );
$link = FLXK_Presets_Service::preview_link( 'preset', 'qa-site', '', 'fill', $more, $all, array(), 'content:page:about', true );
list( $code, $html ) = qa_open( $link['after'], $qa_admin );
qa( 200 === $code && str_contains( $html, 'Eski metin' ) && str_contains( $html, 'QA about' ) && ! str_contains( $html, 'role="status"' ) && ! str_contains( $html, 'id="wpadminbar"' ), 'an own page with the sections added below; the small one has no bars', array( $code ) );
qa_same( get_permalink( $pages['biz-kimiz'] ), $link['before'], '"before" is the page as it is' );
$now = $snap();
qa_same( array(), array_values( array_udiff( $now, $was, static fn( $a, $b ) => strcmp( serialize( $a ), serialize( $b ) ) ) ), 'opening previews writes nothing' );

/* ---------- Queue of section changes ---------- */
$home = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Queue', 'post_name' => 'queue', 'post_content' => '' ) );
$r    = FLXBK_Section_Service::patch( $home, array( array( 'op' => 'add', 'key' => 'one', 'type' => 'text', 'data' => array( 'heading' => 'One', 'intro' => 'First' ) ), array( 'op' => 'add', 'key' => 'two', 'type' => 'text', 'data' => array( 'heading' => 'Two', 'intro' => 'Second' ) ) ), false, FLXBK_Section_Service::base( '' ) );
$from = get_post( $home )->post_content;
$ops  = array( array( 'op' => 'update', 'key' => 'one', 'data' => array( 'heading' => 'One, better' ) ), array( 'op' => 'remove', 'key' => 'two' ), array( 'op' => 'add', 'key' => 'three', 'type' => 'text', 'data' => array( 'heading' => 'Three', 'intro' => 'Third' ) ) );
$GLOBALS['flxbk_external_mcp'] = true;
$tools = apply_filters( 'flxseo_mcp_tools', array() );
$a     = $tools['flxbk_section_patch']['run']( array( 'post_id' => $home, 'base' => $r['base'], 'ops' => $ops, 'note' => 'Better words' ) );
$id    = (string) ( $a['pending_id'] ?? '' );
qa( false === $a['applied'] && '' !== $id && get_post( $home )->post_content === $from, 'a client outside the site changes nothing: the change waits', $a );
$row = flxk_patches()[ $id ] ?? array();
qa_same( array( 'sections', $home, 3, $r['base'], 'Better words', false ), array( $row['kind'] ?? '', $row['post_id'] ?? 0, count( $row['ops'] ?? array() ), $row['base'] ?? '', $row['note'] ?? '', str_contains( (string) wp_json_encode( $row ), '<!--' ) ), 'the queue keeps page, operations, fingerprint and note, no HTML' );
qa_same( 'Better words', FLXK_Presets_Service::overview()['patches'][0]['title'] ?? '', 'it is on the list of the screen' );
$p    = FLXK_Presets_Service::preview( 'patch', $id );
$rows = $p['groups'][0]['rows'] ?? array();
qa_same( array( 4, 'change', 'change', 'add' ), array( count( $rows ), $rows[1]['status'] ?? '', $rows[2]['status'] ?? '', $rows[3]['status'] ?? '' ), 'preview: the page and below it one row per section' );
qa( str_contains( $rows[1]['old']['text'], 'One' ) && str_contains( $rows[1]['new']['text'], 'One, better' ), 'preview: old and new text' );
$link = FLXK_Presets_Service::preview_link( 'patch', $id, '', 'apply', array(), array( $rows[1]['target'], $rows[3]['target'] ), array(), $rows[0]['target'], false );
list( $code, $html ) = qa_open( is_wp_error( $link ) ? home_url() : $link['after'], $qa_admin );
qa( 200 === $code && str_contains( $html, 'One, better' ) && str_contains( $html, 'Second' ) && str_contains( $html, 'Third' ), 'the approver gets an own link, with the chosen parts only' );
// Somebody edits the page meanwhile.
wp_update_post( array( 'ID' => $home, 'post_content' => wp_slash( str_replace( 'Second', 'Second, edited', $from ) ) ) );
$x = FLXK_Presets_Service::apply( 'patch', $id, '', 'apply', array( $rows[1]['target'] ), array(), array( 'base' => $p['base'] ) );
qa_same( 'CONFLICT', qa_err( $x ), 'the page changed: no approval before the difference was seen again' );
$p = FLXK_Presets_Service::preview( 'patch', $id );
qa( array() !== $p['warnings'], 'the new preview says that the page was changed' );
$editor = wp_insert_user( array( 'user_login' => 'qa-setup', 'user_pass' => wp_generate_password(), 'role' => 'subscriber' ) );
wp_set_current_user( $editor );
qa_same( 'FORBIDDEN', qa_err( FLXK_Presets_Service::apply( 'patch', $id, '', 'apply', array( $rows[1]['target'] ), array(), array( 'base' => $p['base'] ) ) ), 'who may not edit the page may not approve' );
wp_set_current_user( $qa_admin );
$had = count( wp_get_post_revisions( $home ) );
$now = get_post( $home )->post_content;
$x   = FLXK_Presets_Service::apply( 'patch', $id, '', 'apply', array( $rows[1]['target'], $rows[3]['target'] ), array(), array( 'base' => $p['base'] ) );
qa_same( array( 'One, better', true, true, 1, 'pending' ), array( qa_sections( $home )['one']['data']['heading'], isset( qa_sections( $home )['two'] ), isset( qa_sections( $home )['three'] ), is_wp_error( $x ) ? $x->get_error_message() : $x['remaining'], flxk_patches()[ $id ]['status'] ), 'two of three parts approved, the third goes on waiting' );
$p = FLXK_Presets_Service::preview( 'patch', $id );
qa_same( array( 2, array() ), array( count( $p['groups'][0]['rows'] ?? array() ), $p['warnings'] ), 'what is left fits the page as it is now' );
$y = FLXK_Presets_Service::apply( 'patch', $id, '', 'apply', array( $p['groups'][0]['rows'][1]['target'] ), array(), array( 'base' => $p['base'] ) );
qa_same( array( false, 'applied' ), array( isset( qa_sections( $home )['two'] ), flxk_patches()[ $id ]['status'] ), 'the rest is approved' );
$GLOBALS['flxk_external_mcp'] = true;
$z = $tools['flxk_preset_revert']['run']( array( 'run' => $x['run'] ) );
$GLOBALS['flxk_external_mcp'] = false;
qa_same( array( true, 'One, better' ), array( isset( $z['error'] ), qa_sections( $home )['one']['data']['heading'] ), 'a client outside the site undoes nothing without approval' );
FLXK_Presets_Service::revert( $y['run'] );
FLXK_Presets_Service::revert( $x['run'] );
clean_post_cache( $home );
qa_same( array( $now, $had ), array( get_post( $home )->post_content, count( wp_get_post_revisions( $home ) ) ), 'both are undone, revisions too' );
flxk_patch_reject( $id );
update_option( 'flxk_settings', array( 'mcp_direct' => 1 ) );
$a = $tools['flxbk_section_patch']['run']( array( 'post_id' => $home, 'base' => FLXBK_Section_Service::base( get_post( $home )->post_content ), 'ops' => array( $ops[0] ), 'note' => '' ) );
qa_same( true, $a['applied'], 'with "apply without approval" on, it is applied at once' );
delete_option( 'flxk_settings' );
$GLOBALS['flxbk_external_mcp'] = false;

/* ---------- Gaps ---------- */
$g   = FLXK_Site_Service::gaps();
$why = array_column( $g['gaps'], 'why', 'purpose' );
$ok  = array_column( $g['ok'], 'page_id', 'purpose' );
qa_same( array( true, true, true, true, $pages['ulasin'], $pages['biz-kimiz'] ), array( isset( $why['home'] ), isset( $why['cookies'] ), isset( $why['privacy'] ), str_contains( $why['donate'] ?? '', 'empty' ), $ok['contact'] ?? 0, $ok['about'] ?? 0 ), 'gaps: missing, too short and empty pages are named, good ones are not' );
$bad = array();
foreach ( $g['gaps'] as $gap ) {
	if ( isset( $gap['patch'] ) ) {
		$r = flxk_patch_preview( $gap['patch'] );
		if ( is_wp_error( $r ) || $r['warnings'] ) { $bad[ $gap['purpose'] ] = is_wp_error( $r ) ? $r->get_error_message() : $r['warnings']; }
	} elseif ( isset( $gap['ops'] ) ) {
		$r = FLXBK_Section_Service::patch( $gap['page_id'], $gap['ops'] );
		if ( is_wp_error( $r ) ) { $bad[ $gap['purpose'] ] = $r->get_error_message(); }
	}
}
qa_same( array(), $bad, 'gaps: every proposed change is accepted by the preview' );

/* ---------- Clean up ---------- */
foreach ( array_merge( $pages, array( $home ) ) as $x ) {
	wp_delete_post( $x, true );
}
wp_delete_user( $other );
wp_delete_user( $editor );
update_option( 'blogname', $old_name );
null === $old_prof ? delete_option( 'flx_profile' ) : update_option( 'flx_profile', $old_prof );
unlink( $plugin );
array_map( 'unlink', (array) glob( $dir . '/*' ) );
rmdir( $dir );
echo "\n{$qa_pass} passed, {$qa_fail} failed\n";
exit( min( 1, $qa_fail ) );
