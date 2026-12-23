<?php
/**
 * Presets that describe pages as sections, on a disposable site with Flux Blocks active:
 *
 *   FLX_TEST_SITE=1 php preset-sections.php /path/to/wordpress
 *
 * A: empty site · B: site with content (6 pages, a menu, settings changed by hand): apply → two fields changed by
 * hand → new version of the preset → undo → the database is what it was · C: rules of a single section · D: a run
 * that is interrupted · E: placement, export, variants.
 */
if ( '1' !== getenv( 'FLX_TEST_SITE' ) || empty( $argv[1] ) ) { exit( "Disposable WordPress site required.\n" ); }
$_SERVER['HTTP_HOST']   = (string) ( getenv( 'FLX_TEST_HOST' ) ?: '127.0.0.1:8893' );
$_SERVER['REQUEST_URI'] = '/';
require rtrim( $argv[1], '/' ) . '/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/admin.php';
wp_set_current_user( (int) get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0] );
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

/** Everything a visitor or an editor can see of the site, straight from the database. */
function qa_dump() {
	global $wpdb;
	wp_cache_flush();
	$out = array();
	foreach ( $wpdb->get_results( "SELECT * FROM {$wpdb->posts} WHERE post_status NOT IN ('trash','auto-draft') AND post_type NOT IN ('attachment','wp_global_styles') ORDER BY ID", ARRAY_A ) as $row ) {
		$parent = (int) $row['post_parent'];
		if ( 'revision' === $row['post_type'] && 'trash' === get_post_status( $parent ) ) {
			continue;
		}
		$out[ 'post ' . $row['ID'] ] = $row;
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT meta_key, meta_value FROM {$wpdb->postmeta} WHERE post_id = %d AND meta_key NOT LIKE '\\_edit%%' ORDER BY meta_key, meta_id", $row['ID'] ), ARRAY_A ) as $m ) {
			$out[ 'meta ' . $row['ID'] . ' ' . $m['meta_key'] ][] = $m['meta_value'];
		}
	}
	foreach ( $wpdb->get_results( "SELECT option_name, option_value FROM {$wpdb->options} WHERE option_name NOT LIKE '%transient%' AND option_name NOT LIKE 'flxk\\_%' AND option_name NOT LIKE '%.lock' AND option_name NOT IN ('cron','rewrite_rules','flxseo_dizin','flxl_index','flxbk_theme_button_signatures','flxc_tcache_v','wp_calendar_block_has_published_posts') ORDER BY option_name", ARRAY_A ) as $o ) {
		$out[ 'option ' . $o['option_name'] ] = $o['option_value'];
	}
	return $out;
}
function qa_diff( array $a, array $b ) {
	$out = array();
	foreach ( array_keys( $a + $b ) as $k ) {
		if ( ( $a[ $k ] ?? null ) !== ( $b[ $k ] ?? null ) ) {
			$out[ $k ] = is_array( $a[ $k ] ?? null ) && is_array( $b[ $k ] ?? null ) ? array_map( null, array_diff_assoc( $a[ $k ], $b[ $k ] ), array_diff_assoc( $b[ $k ], $a[ $k ] ) ) : array( $a[ $k ] ?? '(none)', $b[ $k ] ?? '(none)' );
		}
	}
	return $out;
}
function qa_sections( $id ) {
	clean_post_cache( $id );
	return FLXK_Section_Merge::sections( get_post( $id )->post_content );
}
function qa_status( array $plan ) {
	$out = array();
	foreach ( $plan['ops'] as $op ) {
		$out[ $op['target'] ] = $op['status'];
	}
	return $out;
}
/** What the editor does: one field of a section. */
function qa_edit( $id, $key, array $data, array $more = array() ) {
	$post = get_post( $id );
	$r    = FLXBK_Section_Service::patch( $id, array( array( 'op' => 'update', 'key' => $key, 'data' => $data ) + $more ), false, FLXBK_Section_Service::base( $post->post_content ) );
	if ( is_wp_error( $r ) ) { throw new Exception( $r->get_error_message() ); }
}
function qa_ops( $id, array $ops ) {
	$r = FLXBK_Section_Service::patch( $id, $ops, false, FLXBK_Section_Service::base( get_post( $id )->post_content ) );
	if ( is_wp_error( $r ) ) { throw new Exception( $r->get_error_message() ); }
}

$dir = trailingslashit( get_temp_dir() ) . 'flxk-qa-' . wp_generate_password( 6, false );
wp_mkdir_p( $dir );
$png = imagecreatetruecolor( 1200, 800 );
imagefilledrectangle( $png, 0, 0, 1200, 800, imagecolorallocate( $png, 210, 214, 220 ) );
imagepng( $png, $dir . '/kapak.png' );

