<?php
/**
 * Flux Mail GraphQL contract: settings, templates, log, system, blocklist, queue, send and mailbox.
 * Documents are the persisted operations in plugins/flx-mail/graphql/persisted-queries.json.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-mail/contract-test.php
 *
 * Mail is not sent: pre_wp_mail short-circuits and counts. No provider or mail server is dialled: every HTTP
 * request is answered here and mailbox messages are written straight into the store.
 */

require dirname( __DIR__ ) . '/lib.php';
do_action( 'flx_lazy_load' ); // The cases below call package functions that load on their own hook only.

echo "Flux Mail GraphQL\n";

$secret = 'SUPER-SECRET-MAIL-99';
$mails  = array();
add_filter(
	'pre_wp_mail',
	static function ( $r, $atts ) use ( &$mails ) {
		$mails[] = $atts;
		return false === strpos( (string) wp_json_encode( $atts['to'] ), 'fail@' );
	},
	9999,
	2
);
add_filter( 'pre_http_request', static fn() => new WP_Error( 'contract', 'offline' ), 9999 );

$ops = array();
foreach ( (array) json_decode( (string) file_get_contents( FLXI_DIR . 'graphql/persisted-queries.json' ), true ) as $doc ) {
	if ( preg_match( '/^(?:query|mutation) (Flx\w+)/', (string) $doc, $m ) ) {
		$ops[ $m[1] ] = (string) $doc;
	}
}
$want = array(
	'FlxMailSettings',
	'FlxMailTemplates',
	'FlxMailTemplate',
	'FlxMailLogs',
	'FlxMailLog',
	'FlxMailSystemChecks',
	'FlxMailSettingsUpdate',
	'FlxMailTemplateUpdate',
	'FlxMailTemplateReset',
	'FlxMailPreview',
	'FlxMailPreviewPdf',
	'FlxMailTestSend',
	'FlxMailDnsCheck',
	'FlxMailWcBrandApply',
	'FlxMailImapTest',
	'FlxMailConnections',
	'FlxMailConnectionSave',
	'FlxMailConnectionDelete',
	'FlxMailConnectionDefault',
	'FlxMailBlockAdd',
	'FlxMailBlockRemove',
	'FlxMailBlocklist',
	'FlxMailCampaignCreate',
	'FlxMailCampaignNames',
	'FlxMailCampaignPause',
	'FlxMailCampaignResume',
	'FlxMailCampaignStop',
	'FlxMailCampaigns',
	'FlxMailDraft',
	'FlxMailDraftAi',
	'FlxMailDraftCreate',
	'FlxMailDraftDelete',
	'FlxMailDraftPreview',
	'FlxMailDraftSave',
	'FlxMailDraftSend',
	'FlxMailDrafts',
	'FlxMailLayoutDelete',
	'FlxMailLayoutSave',
	'FlxMailLayouts',
	'FlxMailMailbox',
	'FlxMailMailboxMark',
	'FlxMailMailboxMessage',
	'FlxMailMailboxReply',
	'FlxMailMailboxStatus',
	'FlxMailMailboxSync',
	'FlxMailMediaAdd',
	'FlxMailNetgsmCancel',
	'FlxMailNetgsmReport',
	'FlxMailOptoutAdd',
	'FlxMailOptoutRemove',
	'FlxMailQueue',
	'FlxMailQueueRun',
	'FlxMailRecipientsPreview',
	'FlxMailSendForm',
);
foreach ( $want as $name ) {
	flxt_ok( isset( $ops[ $name ] ), 'operation ' . $name . ' is shipped' );
}
flxt_same( count( $want ), count( $ops ), 'persisted operation count' );

$op = static function ( string $name, array $vars = array(), int $user = 0 ) use ( $ops ): array {
	return flxt_gql( $ops[ $name ], $vars, $user );
};

$admin = 1;
$sub   = (int) wp_insert_user(
	array(
		'user_login' => 'flxi_sub_' . wp_rand(),
		'user_email' => 'flxi_sub_' . wp_rand() . '@example.com',
		'user_pass'  => wp_generate_password(),
		'role'       => 'subscriber',
	)
);

$seen = array();
$run  = static function ( string $name, array $vars = array(), int $user = 0 ) use ( $op, &$seen, $secret ): array {
	$r      = $op( $name, $vars, $user );
	$seen[] = $r;
	$blob   = (string) wp_json_encode( $r );
	flxt_ok( false === strpos( $blob, $secret ), $name . ': secret value is absent' );
	return $r;
};

// Permissions.
$r = $run( 'FlxMailSettings' );
flxt_same( 'UNAUTHENTICATED', flxt_code( $r ), 'settings: visitor is unauthenticated' );
$r = $run( 'FlxMailSettings', array(), $sub );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'settings: subscriber is forbidden' );
$r = $run( 'FlxMailSettingsUpdate', array( 'input' => array( 'settings' => array( 'fromName' => 'X' ) ) ), $sub );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'settings update: subscriber is forbidden' );
$r = $run( 'FlxMailTemplates', array( 'first' => 5 ), 0 );
flxt_same( 'UNAUTHENTICATED', flxt_code( $r ), 'templates: visitor is unauthenticated' );

// Empty-enough read: secrets are a mask, never a value.
$r = $run( 'FlxMailSettings', array(), $admin );
flxt_same( null, $r['errors'] ?? null, 'settings: administrator has no errors' );
$s = $r['data']['flxMailSettings'] ?? array();
flxt_ok( is_string( $s['fromName'] ?? null ) && is_string( $s['fromEmail'] ?? null ), 'settings: sender fields are present' );
flxt_ok( isset( $s['smtpPassword']['set'], $s['smtpPassword']['mask'], $s['smtpPassword']['fromConfig'] ), 'settings: secret is set/mask/fromConfig' );
flxt_ok( ! array_key_exists( 'value', $s['smtpPassword'] ) && ! array_key_exists( 'value', $s['imapPassword'] ), 'settings: secret has no value field' );
flxt_same( false, $s['smtpPassword']['set'], 'settings: no smtp password is stored yet' );

// Filled settings, including a write-only secret.
$r = $run(
	'FlxMailSettingsUpdate',
	array(
		'input' => array(
			'settings' => array(
				'fromName'     => 'Contract Sender',
				'fromEmail'    => 'bilgi@example.com',
				'mailer'       => 'SMTP',
				'smtpHost'     => 'smtp.example.com',
				'smtpPort'     => 465,
				'smtpSecure'   => 'SSL',
				'smtpPassword' => $secret,
				'logEnabled'   => true,
			),
		),
	),
	$admin
);
flxt_same( array(), $r['data']['flxMailSettingsUpdate']['errors'] ?? null, 'settings update: no field errors' );
$saved = $r['data']['flxMailSettingsUpdate']['settings'] ?? array();
flxt_same( 'Contract Sender', $saved['fromName'] ?? null, 'settings update: name is stored' );
flxt_same( 'Contract Sender', flxi_setting( 'from_name' ), 'classic reader sees the GraphQL sender name' );
flxt_same( 'bilgi@example.com', flxi_setting( 'from_email' ), 'classic reader sees the GraphQL sender address' );
flxt_same( 'SMTP', $saved['mailer'] ?? null, 'settings update: mailer is stored' );
flxt_same( true, $saved['smtpPassword']['set'] ?? null, 'settings update: password is marked set' );
flxt_same( false, $saved['smtpPassword']['fromConfig'] ?? null, 'settings update: password is not from wp-config' );
flxt_ok( $secret !== ( $saved['smtpPassword']['mask'] ?? $secret ), 'settings update: mask is not the password' );

