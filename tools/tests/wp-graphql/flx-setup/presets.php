<?php
/**
 * Presets part of the FluxWP Panel contract tests: loaded by contract-test.php ($admin, $sub, flxk_t_op()).
 * Everything goes through the persisted operations of the Presets screen: import → preview → selective apply →
 * a value changed by hand → apply anyway → undo → update (apply, skip) → patch (approve, reject) → profile →
 * history → removal → export.
 */

$flxk_t_restore = array();
foreach ( array( 'flx_profile', 'flxk_state', 'flxk_history', 'flxk_patches', 'flxk_settings', 'flxk_install_queue', 'blogdescription', 'flxqa_presets' ) as $flxk_t_name ) {
	$flxk_t_restore[ $flxk_t_name ] = get_option( $flxk_t_name, null );
}

// Permissions.
foreach ( array(
	'FlxSetupPresets'            => array(),
	'FlxSetupPresetPreview'      => array( 'kind' => 'PRESET', 'id' => 'x' ),
	'FlxSetupProfile'            => array(),
	'FlxSetupPresetHistory'      => array(),
	'FlxSetupPresetTools'        => array(),
	'FlxSetupPresetApply'        => array( 'input' => array( 'kind' => 'PRESET', 'id' => 'x', 'selected' => array( 'wp:blogname' ) ) ),
	'FlxSetupPresetContinue'     => array( 'input' => array( 'run' => 'x' ) ),
	'FlxSetupPresetPreviewLink'  => array( 'input' => array( 'kind' => 'PRESET', 'id' => 'x', 'selected' => array(), 'target' => 'content:page:x' ) ),
	'FlxSetupPresetRemove'       => array( 'input' => array( 'id' => 'x' ) ),
	'FlxSetupPresetRevert'       => array( 'input' => array( 'run' => 'x' ) ),
	'FlxSetupPresetUpdateSkip'   => array( 'input' => array( 'id' => 'x', 'update' => 'y' ) ),
	'FlxSetupPresetRequirements' => array( 'input' => array( 'id' => 'x' ) ),
	'FlxSetupPresetPatchReject'  => array( 'input' => array( 'id' => 'x' ) ),
	'FlxSetupPresetImport'       => array( 'input' => array( 'json' => '{}' ) ),
	'FlxSetupProfileSave'        => array( 'input' => array( 'fields' => array() ) ),
	'FlxSetupPresetSettingsSave' => array( 'input' => array( 'mcpDirect' => true ) ),
) as $op => $vars ) {
	flxt_same( 'UNAUTHENTICATED', flxt_code( flxk_t_op( $op, $vars ) ), "$op: visitor → UNAUTHENTICATED" );
	flxt_same( 'FORBIDDEN', flxt_code( flxk_t_op( $op, $vars, $sub ) ), "$op: subscriber → FORBIDDEN" );
}

/** Rows of a preview by target. */
function flxk_t_rows( array $vars, int $user ): array {
	$r   = flxk_t_op( 'FlxSetupPresetPreview', $vars, $user );
	$out = array( 'raw' => $r );
	foreach ( $r['data']['flxSetupPresetPreview']['groups'] ?? array() as $g ) {
		foreach ( $g['rows'] as $row ) {
			$out[ $row['target'] ] = $row + array( 'group' => $g['key'] );
		}
	}
	return $out;
}