$head  = static fn( $h, $i ) => array( 'heading' => $h, 'intro' => $i );
$cards = static fn( ...$t ) => array_map( static fn( $x ) => array( 'title' => $x, 'text' => $x . ' text', 'icon' => 'heart' ), $t );
$v1    = array(
	'format'   => 'flx-preset/1',
	'id'       => 'qa-sections',
	'name'     => 'QA sections',
	'version'  => '1.0.0',
	'media'    => array( 'kapak' => array( 'file' => 'kapak.png', 'title' => 'Cover' ) ),
	'profile'  => array( 'phone' => '+90 212 000 00 00', 'about' => 'About {domain}' ),
	'wp'       => array( 'blogdescription' => 'Preset tagline', 'show_on_front' => 'page', 'page_on_front' => '@page:home' ),
	'settings' => array( 'flxqa_sections' => array( 'a' => 'A1', 'b' => array( 'c' => 'C1' ) ) ),
	'content'  => array(
		array( 'type' => 'page', 'key' => 'home', 'slug' => 'home-qa', 'title' => 'Home', 'template' => 'page-full', 'sections' => array(
			array( 'key' => 'intro', 'type' => 'hero', 'look' => 'split', 'tone' => 'base', 'data' => array( 'heading' => 'Welcome', 'intro' => 'First text', 'image' => '@media:kapak', 'link' => array( 'page' => '@page:contact', 'label' => 'Write to us' ) ) ),
			array( 'key' => 'work', 'type' => 'cards', 'look' => 'icon', 'tone' => 'soft', 'data' => $head( 'What we do', 'Three things' ) + array( 'items' => $cards( 'One', 'Two', 'Three' ) ) ),
			array( 'key' => 'ask', 'type' => 'faq', 'look' => 'plain', 'data' => array( 'heading' => 'Questions', 'items' => array( array( 'question' => 'Why?', 'answer' => 'Because.' ) ) ) ),
			array( 'key' => 'call', 'type' => 'cta', 'look' => 'band', 'tone' => 'primary', 'data' => array( 'heading' => 'Join in', 'link' => array( 'page' => '@page:about', 'label' => 'About us' ) ) ),
		) ),
		array( 'type' => 'page', 'key' => 'about', 'slug' => 'about-qa', 'title' => 'About us', 'template' => 'page-full', 'sections' => array(
			array( 'key' => 'head', 'type' => 'page-head', 'data' => $head( 'About us', '{profile.about}' ) ),
			array( 'key' => 'story', 'type' => 'split', 'data' => array( 'heading' => 'Our story', 'body' => 'Phone: {profile.phone}', 'image' => array( 'id' => '@media:kapak', 'alt' => 'Cover' ) ) ),
		) ),
		array( 'type' => 'page', 'key' => 'contact', 'slug' => 'contact-qa', 'title' => 'Contact', 'template' => 'page-full', 'sections' => array(
			array( 'key' => 'head', 'type' => 'page-head', 'data' => $head( 'Contact', 'Write or call' ) ),
			array( 'key' => 'contact', 'type' => 'contact', 'data' => array( 'items' => array( array( 'title' => 'Map', 'link' => array( 'url' => '{url:@page:about}', 'label' => 'Open' ) ) ) ) ),
		) ),
		array( 'type' => 'navigation', 'key' => 'main', 'title' => 'Main', 'items' => array( array( 'label' => 'Home', 'page' => '@page:home' ), array( 'label' => 'About', 'page' => '@page:about' ), array( 'label' => 'Contact', 'page' => '@page:contact' ) ) ),
	),
);
$v2                                                        = $v1;
$v2['version']                                             = '1.1.0';
$v2['settings']['flxqa_sections']['a']                     = 'A2';
$v2['settings']['flxqa_sections']['b']['c']                = 'C2';
$v2['content'][0]['sections'][0]['data']['heading']        = 'Welcome back';
$v2['content'][0]['sections'][0]['data']['intro']          = 'Second text';
$v2['content'][0]['sections'][1]['data']['items'][0]['title'] = 'One, better';
$v2['content'][0]['sections'][1]['data']['items'][1]['title'] = 'Two, better';
$v2['content'][0]['sections'][3]['tone']                   = 'dark';
$v2['content'][0]['sections'][]                            = array( 'key' => 'news', 'type' => 'posts', 'data' => array( 'heading' => 'News' ) );
$v2['content'][1]['sections'][1]['data']['heading']        = 'Our story so far';

$presets = array();
add_filter( 'flx_presets', static function ( $p ) use ( $dir ) { return array( 'qa-sections' => $dir ) + $p; } );
$install = static function ( array $p ) use ( $dir ) { file_put_contents( $dir . '/preset.json', wp_json_encode( $p ) ); flxk_presets( true ); };
$undo_all = static function ( $id ) {
	foreach ( array_reverse( flxk_state( $id )['runs'] ?? array() ) as $run ) {
		$r = flxk_revert_run( $run );
		if ( is_wp_error( $r ) ) { throw new Exception( $r->get_error_message() ); }
	}
};

/* ---------- Format ---------- */
qa_same( true, flxk_validate( $v1 ), 'format: a preset with sections is valid' );
$bad = $v1; $bad['content'][0]['body'] = 'x';
qa( is_wp_error( flxk_validate( $bad ) ), 'format: sections and body together are refused' );
$bad = $v1; $bad['content'][0]['sections'][1]['key'] = 'intro';
qa( is_wp_error( flxk_validate( $bad ) ), 'format: a key used twice on a page is refused' );
$bad = $v1; $bad['content'][0]['sections'][1]['heading'] = 'x';
qa( is_wp_error( flxk_validate( $bad ) ) && str_contains( flxk_validate( $bad )->get_error_message(), 'heading' ), 'format: a field outside "data" is refused and named' );
$bad                          = $v1;
$bad['content'][0]['purpose'] = 'landing';
qa( is_wp_error( flxk_validate( $bad ) ) && str_contains( flxk_validate( $bad )->get_error_message(), 'home, about, contact' ), 'format: an unknown purpose is refused and the known ones are named' );