// Empty secret input keeps the stored value.
$r = $run( 'FlxMailSettingsUpdate', array( 'input' => array( 'settings' => array( 'smtpPassword' => '' ) ) ), $admin );
flxt_same( true, $r['data']['flxMailSettingsUpdate']['settings']['smtpPassword']['set'] ?? null, 'empty secret keeps the stored password' );

// __clear__ removes it.
$r = $run( 'FlxMailSettingsUpdate', array( 'input' => array( 'settings' => array( 'smtpPassword' => '__clear__' ) ) ), $admin );
flxt_same( false, $r['data']['flxMailSettingsUpdate']['settings']['smtpPassword']['set'] ?? null, '__clear__ removes the password' );

// Bad email is a payload error, not a thrown error.
$r = $run( 'FlxMailSettingsUpdate', array( 'input' => array( 'settings' => array( 'fromEmail' => 'not-an-email' ) ) ), $admin );
flxt_same( null, $r['errors'] ?? null, 'bad email: mutation stays in the payload' );
flxt_same( 'INVALID_INPUT', $r['data']['flxMailSettingsUpdate']['errors'][0]['code'] ?? null, 'bad email: INVALID_INPUT' );
flxt_same( 'bilgi@example.com', flxi_setting( 'from_email' ), 'invalid email leaves the classic stored address' );

$classic = FLXI_Settings_Service::save( array( 'from_name' => 'Classic Sender' ), 'form', true );
flxt_same( true, true === $classic, 'classic settings writer succeeds' );
$r = $run( 'FlxMailSettings', array(), $admin );
flxt_same( 'Classic Sender', $r['data']['flxMailSettings']['fromName'] ?? null, 'GraphQL reads the classic sender name' );

// Templates.
$r = $run( 'FlxMailTemplates', array( 'first' => 50 ), $admin );
flxt_same( null, $r['errors'] ?? null, 'templates: administrator has no errors' );
$nodes = $r['data']['flxMailTemplates']['nodes'] ?? array();
flxt_ok( is_array( $nodes ) && count( $nodes ) > 0, 'templates: the list is not empty' );
flxt_ok( isset( $r['data']['flxMailLogStats']['sent'] ), 'templates: 7 day stats are present' );
$key = '';
foreach ( $nodes as $node ) {
	if ( ! empty( $node['editable'] ) ) {
		$key = (string) $node['key'];
		break;
	}
}
flxt_ok( '' !== $key, 'templates: an editable template exists' );

$r = $run( 'FlxMailTemplate', array( 'key' => 'no-such-template' ), $admin );
$template_data = is_array( $r['data'] ?? null ) ? $r['data'] : array();
flxt_same( null, array_key_exists( 'flxMailTemplate', $template_data ) ? $template_data['flxMailTemplate'] : 'missing', 'unknown template is null' );

if ( '' !== $key ) {
	$r = $run( 'FlxMailTemplate', array( 'key' => $key ), $admin );
	$loaded = is_array( $r['data'] ?? null ) ? ( $r['data']['flxMailTemplate'] ?? null ) : null;
	flxt_same( $key, is_array( $loaded ) ? ( $loaded['key'] ?? null ) : null, 'template: editor loads' );

	// Direction 1: Save all editable fields via GraphQL, verify partial update keeps them, and verify classic renderer matches byte-for-byte.
	$r = $run(
		'FlxMailTemplateUpdate',
		array(
			'input' => array(
				'key'        => $key,
				'enabled'    => true,
				'sender'     => 'NOREPLY',
				'subject'    => 'GQL Subject {site}',
				'heading'    => 'GQL Heading',
				'body'       => '<p>GQL Body content for {site}</p>',
				'buttonText' => 'Open Site',
				'buttonUrl'  => 'https://example.com/go',
			),
		),
		$admin
	);
	flxt_same( array(), $r['data']['flxMailTemplateUpdate']['errors'] ?? null, 'template update: full save has no field errors' );
	flxt_same( 'GQL Subject {site}', $r['data']['flxMailTemplateUpdate']['template']['subject'] ?? null, 'template update: subject is stored' );
	flxt_same( 'NOREPLY', $r['data']['flxMailTemplateUpdate']['template']['sender'] ?? null, 'template update: sender is stored' );

	// Partial GraphQL save preserves omitted fields.
	$r = $run( 'FlxMailTemplateUpdate', array( 'input' => array( 'key' => $key, 'subject' => 'Contract subject' ) ), $admin );
	flxt_same( array(), $r['data']['flxMailTemplateUpdate']['errors'] ?? null, 'template partial update: no field errors' );
	$tpl_after = $r['data']['flxMailTemplateUpdate']['template'] ?? array();
	flxt_same( 'Contract subject', $tpl_after['subject'] ?? null, 'template partial update: subject updated' );
	flxt_same( 'GQL Heading', $tpl_after['heading'] ?? null, 'template partial update: heading preserved' );
	flxt_same( 'NOREPLY', $tpl_after['sender'] ?? null, 'template partial update: sender preserved' );

	$classic_built = flxi_build_template( $key, array(), array( 'use_sample' => true ) );
	$gql_preview   = $run( 'FlxMailPreview', array( 'input' => array( 'key' => $key ) ), $admin );
	flxt_same( $classic_built['subject'] ?? null, $gql_preview['data']['flxMailPreview']['preview']['subject'] ?? null, 'GraphQL-saved template: subject renders identically in classic sender and GraphQL preview' );
	flxt_same( $classic_built['html'] ?? null, $gql_preview['data']['flxMailPreview']['preview']['html'] ?? null, 'GraphQL-saved template: html renders identically in classic sender and GraphQL preview' );
	flxt_same( 'noreply', $classic_built['sender'] ?? null, 'GraphQL-saved template: classic sender sees NOREPLY' );

	$fires = 0;
	$hook  = static function () use ( &$fires ) {
		++$fires;
	};
	add_action( 'flxi_template_saved', $hook );
	$r = $run( 'FlxMailTemplateUpdate', array( 'input' => array( 'key' => $key, 'subject' => 'Round trip subject', 'enabled' => true, 'sender' => 'INFO' ) ), $admin );
	remove_action( 'flxi_template_saved', $hook );
	flxt_same( 1, $fires, 'template save fires flxi_template_saved once' );
	flxt_same( 'Round trip subject', $r['data']['flxMailTemplateUpdate']['template']['subject'] ?? null, 'second template save is stored' );

	// Direction 2: Save via classic service, verify GraphQL reads & renders identically to classic sender.
	$classic_save = FLXI_Template_Service::save_post(
		array(
			'key'         => $key,
			'enabled'     => 1,
			'sender'      => 'info',
			'subject'     => 'Classic subject line',
			'heading'     => 'Classic heading',
			'body'        => '<p>Classic body text</p>',
			'button_text' => 'Classic Button',
			'button_url'  => 'https://example.com/classic',
		)
	);
	flxt_same( true, true === $classic_save, 'classic template writer succeeds' );
	$r      = $run( 'FlxMailTemplate', array( 'key' => $key ), $admin );
	$loaded = is_array( $r['data'] ?? null ) ? ( $r['data']['flxMailTemplate'] ?? null ) : null;
	flxt_same( 'Classic subject line', is_array( $loaded ) ? ( $loaded['subject'] ?? null ) : null, 'GraphQL reads the classic template subject' );
	flxt_same( 'Classic heading', is_array( $loaded ) ? ( $loaded['heading'] ?? null ) : null, 'GraphQL reads the classic template heading' );
	$classic_built = flxi_build_template( $key, array(), array( 'use_sample' => true ) );
	$gql_preview   = $run( 'FlxMailPreview', array( 'input' => array( 'key' => $key ) ), $admin );
	flxt_same( $classic_built['subject'] ?? null, $gql_preview['data']['flxMailPreview']['preview']['subject'] ?? null, 'Classic-saved template: subject renders identically in GraphQL preview and classic sender' );
	flxt_same( $classic_built['html'] ?? null, $gql_preview['data']['flxMailPreview']['preview']['html'] ?? null, 'Classic-saved template: html renders identically in GraphQL preview and classic sender' );

	// Preview with temporary overrides must not leak filters to subsequent classic/GraphQL calls.
	$r = $run( 'FlxMailPreview', array( 'input' => array( 'key' => $key, 'subject' => 'Temp preview override' ) ), $admin );
	flxt_ok( is_string( $r['data']['flxMailPreview']['preview']['html'] ?? null ), 'preview: html is returned' );
	flxt_same( 'Temp preview override', $r['data']['flxMailPreview']['preview']['subject'] ?? null, 'preview: temporary override applied' );
	$after_preview = flxi_template( $key );
	flxt_same( 'Classic subject line', is_array( $after_preview ) ? ( $after_preview['subject'] ?? null ) : null, 'preview: temporary template override does not leak' );
	$brand_preview = $run( 'FlxMailPreview', array( 'input' => array( 'key' => 'brand', 'brand' => array( 'orgName' => 'Temp Preview Org' ) ) ), $admin );
	flxt_ok( false !== strpos( (string) ( $brand_preview['data']['flxMailPreview']['preview']['html'] ?? '' ), 'Temp Preview Org' ), 'preview: temporary brand override applied' );
	flxt_ok( 'Temp Preview Org' !== flxi_setting( 'org_name' ), 'preview: temporary brand override does not leak' );

	$r = $run( 'FlxMailTemplateUpdate', array( 'input' => array( 'key' => '' ) ), $admin );
	flxt_same( 'INVALID_INPUT', $r['data']['flxMailTemplateUpdate']['errors'][0]['code'] ?? null, 'template update: missing key is INVALID_INPUT' );
	$r = $run( 'FlxMailTemplateReset', array( 'input' => array( 'key' => $key ) ), $admin );
	flxt_same( array(), $r['data']['flxMailTemplateReset']['errors'] ?? null, 'template reset: no field errors' );
	$r = $run( 'FlxMailTestSend', array( 'input' => array( 'key' => $key, 'to' => 'tester@example.com' ) ), $admin );
	flxt_ok( is_bool( $r['data']['flxMailTestSend']['ok'] ?? null ) || isset( $r['data']['flxMailTestSend']['errors'] ), 'test send: ok or payload errors' );
}