// Import: what cannot be used is refused, a good file is listed and applies nothing.
delete_option( 'flxqa_presets' );
update_option( 'blogdescription', 'Before' );
$r = flxk_t_op( 'FlxSetupPresetImport', array( 'input' => array( 'json' => 'not json' ) ), $admin );
flxt_same( array( array( 'INVALID_INPUT', 'json' ) ), flxk_t_errors( $r, 'flxSetupPresetImport' ), 'import: broken JSON → INVALID_INPUT json' );
$r = flxk_t_op( 'FlxSetupPresetImport', array( 'input' => array( 'json' => '{"format":"flx-preset/1","id":"qa","name":"QA","content":[{"type":"page","key":"a","body":{"$file":"../../x"}}]}' ) ), $admin );
flxt_same( array( array( 'INVALID_INPUT', 'json' ) ), flxk_t_errors( $r, 'flxSetupPresetImport' ), 'import: "$file" references are refused' );
$preset = array(
	'format'      => 'flx-preset/1',
	'id'          => 'qa-contract',
	'name'        => 'QA preset',
	'description' => 'Contract test',
	'version'     => '1.0.0',
	'requires'    => array( 'plugins' => array( 'flx-not-there' ) ),
	'profile'     => array(
		'name'   => 'QA Org',
		'colors' => array( 'primary' => '#112233' ),
	),
	'wp'          => array( 'blogdescription' => 'After' ),
	'settings'    => array(
		'flxqa_presets' => array(
			'title'   => 'Hello {profile.name}',
			'enabled' => true,
			'items'   => array( array( 'label' => 'a' ) ),
		),
	),
	'content'     => array(
		array( 'type' => 'page', 'key' => 'qa', 'slug' => 'qa-contract-page', 'title' => 'QA page', 'body' => '<!-- wp:paragraph --><p>First paragraph</p><!-- /wp:paragraph -->' ),
	),
	'migrations'  => array(
		array( 'id' => '2026-01-title', 'title' => 'New title', 'desc' => 'Changes the title', 'settings' => array( 'flxqa_presets' => array( 'title' => 'Second title' ) ) ),
		array( 'id' => '2026-02-skip', 'title' => 'Not wanted', 'settings' => array( 'flxqa_presets' => array( 'title' => 'Third title' ) ) ),
	),
);
$bad                                          = $preset;
$bad['settings']['flxqa_presets']['api_key'] = 'secret-value-1';
$r = flxk_t_op( 'FlxSetupPresetImport', array( 'input' => array( 'json' => (string) wp_json_encode( $bad ) ) ), $admin );
flxt_same( array( 'INVALID_INPUT', false ), array( flxk_t_errors( $r, 'flxSetupPresetImport' )[0][0] ?? null, str_contains( (string) wp_json_encode( $r ), 'secret-value' ) ), 'import: a secret in the file is refused and not repeated' );
$r = flxk_t_op( 'FlxSetupPresetImport', array( 'input' => array( 'json' => (string) wp_json_encode( $preset ) ) ), $admin );
flxt_same( array( 'qa-contract', array() ), array( $r['data']['flxSetupPresetImport']['id'] ?? null, $r['data']['flxSetupPresetImport']['errors'] ?? null ), 'import: a valid file is stored' );
flxt_same( 'Before', get_option( 'blogdescription' ), 'import: nothing is applied' );
$find = static function () use ( $admin ): array {
	$r = flxk_t_op( 'FlxSetupPresets', array(), $admin );
	foreach ( $r['data']['flxSetupPresets']['presets'] ?? array() as $p ) {
		if ( 'qa-contract' === $p['id'] ) {
			return $p;
		}
	}
	return array();
};
$p = $find();
flxt_same( array( 'QA preset', false, '1.0.0', array( 'flx-not-there' ) ), array( $p['name'] ?? null, $p['applied'] ?? null, $p['version'] ?? null, $p['missingPlugins'] ?? null ), 'list: name, state, version and missing plugin' );
$r = flxk_t_op( 'FlxSetupPresetRequirements', array( 'input' => array( 'id' => 'qa-contract' ) ), $admin );
flxt_same( 'CONFLICT', flxk_t_errors( $r, 'flxSetupPresetRequirements' )[0][0] ?? null, 'requirements: a plugin no source has → CONFLICT with the reason' );