/* ---------- A: empty site ---------- */
$install( $v1 );
$zero = qa_dump();
$r    = flxk_apply_preset( 'qa-sections' );
qa_same( array(), is_wp_error( $r ) ? $r->get_error_message() : $r['errors'], 'A: applied without errors' );
$home    = flxk_find_by_key( 'page', 'home' );
$about   = flxk_find_by_key( 'page', 'about' );
$contact = flxk_find_by_key( 'page', 'contact' );
qa( $home && $about && $contact, 'A: three pages exist' );
qa_same( array( 'publish', 'page-full', 'home-qa' ), array( get_post_status( $home ), get_page_template_slug( $home ), get_post( $home )->post_name ), 'A: published, with its layout and address' );
qa_same( array( 'intro', 'work', 'ask', 'call' ), array_keys( qa_sections( $home ) ), 'A: sections in order' );
$s = qa_sections( $home );
qa_same( $contact, $s['intro']['data']['link']['page'] ?? 0, 'A: a link to a page that did not exist yet' );
qa( wp_attachment_is_image( $s['intro']['data']['image']['id'] ?? 0 ), 'A: the picture is in the library' );
qa_same( 'About ' . flxk_domain(), qa_sections( $about )['head']['data']['intro'] ?? '', 'A: {profile.*} in a field, nested' );
qa_same( get_permalink( $about ), qa_sections( $contact )['contact']['data']['items'][0]['link']['url'] ?? '', 'A: {url:@page:…} is the permanent address' );
qa_same( $home, (int) get_option( 'page_on_front' ), 'A: home page set' );
$again = array_count_values( qa_status( flxk_plan( 'qa-sections', flxk_base_of( flxk_get_preset( 'qa-sections' ) ), array( 'whole' => true ) ) ) );
qa_same( array( 'same' ), array_keys( $again ), 'A: applying again would change nothing' );
$undo_all( 'qa-sections' );
qa_same( array(), qa_diff( $zero, qa_dump() ), 'A: undo leaves the site as it was' );
qa_same( array(), flxk_state( 'qa-sections' ), 'A: the preset counts as not applied' );

/* ---------- B: site with content ---------- */
$para  = static fn( $t ) => '<!-- wp:paragraph --><p>' . $t . '</p><!-- /wp:paragraph -->';
$fixture = array();
foreach ( array( 'about-qa' => 'Who we are', 'contact-qa' => 'Reach us', 'team' => 'Team', 'projects' => 'Projects', 'press' => 'Press', 'start' => 'Start' ) as $slug => $title ) {
	$fixture[ $slug ] = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => $title, 'post_name' => $slug, 'post_content' => $para( $title . ', own text' ), 'post_date' => '2025-03-01 10:00:00' ) );
	wp_update_post( array( 'ID' => $fixture[ $slug ], 'post_content' => $para( $title . ', own text, second version' ) ) ); // Has a revision.
}
$menu = wp_insert_post( array( 'post_type' => 'wp_navigation', 'post_status' => 'publish', 'post_title' => 'Own menu', 'post_content' => '<!-- wp:navigation-link {"label":"Team","url":"/team/","kind":"custom"} /-->' ) );
update_option( 'blogdescription', 'Own tagline' );
update_option( 'show_on_front', 'page' );
update_option( 'page_on_front', $fixture['start'] );
update_option( 'flxqa_sections', array( 'a' => 'own', 'z' => 'untouched' ) );
$before = qa_dump();
$pages  = array(
	'home'    => array( 'mode' => 'new', 'id' => 0 ),
	'about'   => array( 'mode' => 'replace', 'id' => $fixture['about-qa'] ),
	'contact' => array( 'mode' => 'append', 'id' => $fixture['contact-qa'] ),
);
$base = static fn() => flxk_base_of( flxk_get_preset( 'qa-sections' ) );
$plan = qa_status( flxk_plan( 'qa-sections', $base(), array( 'whole' => true, 'pages' => $pages ) ) );
qa_same( $before, qa_dump(), 'B: a preview writes nothing' );
qa_same( array( 'add', 'change', 'change', 'add', 'add' ), array( $plan['content:page:home'], $plan['content:page:about'], $plan['content:page:contact'], $plan['content:page:about#story'], $plan['content:page:contact#contact'] ), 'B: preview: new, replaced and extended page with their sections' );
$r = flxk_apply_preset( 'qa-sections', 'apply', array(), null, array( 'pages' => $pages ) );
qa_same( array(), $r['errors'], 'B: applied without errors' );
$home = flxk_find_by_key( 'page', 'home' );
$c    = get_post( $fixture['contact-qa'] )->post_content;
qa( str_contains( $c, 'Reach us, own text, second version' ) && array( 'head', 'contact' ) === array_keys( qa_sections( $fixture['contact-qa'] ) ), 'B: own text stays, sections come after it' );
qa_same( array( 'Who we are', 'about-qa', array( 'head', 'story' ) ), array( get_post( $fixture['about-qa'] )->post_title, get_post( $fixture['about-qa'] )->post_name, array_keys( qa_sections( $fixture['about-qa'] ) ) ), 'B: replaced page keeps its title and address' );
qa( (bool) array_filter( wp_get_post_revisions( $fixture['about-qa'] ), static fn( $x ) => str_contains( $x->post_content, 'second version' ) ), 'B: the old text is in the revisions' );
qa_same( $fixture['contact-qa'], qa_sections( $home )['intro']['data']['link']['page'] ?? 0, 'B: links go to the page the person chose' );
qa_same( array( 'a' => 'A1', 'z' => 'untouched', 'b' => array( 'c' => 'C1' ) ), get_option( 'flxqa_sections' ), 'B: only the named settings changed' );