// Logo upload context is registered and enforces management capability.
$upload_contexts = function_exists( 'flx_gql_upload_contexts' ) ? flx_gql_upload_contexts() : array();
flxt_ok( isset( $upload_contexts['flx-mail/logo'] ), 'upload context flx-mail/logo is registered' );
if ( isset( $upload_contexts['flx-mail/logo'] ) && function_exists( 'flx_gql_rest_upload_permission' ) ) {
	$req = new WP_REST_Request( 'POST', '/flx/v1/upload' );
	$req->set_param( 'context', 'flx-mail/logo' );
	wp_set_current_user( $admin );
	flxt_same( true, true === flx_gql_rest_upload_permission( $req ), 'upload context flx-mail/logo allows admin' );
	wp_set_current_user( $sub );
	flxt_ok( is_wp_error( flx_gql_rest_upload_permission( $req ) ), 'upload context flx-mail/logo denies subscriber' );
	wp_set_current_user( $admin );
}

// Log.
$r = $run( 'FlxMailLogs', array( 'first' => 5, 'status' => 'sent', 'channel' => 'email', 'campaign' => 0 ), $admin );
flxt_same( null, $r['errors'] ?? null, 'log: filters are accepted' );
flxt_ok( is_array( $r['data']['flxMailLogs']['nodes'] ?? null ), 'log: nodes are a list' );
$r = $run( 'FlxMailLog', array( 'id' => 99999999 ), $admin );
$log_data = is_array( $r['data'] ?? null ) ? $r['data'] : array();
flxt_same( null, array_key_exists( 'flxMailLog', $log_data ) ? $log_data['flxMailLog'] : 'missing', 'missing log row is null' );

// System checks are a list (empty when Flux Speed owns the screen).
$r = $run( 'FlxMailSystemChecks', array(), $admin );
flxt_ok( is_array( $r['data']['flxMailSystemChecks'] ?? null ), 'system checks: a list is returned' );

$viewer = flxt_gql( 'query { flxViewer { capabilities } }', array(), $admin );
$caps   = $viewer['data']['flxViewer']['capabilities'] ?? null;
flxt_ok( is_array( $caps ) && in_array( 'flxi_manage', $caps, true ), 'flxi_manage is in flxViewer.capabilities' );

update_option( 'timezone_string', 'Europe/Istanbul' );
flxi_update_settings( array( 'log_enabled' => 1, 'log_body' => 1 ) );
$log_id = flxi_log_message( 'email', 'roundtrip@example.com', 'Hello from the contract', true, '', array( 'template' => 'contract', 'source' => 'contract', 'status' => 'sent' ) );
/** @var wpdb $wpdb */
global $wpdb;
$stored = (string) $wpdb->get_var( $wpdb->prepare( 'SELECT created_at FROM ' . flxi_table( 'log' ) . ' WHERE id = %d', $log_id ) ); // phpcs:ignore WordPress.DB.PreparedSQL
$utc    = new DateTimeImmutable( $stored, new DateTimeZone( 'UTC' ) );
$local  = new DateTimeImmutable( $stored, wp_timezone() );
$r      = $run( 'FlxMailLog', array( 'id' => $log_id ), $admin );
$iso    = $r['data']['flxMailLog']['createdAt']['iso'] ?? null;
flxt_ok( $log_id > 0, 'the real log writer inserted a row' );
flxt_ok( 'Europe/Istanbul' === wp_timezone()->getName(), 'the site timezone is Europe/Istanbul' );
flxt_same( $utc->format( 'Y-m-d\TH:i:s\Z' ), $iso, 'log iso is the stored GMT instant when the site is Europe/Istanbul' );
flxt_ok( $utc->getTimestamp() !== $local->getTimestamp(), 'reading the stored GMT string in the site timezone is a different instant' );

$r = $run( 'FlxMailTestSend', array( 'input' => array( 'to' => 'bookkeeping@example.com' ) ), $admin );
flxt_same( true, $r['data']['flxMailTestSend']['ok'] ?? null, 'settings test send is accepted' );
$last = get_option( 'flxi_last_test' );
flxt_same( 'bookkeeping@example.com', is_array( $last ) ? ( $last['to'] ?? null ) : null, 'settings test writes flxi_last_test' );
flxt_ok( is_array( $last ) && is_int( $last['at'] ?? null ) && $last['at'] > 0, 'settings test stores one timestamp' );

