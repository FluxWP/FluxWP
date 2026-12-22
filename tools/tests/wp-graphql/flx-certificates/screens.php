<?php
/**
 * Contract of the pages that became React in 2.7.0: dashboard, events, queue, bulk send, templates, e-cards,
 * log, settings, system check. Loaded by contract-test.php (helpers, $admin, $sub and $tpl come from there).
 * No mail leaves the test: pre_wp_mail answers.
 */

/** Payload field of a mutation, or a query field. */
function flxs_t_data( array $r, string $field ) {
	return $r['data'][ $field ] ?? null;
}

function flxs_t_field( array $extra = array() ): array {
	return $extra + array( 'id' => '', 'key' => 'ad_soyad', 'label' => 'Name', 'type' => 'TEXT', 'default' => '', 'placeholder' => '', 'options' => '', 'required' => true, 'draw' => true, 'x' => 10, 'y' => 20, 'w' => 200, 'size' => 24, 'font' => 'Nunito', 'color' => '#112233', 'align' => 'CENTER', 'lines' => 1, 'lineHeight' => 1.3, 'fit' => true, 'upper' => false, 'letter' => 0, 'page' => 1 );
}

function flxs_t_template( array $extra = array() ): array {
	return $extra + array(
		'name'       => 'Screens template',
		'status'     => 'ACTIVE',
		'title'      => 'Certificate',
		'dateFormat' => 'd.m.Y',
		'pageWidth'  => 595.28,
		'pageHeight' => 841.89,
		'background' => array( 'type' => 'NONE', 'mediaId' => null, 'color' => '#ffffff' ),
		'fields'     => array( flxs_t_field() ),
		'donor'      => array( 'selectable' => false, 'group' => '', 'order' => 0 ),
		'share'      => array( 'title' => '', 'description' => '' ),
		'messages'   => array( 'sms' => '', 'whatsapp' => '', 'emailSubject' => '', 'emailBody' => '' ),
	);
}

