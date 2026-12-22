<?php
/**
 * Pages written as sections, part of presets.php: starts, a choice per page, own details, front-end preview,
 * an interrupted run and a section change that waits for approval.
 */

if ( ! FLXK_Section_Merge::ready() ) {
	echo "  (sections: Flux Blocks is not active, skipped)\n";
	return;
}
$flxk_t_front = array( get_option( 'show_on_front' ), get_option( 'page_on_front' ) );
$flxk_t_own   = (int) wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Contact us', 'post_name' => 'contact-us', 'post_content' => '<!-- wp:paragraph --><p>Write to <a href="mailto:own@example.org">own@example.org</a></p><!-- /wp:paragraph -->' ) );
$flxk_t_text  = static fn( string $heading, string $intro ): array => array( 'key' => 'head', 'type' => 'page-head', 'data' => array( 'heading' => $heading, 'intro' => $intro ) );
$flxk_t_doc   = array(
	'format'   => 'flx-preset/1',
	'id'       => 'qa-pages',
	'name'     => 'QA pages',
	'version'  => '1',
	'variants' => array(
		'one' => array( 'name' => 'One', 'content' => array( array( 'type' => 'page', 'key' => 'contact', 'title' => 'Contact', 'purpose' => 'contact', 'sections' => array( $flxk_t_text( 'Write', 'First text' ) ) ), array( 'type' => 'page', 'key' => 'qa-new', 'title' => 'QA new', 'sections' => array( $flxk_t_text( 'New', 'First text' ) ) ) ) ),
		'two' => array( 'name' => 'Two', 'content' => array( array( 'type' => 'page', 'key' => 'qa-two', 'title' => 'QA two', 'sections' => array( $flxk_t_text( 'Two', 'Text' ) ) ) ) ),
	),
);
$flxk_t_bad   = $flxk_t_doc;
$flxk_t_bad['variants']['one']['content'][0]['sections'][0]['key'] = 'Not a key';
$r = flxk_t_op( 'FlxSetupPresetImport', array( 'input' => array( 'json' => (string) wp_json_encode( $flxk_t_bad ) ) ), $admin );
flxt_same( array( array( 'INVALID_INPUT', 'json' ) ), flxk_t_errors( $r, 'flxSetupPresetImport' ), 'sections: a bad section key is refused on import' );
flxk_t_op( 'FlxSetupPresetImport', array( 'input' => array( 'json' => (string) wp_json_encode( $flxk_t_doc ) ) ), $admin );
$list = array_column( flxk_t_op( 'FlxSetupPresets', array(), $admin )['data']['flxSetupPresets']['presets'] ?? array(), null, 'id' );
flxt_same( array( array( 'one', 'two' ), false ), array( array_column( $list['qa-pages']['variants'] ?? array(), 'id' ), $list['qa-pages']['newContent'] ?? null ), 'sections: the starts are listed' );

$vars = array( 'kind' => 'PRESET', 'id' => 'qa-pages', 'variant' => 'one' );
$raw  = flxk_t_op( 'FlxSetupPresetPreview', $vars, $admin )['data']['flxSetupPresetPreview'] ?? array();
$page = array_column( $raw['pages'] ?? array(), null, 'key' );
flxt_same( array( 'SKIP', $flxk_t_own, 'NEW', 0 ), array( $page['contact']['mode'] ?? null, $page['contact']['pageId'] ?? null, $page['qa-new']['mode'] ?? null, $page['qa-new']['pageId'] ?? null ), 'sections: the contact page of the site is found and left alone, the other page is new' );
flxt_ok( in_array( $flxk_t_own, array_column( $raw['sitePages'] ?? array(), 'id' ), true ), 'sections: the pages of the site can be chosen' );
$two = flxk_t_rows( array( 'variant' => 'two' ) + $vars, $admin );
flxt_ok( isset( $two['content:page:qa-two#head'] ) && ! isset( $two['content:page:qa-new'] ), 'sections: another start brings its own pages' );
$choice = array( array( 'key' => 'contact', 'mode' => 'APPEND', 'pageId' => $flxk_t_own ) );
$v      = flxk_t_rows( $vars + array( 'pages' => $choice ), $admin );
flxt_same( array( 'content:page:contact', 'ADD', "Write\nFirst text" ), array( $v['content:page:contact#head']['parent'] ?? null, $v['content:page:contact#head']['status'] ?? null, $v['content:page:contact#head']['new']['text'] ?? null ), 'sections: a section is a row under its page' );
$r = flxk_t_op( 'FlxSetupPresetPreview', $vars + array( 'pages' => array( array( 'key' => 'contact', 'mode' => 'REPLACE', 'pageId' => 999999 ) ) ), $admin );
flxt_same( 'INVALID_INPUT', flxt_code( $r ), 'sections: a page that does not exist → INVALID_INPUT' );

// Preview on the front end: a link, nothing written.
$before = get_post( $flxk_t_own )->post_content;
$all    = array( 'content:page:contact', 'content:page:contact#head', 'content:page:qa-new', 'content:page:qa-new#head' );
$link   = flxk_t_op( 'FlxSetupPresetPreviewLink', array( 'input' => $vars + array( 'pages' => $choice, 'selected' => $all, 'target' => 'content:page:contact' ) ), $admin )['data']['flxSetupPresetPreviewLink'] ?? array();
flxt_same( array( 1, get_permalink( $flxk_t_own ), $before ), array( preg_match( '/[?&]flx_preset_preview=[A-Za-z0-9]{32}/', (string) ( $link['after'] ?? '' ) ), $link['before'] ?? null, get_post( $flxk_t_own )->post_content ), 'preview link: a one-time address, nothing written' );
$r = flxk_t_op( 'FlxSetupPresetPreviewLink', array( 'input' => $vars + array( 'selected' => $all, 'target' => 'wp:blogname' ) ), $admin );flxt_same( 'NOT_FOUND', flxt_code( $r ), 'preview link: only pages have one → NOT_FOUND' );