// Secrets: the mask is the fixed classic placeholder, never a piece of the secret.
$mask   = '••••••••';
$secs   = array(
	'smtpPassword'        => 'Smtp-Tail-Secret-AB12',
	'smtpNoreplyPassword' => 'Noreply-Tail-Secret-CD34',
	'imapPassword'        => 'Imap-Tail-Secret-EF56',
);
$r = $run( 'FlxMailSettingsUpdate', array( 'input' => array( 'settings' => $secs ) ), $admin );
flxt_same( array(), $r['data']['flxMailSettingsUpdate']['errors'] ?? null, 'secrets: all three are stored' );
$r = $run( 'FlxMailSettings', array(), $admin );
foreach ( $secs as $name => $plain ) {
	$view = $r['data']['flxMailSettings'][ $name ] ?? array();
	flxt_same( true, $view['set'] ?? null, 'secrets: ' . $name . ' is set' );
	flxt_same( $mask, $view['mask'] ?? null, 'secrets: ' . $name . ' mask is the fixed placeholder' );
	flxt_ok( false === strpos( (string) wp_json_encode( $view ), substr( $plain, -2 ) . '"' ), 'secrets: ' . $name . ' view has no tail of the secret' );
}
// Classic form: a password field with the GraphQL sentinel is stored as typed, not cleared.
$classic = FLXI_Settings_Service::save( array( 'imap_pass' => '__clear__' ), 'form', true );
flxt_same( true, true === $classic, 'classic form: sentinel text is accepted as a password' );
flxt_same( '__clear__', flxi_decrypt( (string) flxi_setting( 'imap_pass' ) ), 'classic form: __clear__ is stored as typed, only GraphQL treats it as the sentinel' );
// Classic and MCP: an invalid email is dropped to the default and the rest of the form still saves.
$classic = FLXI_Settings_Service::save( array( 'from_name' => 'Mixed Save', 'from_email' => 'not-an-email' ), 'form', true );
flxt_same( true, true === $classic, 'classic form: invalid email does not reject the form' );
flxt_same( 'Mixed Save', flxi_setting( 'from_name' ), 'classic form: other fields are saved with an invalid email' );
flxt_same( flxi_defaults()['from_email'], flxi_setting( 'from_email' ), 'classic form: invalid email falls back to the default' );
flxt_same( '', flxi_sanitize_setting( 'reply_to', 'not-an-email' ), 'MCP and classic sanitizer: invalid email becomes empty' );
FLXI_Settings_Service::save( array( 'from_email' => 'bilgi@example.com' ), 'form', true );

// wp-config constants: same fixed mask, read-only over GraphQL, classic keeps the main behaviour.
define( 'FLXI_SMTP_PASS', 'Const-Smtp-Tail-GH78' );
define( 'FLXI_SMTP_NOREPLY_PASS', 'Const-Noreply-Tail-IJ90' );
define( 'FLXI_IMAP_PASS', 'Const-Imap-Tail-KL12' );
$r = $run( 'FlxMailSettings', array(), $admin );
foreach ( array( 'smtpPassword', 'smtpNoreplyPassword', 'imapPassword' ) as $name ) {
	$view = $r['data']['flxMailSettings'][ $name ] ?? array();
	flxt_same( true, $view['fromConfig'] ?? null, 'constant: ' . $name . ' is from wp-config' );
	flxt_same( $mask, $view['mask'] ?? null, 'constant: ' . $name . ' mask is the fixed placeholder' );
}
$r = $run( 'FlxMailSettingsUpdate', array( 'input' => array( 'settings' => array( 'smtpPassword' => 'Typed-Over-Const' ) ) ), $admin );
flxt_same( 'INVALID_INPUT', $r['data']['flxMailSettingsUpdate']['errors'][0]['code'] ?? null, 'constant: GraphQL refuses a password that wp-config defines' );
$classic = FLXI_Settings_Service::save( array( 'smtp_nr_pass' => 'Classic-Nr-Pass' ), 'form', true );
flxt_same( true, true === $classic, 'constant: classic form still saves the no-reply password' );
flxt_same( 'Classic-Nr-Pass', flxi_decrypt( (string) flxi_setting( 'smtp_nr_pass' ) ), 'constant: classic form stores the posted no-reply password like main' );

// Discovered emails are grouped by the plugin that sends them, like the classic page.
update_option(
	'flxi_discovered',
	array(
		'forms/contract' => array(
			'source'  => 'flx-forms',
			'caller'  => 'contract',
			'subject' => 'Contract form',
			'count'   => 3,
			'last'    => time(),
		),
	)
);
$r      = $run( 'FlxMailTemplates', array( 'first' => 50, 'search' => 'contract' ), $admin );
$groups = array();
foreach ( $r['data']['flxMailTemplates']['nodes'] ?? array() as $node ) {
	$groups[ (string) $node['key'] ] = (string) $node['group'];
}
flxt_same( flxi_source_label( 'flx-forms' ), $groups['forms/contract'] ?? null, 'discovered: the list groups by source plugin' );
$r = $run( 'FlxMailTemplate', array( 'key' => 'forms/contract' ), $admin );
flxt_same( flxi_source_label( 'flx-forms' ), $r['data']['flxMailTemplate']['group'] ?? null, 'discovered: the editor shows the same group' );
delete_option( 'flxi_discovered' );

// WooCommerce emails: the editor shows WooCommerce's own enabled state, and a sender-only save keeps it.
if ( ! function_exists( 'WC' ) && ! class_exists( 'WC_Emails' ) ) {
	class WC_Emails {} // phpcs:ignore
	class Flxt_WC_Email { // phpcs:ignore
		public $id = 'flxt_off';
		public function get_title() {
			return 'Contract Woo email';
		}
		public function get_description() {
			return 'Disabled in WooCommerce';
		}
		public function is_enabled() {
			return false;
		}
		public function is_manual() {
			return false;
		}
		public function is_customer_email() {
			return true;
		}
		public function get_option_key() {
			return 'woocommerce_flxt_off_settings';
		}
	}
	class Flxt_WC_Mailer { // phpcs:ignore
		public function get_emails() {
			return array( new Flxt_WC_Email() );
		}
	}
	class Flxt_WC { // phpcs:ignore
		public function mailer() {
			return new Flxt_WC_Mailer();
		}
	}
	function WC() { // phpcs:ignore
		return new Flxt_WC();
	}
}
if ( function_exists( 'WC' ) && class_exists( 'Flxt_WC_Email' ) ) {
	$r = $run( 'FlxMailTemplate', array( 'key' => 'wc/flxt_off' ), $admin );
	flxt_same( false, $r['data']['flxMailTemplate']['enabled'] ?? null, 'woocommerce: the editor shows WooCommerce disabled' );
	$list = $run( 'FlxMailTemplates', array( 'first' => 50, 'search' => 'flxt_off' ), $admin );
	flxt_same( false, $list['data']['flxMailTemplates']['nodes'][0]['enabled'] ?? null, 'woocommerce: the list shows the same enabled state' );
	$enabled = ! empty( $r['data']['flxMailTemplate']['enabled'] );
	$r       = $run( 'FlxMailTemplateUpdate', array( 'input' => array( 'key' => 'wc/flxt_off', 'enabled' => $enabled, 'sender' => 'NOREPLY' ) ), $admin );
	flxt_same( array(), $r['data']['flxMailTemplateUpdate']['errors'] ?? null, 'woocommerce: sender-only save has no errors' );
	flxt_same( false, $r['data']['flxMailTemplateUpdate']['template']['enabled'] ?? null, 'woocommerce: a sender-only save does not re-enable the email' );
}