// Preview: plain names, groups, statuses; secrets never leave the server.
$vars = array( 'kind' => 'PRESET', 'id' => 'qa-contract' );
update_option( 'flxqa_presets', array( 'items' => array( array( 'label' => 'b', 'token' => 'secret-value-2' ) ) ) );
$v = flxk_t_rows( $vars, $admin );
flxt_same( array( 'CHANGE', false ), array( $v['option:flxqa_presets:items']['status'] ?? null, str_contains( (string) wp_json_encode( $v ), 'secret-value' ) ), 'preview: a secret inside a value of the site is left out' );
delete_option( 'flxqa_presets' );
$v = flxk_t_rows( $vars, $admin );
flxt_same( null, $v['raw']['errors'] ?? null, 'preview: no errors' );
flxt_same( array( 'CHANGE', 'wp', 'Before', 'After' ), array( $v['wp:blogdescription']['status'] ?? null, $v['wp:blogdescription']['group'] ?? null, $v['wp:blogdescription']['old']['text'] ?? null, $v['wp:blogdescription']['new']['text'] ?? null ), 'preview: a WordPress setting that changes' );
flxt_same( array( 'colors', 'COLOR', '#112233' ), array( $v['profile:colors.primary']['group'] ?? null, $v['profile:colors.primary']['new']['kind'] ?? null, $v['profile:colors.primary']['new']['text'] ?? null ), 'preview: a colour' );
flxt_same( array( 'pages', 'ADD', 'QA page', "QA page\nFirst paragraph" ), array( $v['content:page:qa']['group'] ?? null, $v['content:page:qa']['status'] ?? null, $v['content:page:qa']['what'] ?? null, $v['content:page:qa']['new']['text'] ?? null ), 'preview: a page as text, not as block markup' );
flxt_same( 'BOOL', $v['option:flxqa_presets:enabled']['new']['kind'] ?? null, 'preview: on / off value' );
flxt_same( 'NOT_FOUND', flxt_code( flxk_t_op( 'FlxSetupPresetPreview', array( 'kind' => 'PRESET', 'id' => 'nope' ), $admin ) ), 'preview: unknown preset → NOT_FOUND' );

// Fill mode keeps what is there.
$f = flxk_t_rows( $vars + array( 'mode' => 'FILL' ), $admin );
flxt_same( 'KEEP', $f['wp:blogdescription']['status'] ?? null, 'preview: fill mode keeps a filled value' );

// Apply: only what is selected.
$apply = static fn( array $selected, array $more = array() ): array => flxk_t_op( 'FlxSetupPresetApply', array( 'input' => $more + array( 'kind' => 'PRESET', 'id' => 'qa-contract', 'selected' => $selected ) ), $admin );
$r     = $apply( array() );
flxt_same( array( array( 'INVALID_INPUT', 'selected' ) ), flxk_t_errors( $r, 'flxSetupPresetApply' ), 'apply: an empty selection → INVALID_INPUT selected' );
$r = $apply( array( 'wp:blogdescription' ) );
$a = $r['data']['flxSetupPresetApply'] ?? array();
flxt_same( array( 1, 'After', false ), array( $a['written'] ?? null, get_option( 'blogdescription' ), get_option( 'flxqa_presets' ) ), 'apply: one selected value is written, the rest is not' );
flxt_ok( is_string( $a['run'] ?? null ) && ( $a['remaining'] ?? 0 ) > 0, 'apply: undo id and number of changes left' );
flxt_same( true, $find()['applied'] ?? null, 'list: the preset is applied now' );

// Changed by hand: kept, written only when forced, then undone.
$apply( array( 'option:flxqa_presets:title' ) );
flxt_same( 'Hello ', get_option( 'flxqa_presets' )['title'] ?? null, 'apply: a value uses the stored profile, not the unselected one' );
update_option( 'flxqa_presets', array( 'title' => 'By hand' ) );
$v = flxk_t_rows( $vars, $admin );
flxt_same( array( 'MANUAL', 'By hand' ), array( $v['option:flxqa_presets:title']['status'] ?? null, $v['option:flxqa_presets:title']['old']['text'] ?? null ), 'preview: a value changed by hand' );
$r = $apply( array( 'option:flxqa_presets:title' ) );
flxt_same( array( 0, 1, 'By hand' ), array( $r['data']['flxSetupPresetApply']['written'] ?? null, $r['data']['flxSetupPresetApply']['kept'] ?? null, get_option( 'flxqa_presets' )['title'] ), 'apply: selecting it is not enough' );
$r = $apply( array(), array( 'force' => array( 'option:flxqa_presets:title' ) ) );
flxt_same( array( 1, 'Hello ' ), array( $r['data']['flxSetupPresetApply']['written'] ?? null, get_option( 'flxqa_presets' )['title'] ), 'apply: "apply anyway" writes it' );
$run = (string) ( $r['data']['flxSetupPresetApply']['run'] ?? '' );
$r   = flxk_t_op( 'FlxSetupPresetRevert', array( 'input' => array( 'run' => $run ) ), $admin );
flxt_same( array( 1, 'By hand' ), array( $r['data']['flxSetupPresetRevert']['restored'] ?? null, get_option( 'flxqa_presets' )['title'] ), 'undo: the value of before is back' );
$r = flxk_t_op( 'FlxSetupPresetRevert', array( 'input' => array( 'run' => 'nope' ) ), $admin );
flxt_ok( ! empty( flxk_t_errors( $r, 'flxSetupPresetRevert' ) ) || ! empty( $r['errors'] ), 'undo: unknown id is an error' );