function flxs_screens_test( int $admin, int $sub, int $tpl, string $stamp ): void {
	global $wpdb;
	$mails = 0;
	$mail  = static function ( $r, $a ) use ( &$mails ) {
		$mails++;
		return false === strpos( (string) wp_json_encode( $a['to'] ), 'fails-' );
	};
	add_filter( 'pre_wp_mail', $mail, 1, 2 );
	// The site's own worker would send from the same queue while the test counts it.
	$alone = static fn( $r, $args, string $url ) => preg_match( '~/(wp-cron|wp-admin/admin-ajax)\.php~', $url ) ? array( 'response' => array( 'code' => 200, 'message' => 'OK' ), 'headers' => array(), 'cookies' => array(), 'body' => '' ) : $r;
	add_filter( 'pre_http_request', $alone, 1, 3 );
	$settings_before = get_option( 'flxs_settings' );
	$fonts_before    = get_option( 'flxs_custom_fonts', array() );
	$site_before     = flxs_site_opt( 'title' );
	$bin             = array( 'media' => array(), 'templates' => array(), 'events' => array(), 'batches' => array() );
	$error           = static fn( array $r, string $f ): string => (string) ( flxs_t_payload( $r, $f )['errors'][0]['message'] ?? '' );
	$where           = static fn( array $r, string $f ): string => (string) ( flxs_t_payload( $r, $f )['errors'][0]['field'] ?? '' );

	$mk = static function ( array $caps ): int {
		$id = (int) wp_insert_user( array( 'user_login' => 'flxs_scr_' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'subscriber' ) );
		foreach ( $caps as $cap ) {
			( new WP_User( $id ) )->add_cap( $cap );
		}
		return $id;
	};
	$user  = $mk( array( 'flxs_use' ) );
	$board = $mk( array( 'flxs_dashboard' ) );
	$users = array( $user, $board );

	// Who may call what: visitor, signed-in stranger, staff (flxs_use), dashboard-only.
	$message = array( 'mode' => 'LIST', 'channel' => 'EMAIL', 'subject' => 'Hi', 'body' => 'Hi {ad}', 'list' => 'A; a@example.test' );
	$page    = array( 'first' => 5 );
	$one     = array( 'input' => array( 'id' => 999999 ) );
	$use     = array( 'use', 'dashboard' );
	$access  = array(
		'FlxCertificateShell'             => array( array(), true, true ),
		'FlxCertificateMessages'          => array( $page, true, false ),
		'FlxCertificateQueueStep'         => array( array( 'input' => (object) array() ), true, false ),
		'FlxCertificateMessageRetry'      => array( $one, 'NOT_FOUND', false ),
		'FlxCertificateMessageCancel'     => array( $one, 'NOT_FOUND', false ),
		'FlxCertificateStats'             => array( array(), false, true ),
		'FlxCertificateStatsMeta'         => array( array(), false, true ),
		'FlxCertificateBulkMeta'          => array( array(), false, false ),
		'FlxCertificateBulkPreview'       => array( array( 'input' => array( 'message' => $message ) ), false, false ),
		'FlxCertificateBulkSend'          => array( array( 'input' => array( 'message' => $message, 'requestId' => 'denied-0001' ) ), false, false ),
		'FlxCertificateBulkStep'          => array( array( 'input' => array( 'batchId' => 1 ) ), false, false ),
		'FlxCertificateLogs'              => array( $page, false, false ),
		'FlxCertificateSettings'          => array( array(), false, false ),
		'FlxCertificateSettingsSave'      => array( array( 'input' => array( 'orgName' => 'Denied' ) ), false, false ),
		'FlxCertificateFontAdd'           => array( array( 'input' => array( 'uploadId' => 'x.y' ) ), false, false ),
		'FlxCertificateFontDelete'        => array( $one, false, false ),
		'FlxCertificateSystem'            => array( array(), false, false ),
		'FlxCertificateRenderMissing'     => array( array( 'input' => (object) array() ), false, false ),
		'FlxCertificateEvents'            => array( $page + array( 'status' => 'OPEN' ), false, false ),
		'FlxCertificateEvent'             => array( array( 'id' => 1 ), false, false ),
		'FlxCertificateEventSave'         => array( array( 'input' => array( 'name' => 'Denied' ) ), false, false ),
		'FlxCertificateEventSetStatus'    => array( array( 'input' => array( 'id' => 1, 'status' => 'CLOSED' ) ), false, false ),
		'FlxCertificateEventPublish'      => array( $one, false, false ),
		'FlxCertificateEventDelete'       => array( $one, false, false ),
		'FlxCertificateSite'              => array( array(), false, false ),
		'FlxCertificateSiteSave'          => array( array( 'input' => array( 'eventsTitle' => 'Denied' ) ), false, false ),
		'FlxCertificateMedia'             => array( $page + array( 'kind' => 'IMAGE' ), false, false ),
		'FlxCertificateMediaAdd'          => array( array( 'input' => array( 'uploadId' => 'x.y' ) ), false, false ),
		'FlxCertificateTemplates'         => array( $page, false, false ),
		'FlxCertificateTemplate'          => array( array( 'id' => $tpl ), false, false ),
		'FlxCertificateTemplateSave'      => array( array( 'input' => flxs_t_template() ), false, false ),
		'FlxCertificateTemplateDuplicate' => array( $one, false, false ),
		'FlxCertificateTemplateSetStatus' => array( array( 'input' => array( 'id' => $tpl, 'status' => 'INACTIVE' ) ), false, false ),
		'FlxCertificateTemplateDelete'    => array( array( 'input' => array( 'id' => $tpl ) ), false, false ),
		'FlxCertificateTemplateImport'    => array( array( 'input' => array( 'uploadId' => 'x.y' ) ), false, false ),
		'FlxCertificateTemplateThumb'     => array( array( 'input' => array( 'id' => $tpl, 'uploadId' => 'x.y' ) ), false, false ),
		'FlxCertificateEcardsImport'      => array( array( 'input' => (object) array() ), false, false ),
	);
	flxt_same( array(), array_values( array_diff( array_keys( $access ), array_keys( $GLOBALS['flxs_ops'] ) ) ), 'access: every operation of the table exists' );
	flxt_same( 20 + count( $access ), count( $GLOBALS['flxs_ops'] ), 'access: no operation is missing from the table' );
	foreach ( $access as $op => $rule ) {
		flxt_same( 'UNAUTHENTICATED', flxt_code( flxs_t_op( $op, $rule[0] ) ), 'access: ' . $op . ', visitor → UNAUTHENTICATED' );
		flxt_same( 'FORBIDDEN', flxt_code( flxs_t_op( $op, $rule[0], $sub ) ), 'access: ' . $op . ', stranger → FORBIDDEN' );
		foreach ( array( $user, $board ) as $i => $uid ) {
			$want = $rule[ $i + 1 ];
			$got  = flxt_code( flxs_t_op( $op, $rule[0], $uid ) );
			flxt_same( true === $want ? null : ( false === $want ? 'FORBIDDEN' : $want ), $got, 'access: ' . $op . ', ' . $use[ $i ] );
		}
	}
	flxt_same( array( 'active', get_option( 'flxs_settings' ) ), array( flxs_get_template( $tpl )['status'] ?? null, $settings_before ), 'access: the refused calls changed nothing' );

	// Shell: tabs by capability.
	$pages = static fn( int $u ): array => (array) ( flxs_t_op( 'FlxCertificateShell', array(), $u )['data']['flxCertificateShell']['pages'] ?? array() );
	flxt_same( array( 'RECORDS', 'NEW', 'PEOPLE', 'QUEUE' ), $pages( $user ), 'shell: staff get the four working pages' );
	flxt_same( array( 'DASHBOARD' ), $pages( $board ), 'shell: a dashboard viewer gets the dashboard only' );
	flxt_same( ! function_exists( 'flxcrm_events_url' ), in_array( 'EVENTS', $pages( $admin ), true ), 'shell: the events page exists only without Flux CRM' );

	// Settings: partial save, limits, invalid enum, log line, purge.
	$GLOBALS['flxs_t_purged'] = array();
	$r = flxs_t_op( 'FlxCertificateSettingsSave', array( 'input' => array( 'orgName' => "Contract <b>org</b> $stamp", 'codeLength' => 2, 'queueBatch' => 9999, 'maxAttempts' => 0, 'slug' => 'Belge Çıktı' ) ), $admin );
	$s = flxs_t_payload( $r, 'flxCertificateSettingsSave' )['settings'] ?? array();
	flxt_same( array( "Contract org $stamp", 8, 200, 1, 'belge-cikti' ), array( $s['orgName'] ?? null, $s['codeLength'] ?? null, $s['queueBatch'] ?? null, $s['maxAttempts'] ?? null, $s['slug'] ?? null ), 'settings: text is cleaned, numbers stay inside the limits' );
	flxt_same( FLXS_Val::row( $settings_before )['msg_sms'] ?? null, flxs_settings()['msg_sms'] ?? null, 'settings: a field left out keeps its value' );
	flxt_ok( flxs_t_purged( 'flx-certificates:settings' ), 'settings: a save purges the settings', $GLOBALS['flxs_t_purged'] );
	flxt_ok( array_key_exists( 'errors', flxs_t_op( 'FlxCertificateSettingsSave', array( 'input' => array( 'lookupChannels' => array( 'FAX' ) ) ), $admin ) ), 'settings: an unknown channel is refused by the schema' );
	update_option( 'flxs_settings', $settings_before, false );

	// Fonts.
	$font = (string) file_get_contents( FLXS_DIR . 'assets/fonts/Cinzel-Bold.ttf' );
	$r    = flxs_t_op( 'FlxCertificateFontAdd', array( 'input' => array( 'uploadId' => 'missing.secret', 'label' => 'X' ) ), $admin );
	flxt_same( array( 'INVALID_INPUT', 'uploadId' ), array( flxs_t_err( $r, 'flxCertificateFontAdd' ), $where( $r, 'flxCertificateFontAdd' ) ), 'fonts: an unknown upload is a field error' );
	$up = flxs_t_upload( $admin, 'fake.ttf', 'font/ttf', 'not a font', 'flx-certificates/font' );
	$r  = flxs_t_op( 'FlxCertificateFontAdd', array( 'input' => array( 'uploadId' => $up ) ), $admin );
	flxt_same( 'INVALID_INPUT', flxs_t_err( $r, 'flxCertificateFontAdd' ), 'fonts: a file that is no font is refused' );
	$up = flxs_t_upload( $user, 'other.ttf', 'font/ttf', $font, 'flx-certificates/font' );
	$r  = flxs_t_op( 'FlxCertificateFontAdd', array( 'input' => array( 'uploadId' => $up ) ), $admin );
	flxt_same( 'INVALID_INPUT', flxs_t_err( $r, 'flxCertificateFontAdd' ), 'fonts: the upload of someone else is refused' );
	$up = flxs_t_upload( $admin, 'contract.ttf', 'font/ttf', $font, 'flx-certificates/font' );
	$r  = flxs_t_op( 'FlxCertificateFontAdd', array( 'input' => array( 'uploadId' => $up, 'label' => 'Contract ' . $stamp ) ), $admin );
	$f  = array_values( array_filter( (array) ( flxs_t_payload( $r, 'flxCertificateFontAdd' )['settings']['fonts'] ?? array() ), static fn( $x ) => 'Contract ' . $stamp === ( $x['label'] ?? '' ) ) );
	flxt_same( 1, count( $f ), 'fonts: an uploaded font is listed' );
	$font_id         = (int) ( $f[0]['databaseId'] ?? 0 );
	$bin['media'][]  = $font_id;
	$meta            = flxs_t_op( 'FlxCertificateTemplate', array( 'id' => 0 ), $admin )['data']['flxCertificateTemplateMeta'] ?? array();
	flxt_ok( false !== strpos( (string) wp_json_encode( $meta['fonts'] ?? array() ), 'Contract ' . $stamp ), 'fonts: the editor offers it' );
	$r = flxs_t_op( 'FlxCertificateFontDelete', array( 'input' => array( 'id' => $font_id ) ), $admin );
	flxt_same( null, flxs_t_err( $r, 'flxCertificateFontDelete' ), 'fonts: it can be taken off the list' );
	flxt_same( 'NOT_FOUND', flxt_code( flxs_t_op( 'FlxCertificateFontDelete', array( 'input' => array( 'id' => $font_id ) ), $admin ) ), 'fonts: a second time → NOT_FOUND' );

	// Media.
	$png = (string) base64_decode( 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' );
	$up  = flxs_t_upload( $admin, 'contract-' . $stamp . '.png', 'image/png', $png, FLXS_Media_Service::CONTEXT );
	$r   = flxs_t_op( 'FlxCertificateMediaAdd', array( 'input' => array( 'uploadId' => $up ) ), $admin );
	$pic = (int) ( flxs_t_payload( $r, 'flxCertificateMediaAdd' )['media']['databaseId'] ?? 0 );
	flxt_ok( $pic > 0, 'media: an upload becomes a library file', $r );
	$bin['media'][] = $pic;
	flxt_same( 'INVALID_INPUT', flxs_t_err( flxs_t_op( 'FlxCertificateMediaAdd', array( 'input' => array( 'uploadId' => $up ) ), $admin ), 'flxCertificateMediaAdd' ), 'media: an upload can be used once' );
	$r = flxs_t_op( 'FlxCertificateMedia', array( 'kind' => 'IMAGE', 'search' => 'contract-' . $stamp, 'first' => 50 ), $admin );
	flxt_same( array( 1, $pic ), array( flxs_t_data( $r, 'flxCertificateMedia' )['totalCount'] ?? null, flxs_t_data( $r, 'flxCertificateMedia' )['nodes'][0]['databaseId'] ?? null ), 'media: the search finds it' );
	$r = flxs_t_op( 'FlxCertificateMedia', array( 'kind' => 'PDF', 'search' => 'contract-' . $stamp, 'first' => 50 ), $admin );
	flxt_same( 0, flxs_t_data( $r, 'flxCertificateMedia' )['totalCount'] ?? null, 'media: a picture is no PDF' );

	// Templates.
	$save = static fn( array $in ): array => flxs_t_op( 'FlxCertificateTemplateSave', array( 'input' => flxs_t_template( $in ) ), $admin );
	$tf   = 'flxCertificateTemplateSave';
	foreach (
		array(
			'no name'            => array( array( 'name' => ' ' ), 'name' ),
			'page too small'     => array( array( 'pageWidth' => 2 ), 'pageWidth' ),
			'field without key'  => array( array( 'fields' => array( flxs_t_field( array( 'key' => '' ) ) ) ), 'fields' ),
			'the same key twice' => array( array( 'fields' => array( flxs_t_field(), flxs_t_field() ) ), 'fields' ),
			'picture as PDF'     => array( array( 'background' => array( 'type' => 'PDF', 'mediaId' => $pic, 'color' => '#ffffff' ) ), 'background' ),
			'missing file'       => array( array( 'background' => array( 'type' => 'IMAGE', 'mediaId' => 99999999, 'color' => '#ffffff' ) ), 'background' ),
		) as $what => $case
	) {
		$r = $save( $case[0] );
		flxt_same( array( 'INVALID_INPUT', $case[1] ), array( flxs_t_err( $r, $tf ), $where( $r, $tf ) ), 'template: ' . $what . ' → INVALID_INPUT on the field' );
	}
	flxt_same( 'NOT_FOUND', flxt_code( $save( array( 'id' => 99999999 ) ) ), 'template: an unknown id → NOT_FOUND' );
	$GLOBALS['flxs_t_purged'] = array();
	$r  = $save( array( 'name' => 'Screens ' . $stamp, 'background' => array( 'type' => 'IMAGE', 'mediaId' => $pic, 'color' => '#abcdef' ) ) );
	$id = (int) ( flxs_t_payload( $r, $tf )['template']['databaseId'] ?? 0 );
	flxt_ok( $id > 0, 'template: saved', $r );
	flxt_ok( flxs_t_purged( 'flx-certificates:templates' ), 'template: a save purges the templates', $GLOBALS['flxs_t_purged'] );
	$bin['templates'][] = $id;
	$t = flxs_t_data( flxs_t_op( 'FlxCertificateTemplate', array( 'id' => $id ), $admin ), 'flxCertificateTemplate' );
	flxt_same( array( 'IMAGE', '#abcdef', 'ad_soyad', 'CENTER', 1.3 ), array( $t['background']['type'] ?? null, $t['background']['color'] ?? null, $t['fields'][0]['key'] ?? null, $t['fields'][0]['align'] ?? null, $t['fields'][0]['lineHeight'] ?? null ), 'template: comes back as it was saved' );
	flxt_same( null, flxs_t_data( flxs_t_op( 'FlxCertificateTemplate', array( 'id' => 0 ), $admin ), 'flxCertificateTemplate' ), 'template: id 0 is a new one' );
	// What the form does not know stays.
	$raw = flxs_get_template( $id );
	$cfg = $raw['config'];
	$cfg['preset'] = 'contract-preset';
	$cfg['fields'][0]['h'] = 77;
	flxs_save_template( $id, $raw['name'], $cfg, 'active' );
	$save( array( 'id' => $id, 'name' => 'Screens ' . $stamp, 'fields' => array( flxs_t_field( array( 'id' => (string) $cfg['fields'][0]['id'], 'x' => 33 ) ) ), 'background' => array( 'type' => 'IMAGE', 'mediaId' => null, 'color' => '#abcdef' ) ) );
	$raw = flxs_get_template( $id );
	flxt_same( array( 'contract-preset', 77, 33, $pic ), array( $raw['config']['preset'] ?? null, (int) ( $raw['config']['fields'][0]['h'] ?? 0 ), (int) $raw['config']['fields'][0]['x'], (int) $raw['config']['background']['id'] ), 'template: stored values the form does not know are kept' );

	$r    = flxs_t_op( 'FlxCertificateTemplateDuplicate', array( 'input' => array( 'id' => $id ) ), $admin );
	$copy = (int) ( flxs_t_payload( $r, 'flxCertificateTemplateDuplicate' )['template']['databaseId'] ?? 0 );
	$bin['templates'][] = $copy;
	flxt_same( array( true, 'inactive' ), array( $copy > $id, flxs_get_template( $copy )['status'] ?? null ), 'template: a copy starts inactive' );
	$r = flxs_t_op( 'FlxCertificateTemplateSetStatus', array( 'input' => array( 'id' => $copy, 'status' => 'ACTIVE' ) ), $admin );
	flxt_same( 'ACTIVE', flxs_t_payload( $r, 'flxCertificateTemplateSetStatus' )['template']['status'] ?? null, 'template: active again' );
	$jpg = (string) base64_decode( '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=' );
	$r   = flxs_t_op( 'FlxCertificateTemplateThumb', array( 'input' => array( 'id' => $copy, 'uploadId' => flxs_t_upload( $admin, 't.jpg', 'image/jpeg', 'GIF89a', FLXS_Template_Service::THUMB_CONTEXT ) ) ), $admin );
	flxt_same( 'INVALID_INPUT', flxs_t_err( $r, 'flxCertificateTemplateThumb' ), 'template: a thumb that is no JPEG is refused' );
	$r   = flxs_t_op( 'FlxCertificateTemplateThumb', array( 'input' => array( 'id' => $copy, 'uploadId' => flxs_t_upload( $admin, 't.jpg', 'image/jpeg', $jpg, FLXS_Template_Service::THUMB_CONTEXT ) ) ), $admin );
	$rel = (string) ( flxs_get_template( $copy )['thumb'] ?? '' );
	$abs = flxs_upload_dir()['dir'] . '/' . $rel;
	flxt_ok( '' !== $rel && is_file( $abs ), 'template: the thumb is stored', $r );

	$export = FLXS_Template_Service::export( $id );
	flxt_same( array( 1, true ), array( $export['data']['flxs_template'] ?? null, isset( $export['data']['background_file']['data'] ) ), 'template: the export carries the background' );
	$import = static fn( string $bytes ): array => flxs_t_op( 'FlxCertificateTemplateImport', array( 'input' => array( 'uploadId' => flxs_t_upload( $admin, 'tpl.json', 'application/json', $bytes, FLXS_Template_Service::FILE_CONTEXT ) ) ), $admin );
	flxt_same( 'INVALID_INPUT', flxs_t_err( $import( '{"a":1}' ), 'flxCertificateTemplateImport' ), 'template: another JSON file is refused' );
	$r   = $import( (string) wp_json_encode( $export['data'] ) );
	$new = (int) ( flxs_t_payload( $r, 'flxCertificateTemplateImport' )['template']['databaseId'] ?? 0 );
	$bin['templates'][] = $new;
	$got = flxs_get_template( $new );
	$bin['media'][] = (int) ( $got['config']['background']['id'] ?? 0 );
	flxt_same( array( 'inactive', true, 33 ), array( $got['status'] ?? null, (int) ( $got['config']['background']['id'] ?? 0 ) !== $pic, (int) ( $got['config']['fields'][0]['x'] ?? 0 ) ), 'template: an import is inactive, with its own background file' );

	$r = flxs_t_op( 'FlxCertificateTemplates', array( 'first' => 50 ), $admin );
	flxt_ok( in_array( $id, array_column( (array) ( flxs_t_data( $r, 'flxCertificateTemplates' )['nodes'] ?? array() ), 'databaseId' ), true ), 'templates: listed' );
	flxt_ok( array_key_exists( 'errors', flxs_t_op( 'FlxCertificateTemplates', array( 'first' => 51 ), $admin ) ) || count( flxs_t_data( flxs_t_op( 'FlxCertificateTemplates', array( 'first' => 51 ), $admin ), 'flxCertificateTemplates' )['nodes'] ?? array() ) <= 50, 'templates: never more than 50 a page' );

	[ $cert, $person ] = flxs_t_make( $tpl, 'Screens ' . $stamp, 'screens-' . $stamp . '@example.test' );
	$r = flxs_t_op( 'FlxCertificateTemplateDelete', array( 'input' => array( 'id' => $tpl ) ), $admin );
	flxt_same( 'CONFLICT', flxs_t_err( $r, 'flxCertificateTemplateDelete' ), 'template: one with certificates cannot be deleted' );
	$r = flxs_t_op( 'FlxCertificateTemplateDelete', array( 'input' => array( 'id' => $copy ) ), $admin );
	flxt_same( array( $copy, null, false ), array( flxs_t_payload( $r, 'flxCertificateTemplateDelete' )['deletedId'] ?? null, flxs_get_template( $copy ), is_file( $abs ) ), 'template: deleted with its thumb' );

	// E-cards: without a preset package there are none.
	add_filter( 'flxs_bundled_dirs', '__return_empty_array', 999 );
	flxt_same( null, flxs_t_op( 'FlxCertificateTemplates', $page, $admin )['data']['flxCertificateEcards'] ?? null, 'e-cards: null without their pictures' );
	flxt_same( 'CONFLICT', flxs_t_err( flxs_t_op( 'FlxCertificateEcardsImport', array( 'input' => (object) array() ), $admin ), 'flxCertificateEcardsImport' ), 'e-cards: an import without pictures → CONFLICT' );
	remove_filter( 'flxs_bundled_dirs', '__return_empty_array', 999 );

	// Events.
	$ev = static fn( array $in ): array => flxs_t_op( 'FlxCertificateEventSave', array( 'input' => $in ), $admin );
	$ef = 'flxCertificateEventSave';
	$r  = $ev( array( 'name' => '  ' ) );
	flxt_same( array( 'INVALID_INPUT', 'name' ), array( flxs_t_err( $r, $ef ), $where( $r, $ef ) ), 'event: needs a name' );
	$r = $ev( array( 'name' => 'Map ' . $stamp, 'locationMap' => 'somewhere' ) );
	flxt_same( array( 'INVALID_INPUT', 'locationMap' ), array( flxs_t_err( $r, $ef ), $where( $r, $ef ) ), 'event: a map text that is no place is refused' );
	$r = $ev( array( 'name' => 'Image ' . $stamp, 'imageId' => 99999999 ) );
	flxt_same( array( 'INVALID_INPUT', 'imageId' ), array( flxs_t_err( $r, $ef ), $where( $r, $ef ) ), 'event: an unknown picture is refused' );
	flxt_same( 'NOT_FOUND', flxt_code( $ev( array( 'id' => 99999999, 'name' => 'X' ) ) ), 'event: an unknown id → NOT_FOUND' );
	$r   = $ev( array( 'name' => 'Event ' . $stamp, 'target' => 200, 'baseCount' => 50, 'locationMap' => '41.1612, 28.9271' ) );
	$eid = (int) ( flxs_t_payload( $r, $ef )['event']['databaseId'] ?? 0 );
	$bin['events'][] = $eid;
	flxt_ok( $eid > 0, 'event: created', $r );
	$ev( array( 'id' => $eid, 'note' => 'Only the note' ) );
	$e = flxs_t_data( flxs_t_op( 'FlxCertificateEvent', array( 'id' => $eid ), $admin ), 'flxCertificateEvent' );
	flxt_same( array( 'Event ' . $stamp, 200, 'Only the note', true ), array( $e['name'] ?? null, $e['target'] ?? null, $e['note'] ?? null, $e['locationReady'] ?? null ), 'event: a field left out keeps its value' );
	flxt_same( null, flxs_t_data( flxs_t_op( 'FlxCertificateEvent', array( 'id' => 99999999 ), $admin ), 'flxCertificateEvent' ), 'event: an unknown one is null' );
	$r = flxs_t_op( 'FlxCertificateEventDelete', array( 'input' => array( 'id' => $eid ) ), $admin );
	flxt_same( 'CONFLICT', flxs_t_err( $r, 'flxCertificateEventDelete' ), 'event: an open one cannot be deleted' );
	if ( ! post_type_exists( 'etkinlik' ) ) {
		$r = flxs_t_op( 'FlxCertificateEventPublish', array( 'input' => array( 'id' => $eid ) ), $admin );
		flxt_same( 'CONFLICT', flxs_t_err( $r, 'flxCertificateEventPublish' ), 'event: no page without the post type' );
	}
	flxs_t_op( 'FlxCertificateEventSetStatus', array( 'input' => array( 'id' => $eid, 'status' => 'CLOSED' ) ), $admin );
	$r = flxs_t_op( 'FlxCertificateEvents', array( 'status' => 'CLOSED', 'first' => 50 ), $admin );
	$n = array_values( array_filter( (array) ( flxs_t_data( $r, 'flxCertificateEvents' )['nodes'] ?? array() ), static fn( $x ) => $eid === $x['databaseId'] ) );
	flxt_same( array( 50, 25 ), array( $n[0]['saplings'] ?? null, $n[0]['percent'] ?? null ), 'event: the archive lists it, the bar counts the extra saplings' );
	$r = flxs_t_op( 'FlxCertificateEventDelete', array( 'input' => array( 'id' => $eid ) ), $admin );
	flxt_same( array( true, null ), array( flxs_t_payload( $r, 'flxCertificateEventDelete' )['deleted'] ?? null, flxs_get_event( $eid ) ?: null ), 'event: a closed one is deleted' );
	$r = flxs_t_op( 'FlxCertificateSiteSave', array( 'input' => array( 'eventsTitle' => 'Title ' . $stamp ) ), $admin );
	flxt_same( 'Title ' . $stamp, flxs_t_payload( $r, 'flxCertificateSiteSave' )['site']['eventsTitle'] ?? null, 'site: saved' );
	flxs_t_op( 'FlxCertificateSiteSave', array( 'input' => array( 'eventsTitle' => $site_before ) ), $admin );

	// Dashboard.
	$today = wp_date( 'Y-m-d' );
	$r     = flxs_t_op( 'FlxCertificateStats', array( 'from' => $today, 'to' => $today, 'templateId' => $tpl ), $admin );
	$d     = (array) flxs_t_data( $r, 'flxCertificateStats' );
	flxt_same( array( null, $today, 1, 'DAY' ), array( $r['errors'] ?? null, $d['from'] ?? null, $d['days'] ?? null, $d['unit'] ?? null ), 'stats: one day' );
	flxt_ok( ( $d['certificates'] ?? 0 ) >= 1 && count( $d['weekdays'] ?? array() ) === 7, 'stats: counts the certificate, seven weekdays', $d );
	$r = flxs_t_op( 'FlxCertificateStats', array( 'from' => '2001-01-01', 'to' => '2001-01-31' ), $admin );
	flxt_same( array( null, 0, null ), array( $r['errors'] ?? null, $r['data']['flxCertificateStats']['certificates'] ?? null, $r['data']['flxCertificateStats']['busiest'] ?? null ), 'stats: an empty range is zero, not an error' );

	// Log.
	$r = flxs_t_op( 'FlxCertificateLogs', array( 'first' => 50, 'filter' => array( 'objectType' => 'template', 'objectId' => $id ) ), $admin );
	flxt_ok( ( flxs_t_data( $r, 'flxCertificateLogs' )['totalCount'] ?? 0 ) >= 1, 'log: filtered by object', $r );
	flxt_ok( false !== strpos( (string) ( flxs_t_data( $r, 'flxCertificateLogsMeta' )['exportUrl'] ?? '' ), '_wpnonce=' ), 'log: the CSV address is signed' );
	$r = flxs_t_op( 'FlxCertificateLogs', array( 'first' => 50, 'filter' => array( 'search' => 'nothing-' . $stamp ) ), $admin );
	flxt_same( array( 0, array() ), array( flxs_t_data( $r, 'flxCertificateLogs' )['totalCount'] ?? null, flxs_t_data( $r, 'flxCertificateLogs' )['nodes'] ?? null ), 'log: empty' );

	// System check: shape, and no secret of the site in it.
	$r = flxs_t_op( 'FlxCertificateSystem', array(), $admin );
	flxt_ok( count( flxs_t_data( $r, 'flxCertificateSystem' )['checks'] ?? array() ) > 5, 'system: checks', $r['errors'] ?? null );

	// Secrets: a provider key never appears in what these pages read.
	$secret = 'sk-contract-' . $stamp;
	$wpdb->insert( flxs_table( 'providers' ), array( 'type' => 'smtp', 'channel' => 'email', 'name' => 'Contract SMTP ' . $stamp, 'config' => (string) wp_json_encode( array( 'host' => 'smtp.example.test', 'pass' => $secret ) ), 'active' => 1, 'created_at' => current_time( 'mysql', true ), 'updated_at' => current_time( 'mysql', true ) ) );
	$prov = (int) $wpdb->insert_id;
	$all = '';
	foreach ( array( 'FlxCertificateSettings' => array(), 'FlxCertificateBulkMeta' => array(), 'FlxCertificateSystem' => array(), 'FlxCertificateMessages' => array( 'first' => 50 ), 'FlxCertificateLogs' => array( 'first' => 50 ), 'FlxCertificateShell' => array() ) as $op => $vars ) {
		$all .= (string) wp_json_encode( flxs_t_op( $op, $vars, $admin ) );
	}
	$wpdb->delete( flxs_table( 'providers' ), array( 'id' => $prov ) );
	flxt_ok( $prov > 0 && false !== strpos( $all, 'Contract SMTP ' . $stamp ), 'secrets: the planted connection is listed by name' );
	flxt_ok( false === strpos( $all, $secret ) && false === strpos( $all, (string) wp_salt() ), 'secrets: no provider key and no salt in any answer' );

	// Bulk send: preview, one batch per request id, parts, nobody twice.
	$lines = array( 'broken line' );
	for ( $i = 0; $i < 120; $i++ ) {
		$lines[] = "User $i; bulk$i-$stamp@example.test";
	}
	$lines[] = "User 5; bulk5-$stamp@example.test";
	$bulk    = array( 'mode' => 'LIST', 'channel' => 'EMAIL', 'subject' => 'Hi', 'body' => 'Hi {ad}', 'list' => implode( "\n", $lines ) );
	$r       = flxs_t_op( 'FlxCertificateBulkPreview', array( 'input' => array( 'message' => $bulk ) ), $admin );
	$plan    = flxs_t_payload( $r, 'flxCertificateBulkPreview' )['plan'] ?? array();
	flxt_same( array( 120, 2 ), array( $plan['count'] ?? null, count( $plan['skipped'] ?? array() ) ), 'bulk: the preview counts, and names who is left out' );
	flxt_same( 0, (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . flxs_table( 'messages' ) . ' WHERE recipient LIKE %s', 'bulk5-' . $stamp . '@example.test' ) ), 'bulk: a preview queues nothing' );
	$r = flxs_t_op( 'FlxCertificateBulkPreview', array( 'input' => array( 'message' => array( 'body' => ' ' ) + $bulk ) ), $admin );
	flxt_same( 'INVALID_INPUT', flxs_t_err( $r, 'flxCertificateBulkPreview' ), 'bulk: an empty message is refused' );
	$send = static fn( array $m, string $req ): array => flxs_t_op( 'FlxCertificateBulkSend', array( 'input' => array( 'message' => $m, 'requestId' => $req ) ), $admin );
	$r    = $send( array( 'list' => 'nobody' ) + $bulk, 'empty-' . $stamp );
	flxt_same( 'INVALID_INPUT', flxs_t_err( $r, 'flxCertificateBulkSend' ), 'bulk: a send to nobody is refused' );
	$first = flxs_t_payload( $send( $bulk, 'request-' . $stamp ), 'flxCertificateBulkSend' );
	$batch = (int) ( $first['batchId'] ?? 0 );
	$bin['batches'][] = $batch;
	flxt_ok( $batch > 0 && ( $first['left'] ?? 0 ) > 0, 'bulk: the first part is queued, the rest waits', $first );
	$again = flxs_t_payload( $send( $bulk, 'request-' . $stamp ), 'flxCertificateBulkSend' );
	flxt_same( $batch, $again['batchId'] ?? null, 'bulk: the same request goes on with the same batch' );
	for ( $i = 0; $i < 5 && ( $again['left'] ?? 0 ) > 0; $i++ ) {
		$again = flxs_t_payload( flxs_t_op( 'FlxCertificateBulkStep', array( 'input' => array( 'batchId' => $batch ) ), $admin ), 'flxCertificateBulkStep' );
	}
	$rows = (array) $wpdb->get_row( $wpdb->prepare( 'SELECT COUNT(*) n, COUNT(DISTINCT recipient) d FROM ' . flxs_table( 'messages' ) . ' WHERE batch_id = %d', $batch ), ARRAY_A );
	flxt_same( array( 120, 120 ), array( (int) $rows['n'], (int) $rows['d'] ), 'bulk: everybody once' );
	flxt_same( 'NOT_FOUND', flxt_code( flxs_t_op( 'FlxCertificateBulkStep', array( 'input' => array( 'batchId' => 99999999 ) ), $admin ) ), 'bulk: an unknown batch → NOT_FOUND' );

	// Queue: list, cancel, retry, one step, failed row.
	$r   = flxs_t_op( 'FlxCertificateMessages', array( 'first' => 5, 'filter' => array( 'batchId' => $batch ), 'batchId' => $batch ), $admin );
	$mid = (int) ( flxs_t_data( $r, 'flxCertificateMessages' )['nodes'][0]['databaseId'] ?? 0 );
	flxt_same( array( 120, 120 ), array( flxs_t_data( $r, 'flxCertificateMessages' )['totalCount'] ?? null, flxs_t_data( $r, 'flxCertificateQueue' )['counts']['queued'] ?? null ), 'queue: the batch filter' );
	$act = static fn( string $op, int $id ): array => flxs_t_op( $op, array( 'input' => array( 'id' => $id ) ), $admin );
	flxt_same( 'CONFLICT', flxs_t_err( $act( 'FlxCertificateMessageRetry', $mid ), 'flxCertificateMessageRetry' ), 'queue: a waiting message cannot be sent again' );
	flxt_same( 'CANCELLED', flxs_t_payload( $act( 'FlxCertificateMessageCancel', $mid ), 'flxCertificateMessageCancel' )['message']['status'] ?? null, 'queue: cancelled' );
	flxt_same( 'CONFLICT', flxs_t_err( $act( 'FlxCertificateMessageCancel', $mid ), 'flxCertificateMessageCancel' ), 'queue: a second cancel → CONFLICT' );
	flxt_same( 'QUEUED', flxs_t_payload( $act( 'FlxCertificateMessageRetry', $mid ), 'flxCertificateMessageRetry' )['message']['status'] ?? null, 'queue: back in the queue' );
	$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . flxs_table( 'messages' ) . ' WHERE batch_id = %d AND id <> %d', $batch, $mid ) );
	$others = array_map( 'intval', (array) $wpdb->get_col( $wpdb->prepare( 'SELECT id FROM ' . flxs_table( 'messages' ) . " WHERE status = 'queued' AND id <> %d", $mid ) ) );
	foreach ( $others as $o ) {
		$wpdb->update( flxs_table( 'messages' ), array( 'status' => 'cancelled' ), array( 'id' => $o ) );
	}
	$mails = 0;
	$r     = flxs_t_payload( flxs_t_op( 'FlxCertificateQueueStep', array( 'input' => array( 'batchId' => $batch ) ), $admin ), 'flxCertificateQueueStep' );
	flxt_same( array( 1, 1, 'sent' ), array( $r['sent'] ?? null, $mails, flxs_get_message( $mid )['status'] ?? null ), 'queue: a step sends what is due, once' );
	$r = flxs_t_payload( flxs_t_op( 'FlxCertificateQueueStep', array( 'input' => array( 'batchId' => $batch ) ), $admin ), 'flxCertificateQueueStep' );
	flxt_same( array( 0, 1, null ), array( $r['sent'] ?? null, $mails, flxs_t_get( $r, 'dueIn' ) ), 'queue: the next step sends nothing' );

	// Bulk of someone else, for a viewer who only sees their own rows.
	$own = $mk( array( 'flxs_use', 'flxs_bulk' ) );
	$users[] = $own;
	$scoped = $settings_before;
	$scoped['staff_own_only'] = 1;
	$scoped['staff_bulk']     = 1;
	update_option( 'flxs_settings', $scoped, false );
	flxt_same( 'NOT_FOUND', flxt_code( flxs_t_op( 'FlxCertificateBulkStep', array( 'input' => array( 'batchId' => $batch ) ), $own ) ), 'scope: the batch of someone else → NOT_FOUND' );
	flxt_same( 'NOT_FOUND', flxt_code( flxs_t_op( 'FlxCertificateMessageRetry', array( 'input' => array( 'id' => $mid ) ), $own ) ), 'scope: the message of someone else → NOT_FOUND' );
	$r = flxs_t_op( 'FlxCertificateBulkPreview', array( 'input' => array( 'message' => array( 'mode' => 'CERTIFICATES', 'channel' => 'EMAIL', 'subject' => 'x', 'body' => 'x', 'certificateIds' => array( $cert ) ) ) ), $own );
	flxt_same( 0, flxs_t_payload( $r, 'flxCertificateBulkPreview' )['plan']['count'] ?? 0, 'scope: nor can they write to the holder of a certificate they do not see' );
	update_option( 'flxs_settings', $settings_before, false );

	// Clean up.
	wp_set_current_user( $admin );
	foreach ( $bin['batches'] as $b ) {
		$wpdb->delete( flxs_table( 'messages' ), array( 'batch_id' => $b ) );
		$wpdb->delete( flxs_table( 'batches' ), array( 'id' => $b ) );
	}
	flxs_delete_certificate( $cert );
	flxs_delete_person( $person );
	foreach ( array_filter( $bin['templates'] ) as $x ) {
		flxs_delete_template( $x );
	}
	foreach ( array_filter( $bin['events'] ) as $x ) {
		flxs_delete_event( $x );
	}
	foreach ( array_filter( $bin['media'] ) as $x ) {
		wp_delete_attachment( $x, true );
	}
	update_option( 'flxs_custom_fonts', $fonts_before, false );
	require_once ABSPATH . 'wp-admin/includes/user.php';
	foreach ( $users as $x ) {
		wp_delete_user( $x );
	}
	remove_filter( 'pre_wp_mail', $mail, 1 );
	remove_filter( 'pre_http_request', $alone, 1 );
}