// ---------------------------------------------------------------- Blocklist, queue, send and mailbox: who may call.
$guarded = array(
	'FlxMailBlocklist'         => array( 'first' => 5 ),
	'FlxMailCampaigns'         => array( 'first' => 5 ),
	'FlxMailCampaignNames'     => array( 'first' => 5 ),
	'FlxMailQueue'             => array( 'first' => 5 ),
	'FlxMailSendForm'          => array(),
	'FlxMailMailboxStatus'     => array(),
	'FlxMailMailbox'           => array( 'first' => 5 ),
	'FlxMailMailboxMessage'    => array( 'id' => 1 ),
	'FlxMailDrafts'            => array( 'first' => 5 ),
	'FlxMailDraft'             => array( 'id' => 1 ),
	'FlxMailLayouts'           => array( 'first' => 5 ),
	'FlxMailBlockAdd'          => array( 'input' => array( 'phone' => '05551112233' ) ),
	'FlxMailBlockRemove'       => array( 'input' => array( 'id' => 1 ) ),
	'FlxMailOptoutAdd'         => array( 'input' => array( 'channel' => 'SMS', 'phone' => '05551112233' ) ),
	'FlxMailOptoutRemove'      => array( 'input' => array( 'channel' => 'SMS', 'recipient' => '905551112233' ) ),
	'FlxMailCampaignCreate'    => array( 'input' => array( 'channel' => 'EMAIL', 'requestId' => 'guard-000000000000', 'manual' => 'x@example.com', 'subject' => 'x', 'body' => 'x' ) ),
	'FlxMailCampaignPause'     => array( 'input' => array( 'id' => 1 ) ),
	'FlxMailCampaignResume'    => array( 'input' => array( 'id' => 1 ) ),
	'FlxMailCampaignStop'      => array( 'input' => array( 'id' => 1 ) ),
	'FlxMailRecipientsPreview' => array( 'input' => array( 'channel' => 'EMAIL', 'manual' => 'x@example.com' ) ),
	'FlxMailMediaAdd'          => array( 'input' => array( 'uploadId' => 'x' ) ),
	'FlxMailNetgsmCancel'      => array( 'input' => array( 'token' => 'x' ) ),
	'FlxMailNetgsmReport'      => array( 'input' => array( 'token' => 'x' ) ),
	'FlxMailQueueRun'          => array( 'input' => array( 'clientMutationId' => 'x' ) ),
	'FlxMailMailboxMark'       => array( 'input' => array( 'ids' => array( 1 ), 'field' => 'READ', 'value' => true ) ),
	'FlxMailMailboxSync'       => array( 'input' => array( 'clientMutationId' => 'x' ) ),
	'FlxMailMailboxReply'      => array( 'input' => array( 'mailId' => 1 ) ),
	'FlxMailDraftCreate'       => array( 'input' => array( 'draft' => array( 'subject' => 'x' ) ) ),
	'FlxMailDraftSave'         => array( 'input' => array( 'id' => 1, 'draft' => array( 'subject' => 'x' ) ) ),
	'FlxMailDraftSend'         => array( 'input' => array( 'id' => 1 ) ),
	'FlxMailDraftDelete'       => array( 'input' => array( 'id' => 1 ) ),
	'FlxMailDraftAi'           => array( 'input' => array( 'mailId' => 1 ) ),
	'FlxMailDraftPreview'      => array( 'input' => array( 'draft' => array( 'body' => 'x' ) ) ),
	'FlxMailLayoutSave'        => array( 'input' => array( 'layout' => array( 'name' => 'x' ) ) ),
	'FlxMailLayoutDelete'      => array( 'input' => array( 'id' => 'x' ) ),
);
$mails = array();
foreach ( $guarded as $name => $vars ) {
	flxt_same( 'UNAUTHENTICATED', flxt_code( $run( $name, $vars ) ), $name . ': visitor is unauthenticated' );
	flxt_same( 'FORBIDDEN', flxt_code( $run( $name, $vars, $sub ) ), $name . ': subscriber is forbidden' );
}
flxt_same( 0, count( $mails ), 'refused calls send nothing' );
/** Payload of a mutation. */
$pay = static function ( string $name, array $input ) use ( $run, $admin ): array {
	$r = $run( $name, array( 'input' => $input ), $admin );
	flxt_same( null, $r['errors'] ?? null, $name . ': no top level error' );
	return (array) ( $r['data'][ lcfirst( $name ) ] ?? array() );
};
/** Code of a refused mutation: NOT_FOUND is a top level error, field problems are in the payload. */
$refused = static function ( string $name, array $input ) use ( $run, $admin ): ?string {
	$r = $run( $name, array( 'input' => $input ), $admin );
	return flxt_code( $r ) ?? ( $r['data'][ lcfirst( $name ) ]['errors'][0]['code'] ?? null );
};
$get = static function ( string $name, array $vars = array() ) use ( $run, $admin ) {
	$r = $run( $name, $vars, $admin );
	flxt_same( null, $r['errors'] ?? null, $name . ': no error' );
	return $r['data'][ lcfirst( $name ) ] ?? null;
};
wp_set_current_user( $admin );
foreach ( array( 'optout', 'queue', 'campaigns', 'mail', 'drafts' ) as $t ) {
	$wpdb->query( 'DELETE FROM ' . flxi_table( $t ) ); // phpcs:ignore
}

// Blocklist.
$list = $get( 'FlxMailBlocklist', array( 'first' => 50, 'type' => 'OPTOUT' ) );
flxt_same( array(), $list['nodes'] ?? null, 'blocklist: empty list' );
$p = $pay( 'FlxMailOptoutAdd', array( 'channel' => 'SMS', 'phone' => '0555 111 22 33', 'note' => 'asked by phone' ) );
flxt_same( array( true, array() ), array( $p['added'] ?? null, $p['errors'] ?? null ), 'opt-out: added' );
$p = $pay( 'FlxMailOptoutAdd', array( 'channel' => 'SMS', 'phone' => '0555 111 22 33' ) );
flxt_same( false, $p['added'] ?? null, 'opt-out: the second time says it was there' );
$p = $pay( 'FlxMailOptoutAdd', array( 'channel' => 'SMS', 'phone' => 'abc' ) );
flxt_same( array( 'INVALID_INPUT', 'phone' ), array( $p['errors'][0]['code'] ?? null, $p['errors'][0]['field'] ?? null ), 'opt-out: bad phone is INVALID_INPUT on the field' );
$list = $get( 'FlxMailBlocklist', array( 'first' => 50, 'type' => 'OPTOUT', 'channel' => 'SMS' ) );
flxt_same( 1, $list['totalCount'] ?? null, 'blocklist: one row' );
flxt_same( array( 'OPTOUT', 'SMS' ), array( $list['nodes'][0]['kind'] ?? null, $list['nodes'][0]['channel'] ?? null ), 'blocklist: kind and channel' );
flxt_same( 0, $get( 'FlxMailBlocklist', array( 'first' => 50, 'type' => 'OPTOUT', 'channel' => 'EMAIL' ) )['totalCount'] ?? null, 'blocklist: channel filter' );
flxt_same( 0, $get( 'FlxMailBlocklist', array( 'first' => 50, 'search' => 'no-such-person' ) )['totalCount'] ?? null, 'blocklist: search' );
$p = $pay( 'FlxMailOptoutRemove', array( 'channel' => 'SMS', 'recipient' => (string) ( $list['nodes'][0]['recipient'] ?? '' ) ) );
flxt_same( array(), $p['errors'] ?? null, 'opt-out: removed' );
flxt_same( 0, $get( 'FlxMailBlocklist', array( 'first' => 50, 'type' => 'OPTOUT' ) )['totalCount'] ?? null, 'blocklist: empty again' );