// Updates.
$ids = array_column( $find()['updates'] ?? array(), 'id' );
flxt_same( array( '2026-01-title', '2026-02-skip' ), $ids, 'updates: pending ones in order' );
$up = array( 'kind' => 'UPDATE', 'id' => 'qa-contract', 'update' => '2026-01-title' );
$v  = flxk_t_rows( $up, $admin );
flxt_ok( isset( $v['option:flxqa_presets:title'] ) && 'Second title' === $v['option:flxqa_presets:title']['new']['text'], 'updates: preview of one update' );
$r = flxk_t_op( 'FlxSetupPresetApply', array( 'input' => $up + array( 'selected' => array( 'option:flxqa_presets:title' ), 'force' => array( 'option:flxqa_presets:title' ) ) ), $admin );
flxt_same( 'Second title', get_option( 'flxqa_presets' )['title'], 'updates: applied' );
flxt_same( true, flxk_t_op( 'FlxSetupPresetUpdateSkip', array( 'input' => array( 'id' => 'qa-contract', 'update' => '2026-02-skip' ) ), $admin )['data']['flxSetupPresetUpdateSkip']['ok'] ?? null, 'updates: skipped' );
flxt_same( array(), $find()['updates'] ?? null, 'updates: none left' );

require __DIR__ . '/preset-pages.php';

// Patches: approve one, reject one.
$one = flxk_patch_submit( array( 'settings' => array( 'flxqa_presets' => array( 'title' => 'From AI' ) ) ), 'ai', 'QA patch' );
$two = flxk_patch_submit( array( 'settings' => array( 'flxqa_presets' => array( 'title' => 'Refused' ) ) ), 'mcp', '' );
flxt_ok( is_string( $one ) && is_string( $two ), 'patches: submitted' );
$list = flxk_t_op( 'FlxSetupPresets', array(), $admin )['data']['flxSetupPresets']['patches'] ?? array();
flxt_same( array(), array_diff( array( $one, $two ), array_column( $list, 'id' ) ), 'patches: both wait' );
$v = flxk_t_rows( array( 'kind' => 'PATCH', 'id' => $one ), $admin );
flxt_ok( str_contains( (string) ( $v['option:flxqa_presets:title']['note'] ?? '' ), 'QA preset' ), 'patches: the preset that wrote the value is named' );
$r = flxk_t_op( 'FlxSetupPresetApply', array( 'input' => array( 'kind' => 'PATCH', 'id' => $one, 'selected' => array( 'option:flxqa_presets:title' ) ) ), $admin );
flxt_same( 'From AI', get_option( 'flxqa_presets' )['title'], 'patches: approved' );
flxt_same( true, flxk_t_op( 'FlxSetupPresetPatchReject', array( 'input' => array( 'id' => $two ) ), $admin )['data']['flxSetupPresetPatchReject']['ok'] ?? null, 'patches: rejected' );
$r = flxk_t_op( 'FlxSetupPresetPatchReject', array( 'input' => array( 'id' => $two ) ), $admin );
flxt_same( 'CONFLICT', flxk_t_errors( $r, 'flxSetupPresetPatchReject' )[0][0] ?? null, 'patches: a second time → CONFLICT' );