// Two fields of a page and a setting by hand.
qa_edit( $home, 'intro', array( 'heading' => 'My own heading' ) );
qa_edit( $home, 'work', array( 'items.0.title' => 'My own card' ) );
$own      = get_option( 'flxqa_sections' );
$own['a'] = 'by hand';
update_option( 'flxqa_sections', $own );

$install( $v2 );
$plan = qa_status( flxk_plan( 'qa-sections', $base(), array( 'whole' => true ) ) );
qa_same( array( 'manual', 'manual', 'change', 'change', 'add', 'change', 'same' ), array( $plan['content:page:home#intro:heading'] ?? '', $plan['content:page:home#work:items.0.title'] ?? '', $plan['content:page:home#intro'] ?? '', $plan['content:page:home#call'] ?? '', $plan['content:page:home#news'] ?? '', $plan['content:page:about#story'] ?? '', $plan['content:page:home#ask'] ?? '' ), 'B: new version: the two fields are "changed by hand", the rest updates' );
$r = flxk_apply_preset( 'qa-sections' );
$s = qa_sections( $home );
qa_same( array( 'My own heading', 'Second text' ), array( $s['intro']['data']['heading'], $s['intro']['data']['intro'] ), 'B: the heading stays, the text next to it is new' );
qa_same( array( 'My own card', 'Two, better', 'Three' ), array_column( $s['work']['data']['items'], 'title' ), 'B: the same inside a list' );
qa_same( array( 'dark', array( 'intro', 'work', 'ask', 'call', 'news' ), 'Our story so far' ), array( $s['call']['tone'], array_keys( $s ), qa_sections( $fixture['about-qa'] )['story']['data']['heading'] ), 'B: look, new section and the other page are up to date' );
qa_same( array( 'by hand', 'C2' ), array( get_option( 'flxqa_sections' )['a'], get_option( 'flxqa_sections' )['b']['c'] ), 'B: the setting changed by hand stays, the other one is new' );
$left = array_filter( qa_status( flxk_plan( 'qa-sections', $base(), array( 'whole' => true ) ) ), static fn( $x ) => 'same' !== $x );
qa_same( array( 'content:page:home#intro:heading', 'content:page:home#work:items.0.title', 'option:flxqa_sections:a' ), array_keys( $left ), 'B: only the values changed by hand are left' );

$undo_all( 'qa-sections' );
$diff = qa_diff( $before, qa_dump() );
qa_same( array( 'option flxqa_sections' ), array_keys( $diff ), 'B: after undo only the setting changed by hand differs' );
$own = get_option( 'flxqa_sections' );
qa_same( array( 'a' => 'by hand', 'z' => 'untouched' ), $own, 'B: … and holds the value of the person, the rest is back' );
update_option( 'flxqa_sections', array( 'a' => 'own', 'z' => 'untouched' ) );
qa_same( array(), qa_diff( $before, qa_dump() ), 'B: pages, dates, revisions, menu and settings are identical' );

/* ---------- C: rules ---------- */
$install( $v1 );
flxk_apply_preset( 'qa-sections', 'apply', array(), null, array( 'pages' => array( 'home' => array( 'mode' => 'new', 'id' => 0 ), 'about' => array( 'mode' => 'new', 'id' => 0 ), 'contact' => array( 'mode' => 'skip', 'id' => 0 ) ) ) );
$home = flxk_find_by_key( 'page', 'home' );
qa( ! isset( qa_sections( $home )['intro']['data']['link']['page'] ), 'C: a link to a skipped page is left without an address' );
$nav = flxk_find_by_key( 'wp_navigation', 'main' );
qa( $nav && ! str_contains( get_post( $nav )->post_content, 'Contact' ) && str_contains( get_post( $nav )->post_content, 'About' ), 'C: a skipped page is not in the menu' );
qa_ops( $home, array(
	array( 'op' => 'remove', 'key' => 'ask' ),
	array( 'op' => 'add', 'type' => 'text', 'key' => 'mine', 'after' => 'intro', 'data' => array( 'heading' => 'Mine' ) ),
	array( 'op' => 'move', 'key' => 'call', 'at' => 'start' ),
	array( 'op' => 'update', 'key' => 'work', 'data' => array( 'intro' => null ) ),
) );
$install( $v2 );
$opts = array( 'whole' => true );
$plan = qa_status( flxk_plan( 'qa-sections', $base(), $opts ) );
qa_same( array( 'manual', 'manual', false ), array( $plan['content:page:home#ask'] ?? '', $plan['content:page:home#work:intro'] ?? '', isset( $plan['content:page:home#mine'] ) ), 'C: a deleted section and an emptied field count as changed by hand; an own section is not touched' );
flxk_apply_preset( 'qa-sections' );
qa_same( array( 'call', 'news', 'intro', 'mine', 'work' ), array_keys( qa_sections( $home ) ), 'C: the deleted section stays away, own section and own order stay, the new section comes next to its neighbour' );
qa( ! isset( qa_sections( $home )['work']['data']['intro'] ), 'C: the emptied field stays empty' );
$r = flxk_apply_preset( 'qa-sections', 'apply', array( 'content:page:home#ask', 'content:page:home#work:intro' ), array( 'content:page:home#ask', 'content:page:home#work:intro' ) );
qa_same( array( true, 'Three things' ), array( isset( qa_sections( $home )['ask'] ), qa_sections( $home )['work']['data']['intro'] ?? '' ), 'C: both come back only when asked for' );
flxk_revert_run( $r['run'] );
qa_same( array( false, false ), array( isset( qa_sections( $home )['ask'] ), isset( qa_sections( $home )['work']['data']['intro'] ) ), 'C: and that alone can be undone' );
$plan = qa_status( flxk_plan( 'qa-sections', $base(), $opts ) );
qa_same( 'manual', $plan['content:page:home#ask'] ?? '', 'C: after that undo the deleted section still counts as deleted by hand' );