// Send: counting, validation, and one request id makes one send.
$form = $get( 'FlxMailSendForm' );
flxt_same( array( 'EMAIL', 'WHATSAPP', 'SMS' ), array_column( $form['channels'] ?? array(), 'channel' ), 'send form: the three channels' );
$p = $pay( 'FlxMailRecipientsPreview', array( 'channel' => 'EMAIL', 'manual' => "a@example.com\nb@example.com\nA, a@example.com" ) );
flxt_same( 2, $p['recipients']['count'] ?? null, 'recipients: repeated addresses count once' );
$p = $pay( 'FlxMailRecipientsPreview', array( 'channel' => 'EMAIL', 'manual' => '' ) );
flxt_same( 0, $p['recipients']['count'] ?? null, 'recipients: none' );
$mails = array();
$rid   = 'contract-' . wp_generate_password( 12, false ); // A repeated id is refused for a day.
$one   = array( 'channel' => 'EMAIL', 'manual' => 'one@example.com', 'subject' => 'Contract send', 'body' => '<p>Hi</p>' );
$p     = $pay( 'FlxMailCampaignCreate', $one + array( 'requestId' => 'short' ) );
flxt_same( array( 'INVALID_INPUT', 'requestId' ), array( $p['errors'][0]['code'] ?? null, $p['errors'][0]['field'] ?? null ), 'send: a bad request id is refused' );
$p = $pay( 'FlxMailCampaignCreate', array( 'manual' => '' ) + $one + array( 'requestId' => $rid . '-empty-1' ) );
flxt_same( array( 'INVALID_INPUT', 'manual' ), array( $p['errors'][0]['code'] ?? null, $p['errors'][0]['field'] ?? null ), 'send: no recipient' );
$p = $pay( 'FlxMailCampaignCreate', array( 'subject' => '' ) + $one + array( 'requestId' => $rid . '-empty-2' ) );
flxt_same( array( 'INVALID_INPUT', 'subject' ), array( $p['errors'][0]['code'] ?? null, $p['errors'][0]['field'] ?? null ), 'send: no subject' );
flxt_same( 0, count( $mails ), 'send: refused forms send nothing' );
$p    = $pay( 'FlxMailCampaignCreate', $one + array( 'requestId' => $rid . '-send-1' ) );
$camp = (int) ( $p['campaign']['databaseId'] ?? 0 );
flxt_same( array( true, false, 1 ), array( $camp > 0, $p['repeated'] ?? null, count( $mails ) ), 'send: one person gets it at once' );
$p = $pay( 'FlxMailCampaignCreate', $one + array( 'requestId' => $rid . '-send-1' ) );
flxt_same( array( $camp, true, 1 ), array( $p['campaign']['databaseId'] ?? null, $p['repeated'] ?? null, count( $mails ) ), 'send: the same request again sends nothing and returns the same send' );
$lock = flx_background_lock( 'flxi_send_' . md5( $admin . '|' . $rid . '-send-2' ), 60 );
$p    = $pay( 'FlxMailCampaignCreate', $one + array( 'requestId' => $rid . '-send-2' ) );
flxt_same( array( 'CONFLICT', 1 ), array( $p['errors'][0]['code'] ?? null, count( $mails ) ), 'send: a second request while the first runs is a conflict' );
flx_background_unlock( 'flxi_send_' . md5( $admin . '|' . $rid . '-send-2' ), (string) $lock );

// Queue: pause, resume, stop, run.
$p     = $pay( 'FlxMailCampaignCreate', array( 'manual' => "q1@example.com\nq2@example.com\nQ Three, q3@example.com", 'requestId' => $rid . '-send-3', 'sendAt' => gmdate( 'Y-m-d\TH:i', time() + 3 * DAY_IN_SECONDS ) ) + $one );
$later = (int) ( $p['campaign']['databaseId'] ?? 0 );
flxt_ok( $later > 0, 'queue: a scheduled send exists', $p );
$q = $get( 'FlxMailQueue', array( 'campaign' => $later, 'first' => 2 ) );
flxt_same( array( 3, 2, true ), array( $q['rows']['totalCount'] ?? null, count( $q['rows']['nodes'] ?? array() ), $q['rows']['pageInfo']['hasNextPage'] ?? null ), 'queue: rows in pages' );
$q = $get( 'FlxMailQueue', array( 'campaign' => $later, 'first' => 2, 'after' => $q['rows']['pageInfo']['endCursor'] ?? null ) );
flxt_same( array( 1, false ), array( count( $q['rows']['nodes'] ?? array() ), $q['rows']['pageInfo']['hasNextPage'] ?? null ), 'queue: the second page' );
$p = $pay( 'FlxMailCampaignPause', array( 'id' => $later ) );
flxt_same( 'PAUSED', $p['campaign']['status'] ?? null, 'queue: paused' );
$p = $pay( 'FlxMailCampaignResume', array( 'id' => $later ) );
flxt_ok( in_array( $p['campaign']['status'] ?? null, array( 'QUEUED', 'RUNNING' ), true ), 'queue: resumed', $p );
$p = $pay( 'FlxMailQueueRun', array( 'clientMutationId' => 'x' ) );
flxt_same( array( 0, 1 ), array( $p['sent'] ?? null, count( $mails ) ), 'queue: a run does not send scheduled messages early' );
$p = $pay( 'FlxMailCampaignStop', array( 'id' => $later ) );
flxt_same( 'CANCELLED', $p['campaign']['status'] ?? null, 'queue: stopped' );
flxt_same( 'NOT_FOUND', $refused( 'FlxMailCampaignPause', array( 'id' => 99999999 ) ), 'queue: unknown send is NOT_FOUND' );
$names = $run( 'FlxMailCampaignNames', array( 'first' => 50 ), $admin );
flxt_same( 2, count( $names['data']['flxMailCampaigns']['nodes'] ?? array() ), 'queue: the picker lists both sends' );
flxt_same( 'NOT_FOUND', $refused( 'FlxMailNetgsmCancel', array( 'token' => 'no-such-batch' ) ), 'netgsm cancel: unknown batch' );
flxt_same( 'NOT_FOUND', $refused( 'FlxMailNetgsmReport', array( 'token' => 'no-such-batch' ) ), 'netgsm report: unknown batch' );
flxt_same( 'NOT_FOUND', $refused( 'FlxMailMediaAdd', array( 'uploadId' => 'no-such-upload' ) ), 'media: unknown upload' );