// Profile: known fields change, unknown keys of the stored profile stay.
update_option( 'flx_profile', array( 'name' => 'Old', 'colors' => array( 'primary' => '#ABCDEF', 'extra' => 'rgb(1,2,3)' ), 'own_key' => array( 'x' => 1 ) ) );
$fields = array_column( flxk_t_op( 'FlxSetupProfile', array(), $admin )['data']['flxSetupProfile'] ?? array(), null, 'key' );
flxt_same( array( 'COLORS', 'LINKS', 'IMAGE', 'TEXTAREA', 'TEXT' ), array( $fields['colors']['kind'] ?? null, $fields['social']['kind'] ?? null, $fields['logo']['kind'] ?? null, $fields['address']['kind'] ?? null, $fields['name']['kind'] ?? null ), 'profile: field kinds' );
$save = static fn( array $f ): array => flxk_t_op( 'FlxSetupProfileSave', array( 'input' => array( 'fields' => $f ) ), $admin );
$r    = $save( array( array( 'key' => 'name', 'value' => 'New <b>name</b>' ), array( 'key' => 'colors', 'items' => array( array( 'key' => 'primary', 'value' => '#ABCDEF' ), array( 'key' => 'extra', 'value' => 'rgb(1,2,3)' ), array( 'key' => 'Accent', 'value' => '#0a0b0c' ) ) ), array( 'key' => 'social', 'items' => array( array( 'key' => 'instagram', 'value' => 'https://instagram.com/x' ), array( 'key' => 'x', 'value' => '' ) ) ) ) );
flxt_same( array(), $r['data']['flxSetupProfileSave']['errors'] ?? null, 'profile: saved' );
$stored = get_option( 'flx_profile' );
flxt_same( array( 'New name', array( 'primary' => '#ABCDEF', 'extra' => 'rgb(1,2,3)', 'accent' => '#0a0b0c' ), array( 'instagram' => 'https://instagram.com/x' ), array( 'x' => 1 ) ), array( $stored['name'] ?? null, $stored['colors'] ?? null, $stored['social'] ?? null, $stored['own_key'] ?? null ), 'profile: same stored shape, unknown key kept, untouched colour byte for byte' );
$r = $save( array( array( 'key' => 'colors', 'items' => array( array( 'key' => 'primary', 'value' => 'blue' ) ) ) ) );
flxt_same( array( array( 'INVALID_INPUT', 'colors' ) ), flxk_t_errors( $r, 'flxSetupProfileSave' ), 'profile: a bad colour → INVALID_INPUT colors' );
flxt_same( $stored, get_option( 'flx_profile' ), 'profile: nothing is saved then' );
$r = $save( array( array( 'key' => 'own_key', 'value' => 'x' ) ) );
flxt_same( 'INVALID_INPUT', flxk_t_errors( $r, 'flxSetupProfileSave' )[0][0] ?? null, 'profile: unknown field is refused' );

// History.
$h = flxk_t_op( 'FlxSetupPresetHistory', array( 'page' => 1 ), $admin )['data']['flxSetupPresetHistory'] ?? array();
flxt_same( 'profile', $h['rows'][0]['kind'] ?? null, 'history: newest first' );
flxt_same( array(), array_values( array_diff( array( 'base', 'migration', 'patch', 'revert', 'skip', 'profile' ), array_column( $h['rows'] ?? array(), 'kind' ) ) ), 'history: every kind of action is recorded' );
$undo = array_values( array_filter( $h['rows'] ?? array(), static fn( $x ) => 'patch' === $x['kind'] ) )[0] ?? array();
flxt_same( true, $undo['canUndo'] ?? null, 'history: an applied patch can be undone' );

// Outside clients, export, removal.
flxt_same( true, flxk_t_op( 'FlxSetupPresetSettingsSave', array( 'input' => array( 'mcpDirect' => true ) ), $admin )['data']['flxSetupPresetSettingsSave']['mcpDirect'] ?? null, 'MCP: direct apply on' );
flxt_same( 1, (int) flxk_settings()['mcp_direct'], 'MCP: stored in flxk_settings' );
$tools = flxk_t_op( 'FlxSetupPresetTools', array(), $admin )['data']['flxSetupPresetTools'] ?? array();
flxt_same( array( 'profile', 'wp', 'settings', 'theme', 'content', 'media' ), array_column( $tools['sections'] ?? array(), 'key' ), 'export: sections' );
flxt_ok( str_contains( (string) ( $tools['exportUrl'] ?? '' ), 'action=flxk_export' ), 'export: signed address' );
$r = flxk_t_op( 'FlxSetupPresetRemove', array( 'input' => array( 'id' => 'qa-contract' ) ), $admin );
flxt_same( array(), $r['data']['flxSetupPresetRemove']['errors'] ?? null, 'remove: no errors' );
flxt_same( array( 'Before', false ), array( get_option( 'blogdescription' ), $find()['applied'] ?? null ), 'remove: the value of before is back' );

foreach ( $flxk_t_restore as $flxk_t_name => $flxk_t_value ) {
	null === $flxk_t_value ? delete_option( $flxk_t_name ) : update_option( $flxk_t_name, $flxk_t_value );
}
@unlink( flxk_upload_dir() . 'qa-contract/preset.json' ); // phpcs:ignore
@rmdir( flxk_upload_dir() . 'qa-contract' ); // phpcs:ignore