$v3 = $v2;
$v3['version'] = '1.2.0';
array_splice( $v3['content'][0]['sections'], 1, 1 ); // "work" is gone.
array_splice( $v3['content'][1]['sections'], 1, 1 ); // "story" is gone.
$install( $v3 );
$plan = qa_status( flxk_plan( 'qa-sections', $base(), $opts ) );
qa_same( array( 'manual', 'change' ), array( $plan['content:page:home#work'] ?? '', $plan['content:page:about#story'] ?? '' ), 'C: a section the preset dropped goes only when nobody changed it' );
$r     = flxk_apply_preset( 'qa-sections' );
$about = flxk_find_by_key( 'page', 'about' );
qa_same( array( true, false ), array( isset( qa_sections( $home )['work'] ), isset( qa_sections( $about )['story'] ) ), 'C: … and so it does' );
qa_edit( $about, 'head', array( 'heading' => 'Later, by hand' ) );
$x = flxk_revert_run( $r['run'] );
qa_same( array( 'Later, by hand', true, array( 'content:page:about#head:heading' ) ), array( qa_sections( $about )['head']['data']['heading'], isset( qa_sections( $about )['story'] ), $x['skipped'] ), 'C: undo after a later edit: the section is back, the edit stays and is reported' );

// Order: follows the preset only while nobody moved sections.
$install( $v2 );
$v4 = $v2;
$v4['content'][1]['sections'] = array_reverse( $v4['content'][1]['sections'] );
$v4['content'][0]['sections'] = array_reverse( $v4['content'][0]['sections'] );
$install( $v4 );
$plan = qa_status( flxk_plan( 'qa-sections', $base(), $opts ) );
qa_same( array( 'change', 'manual' ), array( $plan['content:page:about#:order'] ?? '', $plan['content:page:home#:order'] ?? '' ), 'C: a new order: taken where nobody moved anything, offered where somebody did' );
flxk_apply_preset( 'qa-sections' );
qa_same( array( 'story', 'head' ), array_keys( qa_sections( $about ) ), 'C: new order applied' );

// A page moved to the trash does not come back.
wp_trash_post( $about );
$plan = qa_status( flxk_plan( 'qa-sections', $base(), $opts ) );
qa_same( array( 'manual', false ), array( $plan['content:page:about'] ?? '', isset( $plan['content:page:about#head'] ) ), 'C: a page that was deleted is not made again' );
$undo_all( 'qa-sections' );
wp_delete_post( $about, true );
qa_same( array(), qa_diff( $before, qa_dump() ), 'C: after undoing everything the site is what it was' );

/* ---------- D: interrupted ---------- */
$install( $v1 );
$r = flxk_apply_preset( 'qa-sections', 'apply', array(), null, array( 'pages' => $pages, 'budget' => 0.000001 ) );
qa_same( array( false, 1 ), array( $r['finished'] ?? null, $r['done'] ?? null ), 'D: a run stops when its time is up' );
$busy = flxk_apply_preset( 'qa-sections' );
qa_same( 'unfinished', is_wp_error( $busy ) ? $busy->get_error_code() : '', 'D: nothing else starts meanwhile' );
for ( $n = 0; $n < 9 && ! flxk_find_by_key( 'page', 'home' ); $n++ ) {
	$r = flxk_run_continue( $r['run'], 0.000001 );
}
$half = qa_dump();
qa( array() !== qa_diff( $before, $half ) && 'draft' === get_post_status( flxk_find_by_key( 'page', 'home' ) ), 'D: half way, visitors do not see the new page yet' );
flxk_revert_run( $r['run'] );
qa_same( array(), qa_diff( $before, qa_dump() ), 'D: a half run can be undone' );
$r = flxk_apply_preset( 'qa-sections', 'apply', array(), null, array( 'pages' => $pages, 'budget' => 0.000001 ) );
for ( $n = 0; empty( $r['finished'] ) && $n < 60; $n++ ) {
	$r = flxk_run_continue( $r['run'], 0.000001 );
}
qa_same( array( true, array(), array() ), array( $r['finished'] ?? null, $r['errors'] ?? null, flxk_unfinished() ), 'D: or goes on step by step to the end' );
$left = array_filter( qa_status( flxk_plan( 'qa-sections', $base(), $opts ) ), static fn( $x ) => 'same' !== $x );
qa_same( array(), $left, 'D: with the same result as in one go' );
$undo_all( 'qa-sections' );
qa_same( array(), qa_diff( $before, qa_dump() ), 'D: and is undone as one' );
// The process dies after a page was saved and before that was noted.
$die = static function ( $id ) use ( $fixture ) { if ( $id === $fixture['about-qa'] ) { throw new Exception( 'killed' ); } };
add_action( 'flx_sections_patched', $die );
try { flxk_apply_preset( 'qa-sections', 'apply', array(), null, array( 'pages' => $pages ) ); } catch ( Exception $e ) { unset( $e ); }
remove_action( 'flx_sections_patched', $die );
flxk_unlock();
$run = (string) array_key_first( flxk_unfinished() );
qa( '' !== $run, 'D: a run whose process died is listed as unfinished' );
$r = flxk_run_continue( $run );
qa_same( array( true, array( 'head', 'story' ) ), array( $r['finished'] ?? null, array_keys( qa_sections( $fixture['about-qa'] ) ) ), 'D: it goes on, no section twice' );
$undo_all( 'qa-sections' );
qa_same( array(), qa_diff( $before, qa_dump() ), 'D: and still knows what was there before' );