// Mailbox: messages written straight into the store.
$box = $get( 'FlxMailMailbox', array( 'first' => 40 ) );
flxt_same( array( 0, array() ), array( $box['totalCount'] ?? null, $box['nodes'] ?? null ), 'mailbox: empty' );
$mail = static function ( array $row ): int {
	return (int) flxi_mailbox_insert( array_merge( array( 'from_email' => 'person@example.net', 'from_name' => 'Person', 'to_list' => 'info@example.org', 'snippet' => 'snip', 'body_text' => 'Plain <text>' ), $row ) );
};
$m1 = $mail( array( 'message_id' => 'c1@example.net', 'subject' => 'First question', 'cc_list' => 'other@example.net', 'mail_date' => '2026-01-01 10:00:00', 'attachments' => array( array( 'section' => '2', 'name' => 'file.pdf', 'type' => 'application/pdf', 'size' => 2048, 'cid' => '', 'inline' => false ), array( 'section' => '3', 'name' => 'logo.png', 'type' => 'image/png', 'size' => 10, 'cid' => 'logo1', 'inline' => true ) ), 'body_html' => '<p>Hello</p><img src="cid:logo1">' ) );
$m2 = $mail( array( 'message_id' => 'c2@example.net', 'in_reply_to' => 'c1@example.net', 'refs' => '<c1@example.net>', 'subject' => 'Re: First question', 'mail_date' => '2026-01-02 10:00:00' ) );
$m3 = $mail( array( 'message_id' => 'c3@example.net', 'subject' => 'Bounce', 'is_system' => 1, 'mail_date' => '2026-01-03 10:00:00' ) );
$m4 = $mail( array( 'message_id' => 'c4@example.org', 'folder' => 'sent', 'subject' => 'Sent one', 'is_read' => 1, 'mail_date' => '2026-01-04 10:00:00' ) );
$box = $get( 'FlxMailMailbox', array( 'first' => 1 ) );
flxt_same( array( 2, $m2, true ), array( $box['totalCount'] ?? null, $box['nodes'][0]['databaseId'] ?? null, $box['pageInfo']['hasNextPage'] ?? null ), 'mailbox: newest first, without system emails' );
$box = $get( 'FlxMailMailbox', array( 'first' => 1, 'after' => $box['pageInfo']['endCursor'] ?? null ) );
flxt_same( array( $m1, 1 ), array( $box['nodes'][0]['databaseId'] ?? null, $box['nodes'][0]['files'] ?? null ), 'mailbox: second page; inline images are not files' );
flxt_same( 3, $get( 'FlxMailMailbox', array( 'first' => 40, 'system' => true ) )['totalCount'] ?? null, 'mailbox: with system emails' );
flxt_same( 1, $get( 'FlxMailMailbox', array( 'first' => 40, 'folder' => 'SENT' ) )['totalCount'] ?? null, 'mailbox: sent folder' );
flxt_same( 2, $get( 'FlxMailMailbox', array( 'first' => 40, 'search' => 'first question' ) )['totalCount'] ?? null, 'mailbox: search' );
$msg = $get( 'FlxMailMailboxMessage', array( 'id' => $m1 ) );
flxt_same( array( 'other@example.net', 1, 'file.pdf', 2 ), array( $msg['cc'] ?? null, count( $msg['files'] ?? array() ), $msg['files'][0]['name'] ?? null, count( $msg['thread'] ?? array() ) ), 'message: cc, file and conversation' );
flxt_ok( false === strpos( (string) ( $msg['html'] ?? '' ), 'cid:' ) && false !== strpos( (string) ( $msg['html'] ?? '' ), 'inline=1' ), 'message: inline image has an address' );
flxt_same( false, $msg['message']['read'] ?? null, 'message: reading it does not mark it' );
flxt_ok( false !== strpos( (string) ( $get( 'FlxMailMailboxMessage', array( 'id' => $m2 ) )['html'] ?? '' ), 'Plain &lt;text&gt;' ), 'message: plain text is escaped' );
flxt_same( null, $get( 'FlxMailMailboxMessage', array( 'id' => 99999999 ) ), 'message: unknown id is null' );
$p = $pay( 'FlxMailMailboxMark', array( 'ids' => array( $m1, $m2 ), 'field' => 'READ', 'value' => true ) );
flxt_same( array( 2, 0 ), array( $p['count'] ?? null, $p['status']['unread'] ?? null ), 'mark: two read, none unread' );
$p = $pay( 'FlxMailMailboxMark', array( 'ids' => array( $m1 ), 'field' => 'STARRED', 'value' => true ) );
flxt_same( true, $get( 'FlxMailMailboxMessage', array( 'id' => $m1 ) )['message']['starred'] ?? null, 'mark: starred' );
flxt_same( 'INVALID_INPUT', $pay( 'FlxMailMailboxMark', array( 'ids' => array(), 'field' => 'READ', 'value' => true ) )['errors'][0]['code'] ?? null, 'mark: nothing chosen' );
flxt_same( 'NOT_FOUND', $refused( 'FlxMailMailboxMark', array( 'ids' => array( 99999999 ), 'field' => 'READ', 'value' => true ) ), 'mark: unknown id' );
flxi_update_settings( array( 'mailbox_enabled' => 0 ) );
$p = $pay( 'FlxMailMailboxSync', array( 'clientMutationId' => 'x' ) );
flxt_same( array( 0, false, true ), array( $p['added'] ?? null, $p['more'] ?? null, '' !== (string) ( $p['error'] ?? '' ) ), 'sync: says that the mailbox is off' );
flxt_same( false, $get( 'FlxMailMailboxStatus' )['enabled'] ?? null, 'status: off' );