// Apply below the own page; undo gives the page back.
$r   = flxk_t_op( 'FlxSetupPresetApply', array( 'input' => $vars + array( 'pages' => $choice, 'selected' => $all ) ), $admin )['data']['flxSetupPresetApply'] ?? array();
$new = flxk_find_by_key( 'page', 'qa-new' );
$now = get_post( $flxk_t_own )->post_content;
flxt_same( array( true, 4, 'publish', true, true ), array( $r['finished'] ?? null, $r['written'] ?? null, get_post_status( $new ), str_starts_with( $now, $before ), str_contains( $now, '"heading":"Write"' ) ), 'apply: a new page, and the section below what was on the own page' );
$r = flxk_t_op( 'FlxSetupPresetRevert', array( 'input' => array( 'run' => (string) ( $r['run'] ?? '' ) ) ), $admin );
flxt_same( array( array(), $before, 'trash' ), array( $r['data']['flxSetupPresetRevert']['errors'] ?? null, get_post( $flxk_t_own )->post_content, get_post_status( $new ) ), 'undo: the own page is what it was, the new one is in the trash' );
wp_delete_post( $new, true );

// An interrupted run: listed, blocks others, goes on to the end.
wp_set_current_user( $admin );
$half = flxk_apply_preset( 'qa-pages', 'apply', array(), null, array( 'variant' => 'two', 'budget' => 0.000001 ) );
wp_set_current_user( 0 );
$open = flxk_t_op( 'FlxSetupPresets', array(), $admin )['data']['flxSetupPresets']['unfinished'] ?? array();
flxt_same( array( false, $half['run'] ?? '' ), array( $half['finished'] ?? null, $open['run'] ?? null ), 'interrupted: listed' );
$r = flxk_t_op( 'FlxSetupPresetApply', array( 'input' => $vars + array( 'selected' => array( 'content:page:qa-new' ) ) ), $admin );
flxt_same( 'CONFLICT', flxk_t_errors( $r, 'flxSetupPresetApply' )[0][0] ?? null, 'interrupted: nothing else starts meanwhile → CONFLICT' );
for ( $i = 0, $r = array(); $i < 20 && empty( $r['finished'] ); $i++ ) {
	$r = flxk_t_op( 'FlxSetupPresetContinue', array( 'input' => array( 'run' => (string) $half['run'] ) ), $admin )['data']['flxSetupPresetContinue'] ?? array();
}
flxt_same( array( true, 'publish', null ), array( $r['finished'] ?? null, get_post_status( flxk_find_by_key( 'page', 'qa-two' ) ), flxk_t_op( 'FlxSetupPresets', array(), $admin )['data']['flxSetupPresets']['unfinished'] ?? null ), 'interrupted: goes on to the end' );
$r = flxk_t_op( 'FlxSetupPresetContinue', array( 'input' => array( 'run' => 'nope' ) ), $admin );flxt_same( 'NOT_FOUND', flxt_code( $r ), 'interrupted: an unknown run → NOT_FOUND' );
$two = flxk_find_by_key( 'page', 'qa-two' );

// A section change from outside waits; a page that changed meanwhile is not overwritten.
$base  = FLXBK_Section_Service::base( get_post( $two )->post_content );
$patch = FLXK_Section_Patches_Service::submit( $two, array( array( 'op' => 'update', 'key' => 'head', 'data' => array( 'intro' => 'Proposed' ) ) ), $base, 'QA words', 'QA client' );
$ask   = array( 'kind' => 'PATCH', 'id' => (string) $patch );
$raw   = flxk_t_op( 'FlxSetupPresetPreview', $ask, $admin )['data']['flxSetupPresetPreview'] ?? array();
$rows  = $raw['groups'][0]['rows'] ?? array();
flxt_same( array( 'QA words', $base, 'CHANGE' ), array( $raw['title'] ?? null, $raw['base'] ?? null, $rows[1]['status'] ?? null ), 'section change: waits with its note, fingerprint and difference' );
$go = array( 'input' => $ask + array( 'selected' => array_column( $rows, 'target' ), 'base' => 'stale' ) );
flxt_same( array( array( 'CONFLICT', 'base' ) ), flxk_t_errors( flxk_t_op( 'FlxSetupPresetApply', $go, $admin ), 'flxSetupPresetApply' ), 'section change: a page that changed since → CONFLICT base' );
$go['input']['base'] = $raw['base'] ?? '';
$r                   = flxk_t_op( 'FlxSetupPresetApply', $go, $admin )['data']['flxSetupPresetApply'] ?? array();
flxt_same( array( array(), true ), array( $r['errors'] ?? null, str_contains( get_post( $two )->post_content, 'Proposed' ) ), 'section change: approved' );
flxt_same( array(), flxk_t_op( 'FlxSetupPresetPreview', $ask, $admin )['data']['flxSetupPresetPreview']['groups'] ?? null, 'section change: nothing is left to decide' );

flxk_t_op( 'FlxSetupPresetRemove', array( 'input' => array( 'id' => 'qa-pages' ) ), $admin );
wp_delete_post( $two, true );
wp_delete_post( $flxk_t_own, true );
update_option( 'show_on_front', $flxk_t_front[0] );
update_option( 'page_on_front', $flxk_t_front[1] );
@unlink( flxk_upload_dir() . 'qa-pages/preset.json' ); // phpcs:ignore
@rmdir( flxk_upload_dir() . 'qa-pages' ); // phpcs:ignore