/* ---------- E: from body to sections, export, starts ---------- */
$old = $v1;
$old['content'] = array( array( 'type' => 'page', 'key' => 'legacy', 'title' => 'Legacy', 'body' => $para( 'Old text' ) ), array( 'type' => 'page', 'key' => 'legacy2', 'title' => 'Legacy 2', 'body' => $para( 'Old text' ) ) );
unset( $old['wp'] );
$install( $old );
flxk_apply_preset( 'qa-sections' );
$one = flxk_find_by_key( 'page', 'legacy' );
$two = flxk_find_by_key( 'page', 'legacy2' );
wp_update_post( array( 'ID' => $two, 'post_content' => $para( 'By hand' ) ) );
$new = $old;
foreach ( array( 0, 1 ) as $i ) {
	unset( $new['content'][ $i ]['body'] );
	$new['content'][ $i ]['sections'] = array( array( 'key' => 'text', 'type' => 'text', 'data' => array( 'heading' => 'New text' ) ) );
}
$install( $new );
$plan = qa_status( flxk_plan( 'qa-sections', $base(), $opts ) );
qa_same( array( 'change', 'manual' ), array( $plan['content:page:legacy'], $plan['content:page:legacy2'] ), 'E: a page of an older version becomes sections only when nobody changed it' );
flxk_apply_preset( 'qa-sections' );
qa( isset( qa_sections( $one )['text'] ) && str_contains( get_post( $two )->post_content, 'By hand' ), 'E: … and so it does' );
$undo_all( 'qa-sections' );

// The same as an update that somebody has to approve; "legacy3" is a page of the site itself at that address.
$own3 = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Own', 'post_name' => 'legacy3', 'post_content' => $para( 'Own text' ) ) );
$install( $old );
flxk_apply_preset( 'qa-sections' );
$one = flxk_find_by_key( 'page', 'legacy' );
$two = flxk_find_by_key( 'page', 'legacy2' );
wp_update_post( array( 'ID' => $two, 'post_content' => $para( 'By hand' ) ) );
$st = flxk_state( 'qa-sections' ); // A site from before "See what is new".
unset( $st['content_ver'] );
flxk_save_state( 'qa-sections', $st );
$move               = $new;
$move['version']    = '1.0.1';
$move['content'][]  = array( 'type' => 'page', 'key' => 'legacy3', 'title' => 'Legacy 3', 'sections' => $new['content'][0]['sections'] );
$move['migrations'] = array( array( 'id' => 'to-sections', 'title' => 'Pages as sections', 'auto' => false, 'content' => array_merge( $move['content'], array(
	array( 'type' => 'navigation', 'key' => 'qa-foot', 'title' => 'QA foot', 'items' => array( array( 'label' => 'Legacy', 'page' => '@page:legacy' ) ) ),
	array( 'type' => 'part', 'key' => 'footer', 'body' => '<!-- wp:navigation {"ref":{id:@navigation:qa-foot}} /-->' ),
) ) ) );
$install( $move );
$mig    = $move['migrations'][0];
$before3 = qa_dump();
flxk_auto_migrations();
qa_same( array( 'to-sections' ), array_column( flxk_pending_migrations( 'qa-sections' ), 'id' ), 'E: an update that is not "auto" waits' );
$plan = qa_status( flxk_plan( 'qa-sections', $mig ) );
qa_same( array( 'change', 'manual', 'manual' ), array( $plan['content:page:legacy'], $plan['content:page:legacy2'], $plan['content:page:legacy3'] ), 'E: as an update: own pages and pages changed by hand are listed, not touched' );
qa_same( $before3, qa_dump(), 'E: … and looking at it changes nothing' );
$late = $move;
$late['migrations'][0]['requires'] = array( 'theme' => get_template() . '>=0.1', 'plugins' => array( 'flx-setup>=1.0', 'flx-blocks>=999.0', 'qa-none' ) );
$install( $late );
$r = flxk_apply_migration( 'qa-sections', 'to-sections' );
qa_same( array( 'requirements', true, true, false ), is_wp_error( $r ) ? array( $r->get_error_code(), str_contains( $r->get_error_message(), ' 999.0, qa-none' ), $before3 === qa_dump(), str_contains( $r->get_error_message(), 'Flux Setup' ) ) : $r, 'E: a plugin that is off or too old is named and nothing changes' );
$install( $move );
$r = flxk_apply_migration( 'qa-sections', 'to-sections' );
qa_same( array(), is_wp_error( $r ) ? $r->get_error_message() : $r['errors'], 'E: as an update: no errors' );
qa_same( array( array( 'text' ), 'Legacy', 'legacy' ), array( array_keys( qa_sections( $one ) ), get_post( $one )->post_title, get_post( $one )->post_name ), 'E: the page keeps its title and address' );
qa( str_contains( get_post( $two )->post_content, 'By hand' ) && str_contains( get_post( $own3 )->post_content, 'Own text' ), 'E: the two others are as they were' );
$foot = get_block_template( get_stylesheet() . '//footer', 'wp_template_part' );
qa( str_contains( (string) ( $foot->content ?? '' ), '"ref":' . flxk_find_by_key( 'wp_navigation', 'qa-foot' ) . '}' ), 'E: a footer after its menu knows the menu' );
qa_same( '1.0.1', flxk_state( 'qa-sections' )['content_ver'] ?? '', 'E: later versions are offered from here on' );
$x = flxk_revert_run( $r['run'] );
qa_same( array( array(), array() ), array( is_wp_error( $x ) ? $x->get_error_message() : $x['skipped'], qa_diff( $before3, qa_dump() ) ), 'E: undone, everything is what it was' );
$r = flxk_apply_migration( 'qa-sections', 'to-sections', array( 'force' => array( 'content:page:legacy2', 'content:page:legacy2#text' ) ) );
qa_same( array( 'text' ), array_keys( qa_sections( $two ) ), 'E: a page changed by hand is taken when its row is chosen' );
$undo_all( 'qa-sections' );
wp_delete_post( $own3, true );