// Drafts: replies, saving, sending once.
$mails = array();
$p     = $pay( 'FlxMailMailboxReply', array( 'mailId' => $m1, 'mode' => 'REPLY' ) );
flxt_same( array( 'REPLY', 'Re: First question', '' ), array( $p['draft']['mode'] ?? null, $p['draft']['subject'] ?? null, $p['draft']['cc'] ?? null ), 'reply: subject, only the sender' );
flxt_ok( false !== strpos( (string) ( $p['draft']['to'] ?? '' ), 'person@example.net' ), 'reply: goes to the sender' );
$p = $pay( 'FlxMailMailboxReply', array( 'mailId' => $m1, 'mode' => 'REPLY_ALL' ) );
flxt_ok( false !== strpos( (string) ( $p['draft']['to'] ?? '' ) . ( $p['draft']['cc'] ?? '' ), 'other@example.net' ), 'reply all: the others too', $p );
$p = $pay( 'FlxMailMailboxReply', array( 'mailId' => $m1, 'mode' => 'FORWARD' ) );
flxt_same( array( 'FORWARD', '' ), array( $p['draft']['mode'] ?? null, $p['draft']['to'] ?? null ), 'forward: no recipient yet' );
flxt_same( 'NOT_FOUND', $refused( 'FlxMailMailboxReply', array( 'mailId' => 99999999 ) ), 'reply: unknown email' );
flxt_same( 0, count( $mails ), 'replying sends nothing' );
$p  = $pay( 'FlxMailDraftCreate', array( 'draft' => array( 'to' => 'someone@example.com, broken', 'subject' => 'Draft' ) ) );
$id = (int) ( $p['draft']['databaseId'] ?? 0 );
flxt_same( array( true, 'someone@example.com', 'DRAFT' ), array( $id > 0, $p['draft']['to'] ?? null, $p['draft']['status'] ?? null ), 'draft: created, a broken address is dropped' );
$p = $pay( 'FlxMailDraftSave', array( 'id' => $id, 'draft' => array( 'body' => '<p>Text</p><script>alert(1)</script>' ) ) );
flxt_same( array( 'Draft', false ), array( $p['draft']['subject'] ?? null, strpos( (string) ( $p['draft']['body'] ?? '' ), '<script' ) ), 'draft: omitted fields stay, script is removed' );
flxt_same( 'NOT_FOUND', $refused( 'FlxMailDraftSave', array( 'id' => 99999999, 'draft' => array( 'subject' => 'x' ) ) ), 'draft: unknown id' );
flxt_ok( false !== strpos( (string) ( $pay( 'FlxMailDraftPreview', array( 'draft' => array( 'subject' => 'S', 'body' => '<p>Preview words</p>', 'layout' => 'kurumsal' ) ) )['html'] ?? '' ), 'Preview words' ), 'preview: has the text' );
$p = $pay( 'FlxMailDraftSend', array( 'id' => $id, 'draft' => array( 'to' => '' ) ) );
flxt_same( array( 'INVALID_INPUT', 'to', 0 ), array( $p['errors'][0]['code'] ?? null, $p['errors'][0]['field'] ?? null, count( $mails ) ), 'send draft: no recipient' );
$lock = flx_background_lock( 'flxi_draft_send_' . $id, 60 );
$p    = $pay( 'FlxMailDraftSend', array( 'id' => $id, 'draft' => array( 'to' => 'someone@example.com' ) ) );
flxt_same( array( 'CONFLICT', 0 ), array( $p['errors'][0]['code'] ?? null, count( $mails ) ), 'send draft: a second request while the first runs is a conflict' );
flx_background_unlock( 'flxi_draft_send_' . $id, (string) $lock );
$p = $pay( 'FlxMailDraftSend', array( 'id' => $id ) );
flxt_same( array( array(), true, 1 ), array( $p['errors'] ?? null, (int) ( $p['mailId'] ?? 0 ) > 0, count( $mails ) ), 'send draft: sent' );
flxt_same( 'SENT', $get( 'FlxMailMailboxMessage', array( 'id' => (int) ( $p['mailId'] ?? 0 ) ) )['message']['folder'] ?? null, 'send draft: it is in Sent' );
$p = $pay( 'FlxMailDraftSend', array( 'id' => $id ) );
flxt_same( array( 'CONFLICT', 1 ), array( $p['errors'][0]['code'] ?? null, count( $mails ) ), 'send draft: a repeat sends nothing' );
$p = $pay( 'FlxMailDraftCreate', array( 'draft' => array( 'to' => 'fail@example.com', 'subject' => 'Fails', 'body' => 'x' ) ) );
$bad = (int) ( $p['draft']['databaseId'] ?? 0 );
flxt_same( 'INVALID_INPUT', $pay( 'FlxMailDraftSend', array( 'id' => $bad ) )['errors'][0]['code'] ?? null, 'send draft: the mailer refuses' );
$list = $get( 'FlxMailDrafts', array( 'first' => 40, 'status' => 'DRAFT' ) );
flxt_ok( in_array( 'FAILED', array_column( $list['nodes'] ?? array(), 'status' ), true ), 'drafts: a failed one stays in the list' );
$pay( 'FlxMailDraftDelete', array( 'id' => $bad ) );
flxt_same( null, $get( 'FlxMailDraft', array( 'id' => $bad ) ), 'draft: deleted' );

// AI without a key: an error in the payload, no draft.
$before = $get( 'FlxMailDrafts', array( 'first' => 1 ) )['totalCount'] ?? null;
$p      = $pay( 'FlxMailDraftAi', array( 'mailId' => $m1, 'instruction' => 'thank them' ) );
flxt_ok( ! empty( $p['errors'][0]['code'] ) && empty( $p['draft'] ), 'ai: not ready is a payload error', $p );
flxt_same( $before, $get( 'FlxMailDrafts', array( 'first' => 1 ) )['totalCount'] ?? null, 'ai: no draft is left behind' );

// Layouts.
$list = $get( 'FlxMailLayouts', array( 'first' => 50 ) );
$have = count( $list['nodes'] ?? array() );
flxt_ok( $have >= 2 && true === ( $list['nodes'][0]['builtin'] ?? null ), 'layouts: the built-in ones' );
$p  = $pay( 'FlxMailLayoutSave', array( 'layout' => array( 'name' => 'Contract layout', 'base' => 'LETTER', 'subject' => 'Preset', 'body' => '<p>Preset text</p>' ) ) );
$lid = (string) ( $p['layout']['id'] ?? '' );
flxt_same( array( true, 'LETTER', false ), array( '' !== $lid, $p['layout']['base'] ?? null, $p['layout']['builtin'] ?? null ), 'layout: saved' );
flxt_same( $have + 1, count( $get( 'FlxMailLayouts', array( 'first' => 50 ) )['nodes'] ?? array() ), 'layout: in the list' );
flxt_same( array(), $pay( 'FlxMailLayoutDelete', array( 'id' => $lid ) )['errors'] ?? null, 'layout: deleted' );
flxt_same( $have, count( $get( 'FlxMailLayouts', array( 'first' => 50 ) )['nodes'] ?? array() ), 'layout: gone from the list' );

// The app's REST routes answer from the same store.
$rest = static function ( string $method, string $path, array $body = array() ) {
	$req = new WP_REST_Request( $method, '/flxi/v1/mailbox/' . $path );
	foreach ( $body as $k => $v ) {
		$req->set_param( $k, $v );
	}
	return rest_do_request( $req );
};
wp_set_current_user( $admin );
$res = $rest( 'GET', 'item/' . $m2 );
flxt_same( 200, $res->get_status(), 'rest: item' );
flxt_same( 200, $rest( 'GET', 'list' )->get_status(), 'rest: list' );
flxt_same( 400, $rest( 'POST', 'item/' . $m2 . '/reply', array( 'body' => '' ) )->get_status(), 'rest: an empty reply is refused' );
wp_set_current_user( $sub );
flxt_same( 403, $rest( 'GET', 'list' )->get_status(), 'rest: subscriber is forbidden' );
wp_set_current_user( $admin );

// One more pass over every captured response.
$blob = (string) wp_json_encode( $seen );
flxt_ok( false === strpos( $blob, $secret ), 'no captured response contains the secret' );
flxt_ok( false === strpos( $blob, 'smtp_pass' ), 'stored secret key name is not a response field' );

if ( ! function_exists( 'flxi_preload_for' ) ) {
	require_once FLXI_DIR . 'includes/admin/flux-ui.php';
}
// 1.24.0: the shell preloads the first queries of the start route (same variables as the screen).
flxt_same( array( array( 'FlxMailTemplates', array( 'first' => 50 ) ) ), flxi_preload_for( 'templates' ), 'preload: templates' );
flxt_same( array( array( 'FlxMailTemplate', array( 'key' => 'welcome' ) ) ), flxi_preload_for( 'edit:welcome' ), 'preload: one template' );
flxt_same( array( array( 'FlxMailLogs', array( 'first' => 20, 'status' => 'failed', 'campaign' => 7 ) ) ), flxi_preload_for( 'logs?status=failed&campaign=7' ), 'preload: filtered log' );
flxt_same( array( array( 'FlxMailSettings', array() ) ), flxi_preload_for( 'settings' ), 'preload: settings' );
flxt_same( array( array( 'FlxMailSendForm', array() ), array( 'FlxMailCampaigns', array( 'first' => 20 ) ) ), flxi_preload_for( 'send' ), 'preload: send form' );
$boot = array( 'FlxMailMailboxStatus', array() );
flxt_same( array( $boot, array( 'FlxMailMailbox', array( 'folder' => 'INBOX', 'first' => 40 ) ), array( 'FlxMailMailboxMessage', array( 'id' => 12 ) ) ), flxi_mailbox_preload( 'inbox/12' ), 'preload: one email and the inbox' );
flxt_same( array( $boot, array( 'FlxMailLayouts', array( 'first' => 50 ) ) ), flxi_mailbox_preload( 'layouts' ), 'preload: layouts' );

flxt_done();