$install( $v1 );
flxk_apply_preset( 'qa-sections' );
$out   = flxk_export( array( 'pages' => true ) );
$found = array();
foreach ( $out['content'] as $item ) {
	$found[ $item['type'] . ':' . $item['key'] ] = $item;
}
qa( isset( $found['page:home-qa']['sections'] ) && ! isset( $found['page:home-qa']['body'] ) && isset( $found['page:team']['body'] ), 'E: export: sections as data, other pages as body' );
$link = $found['page:home-qa']['sections'][0]['data'] ?? array();
qa_same( array( '@page:contact-qa', true ), array( $link['link']['page'] ?? '', str_starts_with( (string) ( $link['image']['id'] ?? $link['image'] ?? '' ), '@media:' ) ), 'E: export: links and pictures as references' );
qa( isset( $out['media'][ substr( (string) ( $link['image']['id'] ?? '' ), 7 ) ]['url'] ), 'E: export: the picture is in "media"' );
qa_same( true, flxk_validate( $out ), 'E: export: the result is a valid preset' );
$undo_all( 'qa-sections' );

$more                = $v1;
$more['variants']    = array(
	'one' => array( 'name' => 'One', 'content' => array( array( 'type' => 'page', 'key' => 'extra', 'title' => 'Extra', 'sections' => array( array( 'key' => 't', 'type' => 'text', 'data' => array( 'heading' => 'Extra' ) ) ) ) ) ),
	'two' => array( 'name' => 'Two', 'when' => array( 'flx-blocks' ), 'wp' => array( 'blogdescription' => 'Two' ) ),
);
$install( $more );
qa_same( array( true, 'two' ), array( flxk_validate( $more ), flxk_get_preset( 'qa-sections' )['variant'] ), 'E: starts: the one that fits the active plugins is offered first' );
flxk_apply_preset( 'qa-sections', 'apply', array(), null, array( 'variant' => 'one' ) );
qa( flxk_find_by_key( 'page', 'extra' ) > 0 && 'one' === flxk_get_preset( 'qa-sections' )['variant'], 'E: starts: the chosen one is applied and remembered' );
$undo_all( 'qa-sections' );
qa_same( array(), qa_diff( $before, qa_dump() ), 'E: the site is what it was' );

// A site that has a page for its posts keeps it; links of the preset go there.
$news = (int) wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'News', 'post_name' => 'news-qa' ) );
$was  = array( 'show_on_front' => get_option( 'show_on_front' ), 'page_for_posts' => get_option( 'page_for_posts' ), 'page_on_front' => get_option( 'page_on_front' ) );
update_option( 'show_on_front', 'page' );
update_option( 'page_on_front', $home );
update_option( 'page_for_posts', $news );
$before = qa_dump();
$blog   = array(
	'format'  => 'flx-preset/1',
	'id'      => 'qa-sections',
	'name'    => 'QA',
	'version' => '9',
	'wp'      => array( 'page_for_posts' => '@page:blog' ),
	'content' => array(
		array( 'type' => 'page', 'key' => 'blog', 'title' => 'Blog', 'purpose' => 'blog', 'body' => '' ),
		array( 'type' => 'page', 'key' => 'other', 'title' => 'Other', 'sections' => array( array( 'key' => 'call', 'type' => 'cta', 'data' => array( 'heading' => 'Read', 'link' => array( 'page' => '@page:blog', 'label' => 'All' ) ) ) ) ),
	),
);
$install( $blog );
flxk_apply_preset( 'qa-sections', 'apply', array(), array( 'content:page:other', 'content:page:other#call' ) );
$other = flxk_find_by_key( 'page', 'other' );
qa_same( array( 0, $news, $news ), array( flxk_find_by_key( 'page', 'blog' ), qa_sections( $other )['call']['data']['link']['page'] ?? 0, (int) get_option( 'page_for_posts' ) ), 'E: the page for posts of the site is used, no second one is made' );
flxk_apply_preset( 'qa-sections', 'apply', array(), array( 'wp:page_for_posts' ) );
$install( array( 'version' => '10', 'wp' => array( 'page_for_posts' => '@page:blog', 'wp_page_for_privacy_policy' => '@page:none' ) ) + $blog );
$policy = get_option( 'wp_page_for_privacy_policy' );
flxk_sync_preset( 'qa-sections' );
qa_same( array( $news, $policy, '10' ), array( (int) get_option( 'page_for_posts' ), get_option( 'wp_page_for_privacy_policy' ), flxk_state( 'qa-sections' )['ver'] ?? '' ), 'E: a new version syncs the settings without emptying a page setting' );
$undo_all( 'qa-sections' );
qa_same( array(), qa_diff( $before, qa_dump() ), 'E: the site is what it was' );
wp_delete_post( $news, true );
array_map( 'update_option', array_keys( $was ), $was );

// WordPress makes a draft of the privacy policy on every new site; a preset with that page takes it over whole.
$draft  = wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'Policy draft', 'post_name' => 'qa-policy', 'post_content' => '<!-- wp:paragraph --><p>Suggested text</p><!-- /wp:paragraph -->' ) );
$before = qa_dump();
$install(
	array(
		'format'  => 'flx-preset/1',
		'id'      => 'qa-sections',
		'name'    => 'QA',
		'version' => '11',
		'content' => array( array( 'type' => 'page', 'key' => 'policy', 'slug' => 'qa-policy', 'title' => 'Our policy', 'status' => 'publish', 'meta' => array( '_flxseo_title' => 'Policy | QA' ), 'sections' => array( array( 'key' => 'text', 'type' => 'text', 'data' => array( 'heading' => 'Policy' ) ) ) ) ),
	)
);
flxk_apply_preset( 'qa-sections', 'apply' );
qa_same( array( 'publish', 'Our policy', $draft, 'Policy | QA', array( 'text' ) ), array( get_post_status( $draft ), get_the_title( $draft ), flxk_find_by_key( 'page', 'policy' ), get_post_meta( $draft, '_flxseo_title', true ), array_keys( qa_sections( $draft ) ) ), 'E: an unused draft at the address of a page is taken over and published' );
$undo_all( 'qa-sections' );
qa_same( array(), qa_diff( $before, qa_dump() ), 'E: the draft is what it was' );
wp_delete_post( $draft, true );

/* ---------- F: the preset of the theme ---------- */
$file = dirname( __DIR__, 3 ) . '/themes/fluxwp/preset/preset.json';
if ( is_file( $file ) ) {
	$theme = flxk_load_file( $file );
	qa_same( true, is_wp_error( $theme ) ? $theme->get_error_message() : flxk_validate( $theme ), 'F: valid' );
	foreach ( is_wp_error( $theme ) ? array() : array_keys( $theme['variants'] ) as $start ) {
		$doc  = flxk_base_of( flxk_with_variant( $theme, $start ) );
		$plan = flxk_plan( 'qa-sections', $doc, array( 'whole' => true ) );
		$warn = array_filter( $plan['warnings'], static fn( $w ) => ! str_contains( $w, '"product"' ) && ( class_exists( 'WooCommerce' ) || ! str_contains( $w, 'WooCommerce' ) ) ); // Without a shop its section waits.
		qa_same( array(), array_values( $warn ), 'F: ' . $start . ': every section type, field and icon exists' );
		$keys = array();
		foreach ( $doc['content'] as $c ) {
			$keys[] = '@' . $c['type'] . ':' . $c['key'];
		}
		foreach ( array_keys( $doc['media'] ) as $m ) {
			$keys[] = '@media:' . $m;
			qa( is_file( dirname( $file ) . '/' . $doc['media'][ $m ]['file'] ), 'F: ' . $start . ': picture ' . $m );
		}
		preg_match_all( '/@(?:page|media):[a-z0-9-]+/', (string) wp_json_encode( array( $doc['content'], $doc['wp'] ) ), $m );
		qa_same( array(), array_values( array_diff( array_unique( $m[0] ), $keys ) ), 'F: ' . $start . ': every link and picture is in the preset' );
	}
}

/* ---------- A picture with the slug of a page ---------- */
$picture = wp_insert_post( array( 'post_type' => 'attachment', 'post_status' => 'inherit', 'post_name' => 'qa-muhendislik', 'post_title' => 'QA picture' ) );
qa_same( 0, flxk_importers()['page']['find']( array( 'type' => 'page', 'key' => 'qa-no-such-page', 'slug' => 'qa-muhendislik' ) ), 'G: a picture is not taken for the page of the same slug' );
wp_delete_post( $picture, true );

/* ---------- Clean up ---------- */
foreach ( array_merge( array_values( $fixture ), array( $menu ) ) as $id ) {
	wp_delete_post( $id, true );
}
foreach ( get_posts( array( 'post_type' => array( 'page', 'wp_navigation' ), 'post_status' => 'trash', 'meta_key' => '_flxk_key', 'fields' => 'ids', 'numberposts' => 100 ) ) as $id ) {
	wp_delete_post( $id, true );
}
foreach ( get_posts( array( 'post_type' => 'attachment', 'meta_key' => '_flxk_media', 'fields' => 'ids', 'numberposts' => 20 ) ) as $id ) {
	if ( str_starts_with( (string) get_post_meta( $id, '_flxk_media', true ), 'qa-sections:' ) ) {
		wp_delete_attachment( $id, true );
	}
}
delete_option( 'flxqa_sections' );
foreach ( array( 'show_on_front', 'page_on_front', 'blogdescription' ) as $o ) {
	update_option( $o, $zero[ 'option ' . $o ] ?? '' );
}
flxk_save_state( FLXK_SITE, null );
array_map( 'unlink', (array) glob( $dir . '/*' ) );
rmdir( $dir );
echo "\n{$qa_pass} passed, {$qa_fail} failed\n";
exit( min( 1, $qa_fail ) );
