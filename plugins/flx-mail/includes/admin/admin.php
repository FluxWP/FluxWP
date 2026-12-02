<?php
/**
 * Yönetim menüsü, ortak parçalar ve form işleyicileri.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/flux-ui.php';
require_once __DIR__ . '/page-send.php';
require_once __DIR__ . '/page-queue.php';
require_once __DIR__ . '/page-blocklist.php';
require_once __DIR__ . '/page-connections.php';
require_once __DIR__ . '/page-mailbox.php';

add_action(
	'admin_menu',
	function () {
		$cap = current_user_can( 'manage_options' ) ? 'manage_options' : 'flxi_manage';
		// Posta kutusu her gün açılan bir ekran: WordPress'teki Yorumlar gibi sol menüde ayrı ana öğe.
		$unread = flxi_mailbox_enabled() ? flxi_mailbox_unread_count() + flxi_drafts_count( 'review' ) : 0;
		add_menu_page( __( 'Mailbox', 'flx-mail' ), __( 'Mailbox', 'flx-mail' ) . ( $unread ? ' <span class="awaiting-mod">' . (int) $unread . '</span>' : '' ), $cap, 'flxi-posta', 'flxi_page_mailbox', 'dashicons-email-alt', 26 );
		add_menu_page( __( 'Communication', 'flx-mail' ), __( 'Communication', 'flx-mail' ), $cap, 'flxi', 'flxi_screen_page', 'none', 58 );
		add_submenu_page( 'flxi', __( 'Email templates', 'flx-mail' ), __( 'Emails', 'flx-mail' ), $cap, 'flxi', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Send', 'flx-mail' ), __( 'Send', 'flx-mail' ), $cap, 'flxi-gonder', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Delivery queue', 'flx-mail' ), __( 'Queue', 'flx-mail' ), $cap, 'flxi-kuyruk', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Log', 'flx-mail' ), __( 'Log', 'flx-mail' ), $cap, 'flxi-kayitlar', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Blocklist', 'flx-mail' ), __( 'Blocklist', 'flx-mail' ), $cap, 'flxi-kara-liste', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'WhatsApp and SMS connections', 'flx-mail' ), __( 'Connections', 'flx-mail' ), $cap, 'flxi-baglantilar', 'flxi_screen_page' );
		add_submenu_page( 'flxi', __( 'Communication settings', 'flx-mail' ), __( 'Settings', 'flx-mail' ), $cap, 'flxi-ayarlar', 'flxi_screen_page' );
		if ( ! flxi_system_moved() ) {
			add_submenu_page( 'flxi', __( 'System check', 'flx-mail' ), __( 'System check', 'flx-mail' ), $cap, 'flxi-sistem', 'flxi_screen_page' );
		}
	}
);

// Eski adres (yer imi, bildirim linki) Performans'taki ekrana gider. Sayfa kayıtlı olmadığından WordPress
// erişim reddinden hemen önce (admin_page_access_denied) yönlendirilir.
add_action(
	'admin_page_access_denied',
	function () {
		if ( flxi_system_moved() && 'flxi-sistem' === ( $_GET['page'] ?? '' ) ) { // phpcs:ignore
			wp_safe_redirect( flxp_system_checks_url() );
			exit;
		}
	}
);

add_action(
	'admin_enqueue_scripts',
	function ( $hook ) {
		$page = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : ''; // phpcs:ignore
		if ( 0 !== strpos( $page, 'flxi' ) ) {
			return;
		}
		if ( isset( flxi_screen_pages()[ $page ] ) && ! isset( flxi_island_pages()[ $page ] ) && function_exists( 'flx_admin_screen_current' ) && '' !== flx_admin_screen_current() ) {
			return; // The Flux GraphQL screen shell loads the React screen; the island pages keep the classic styles for what PHP prints.
		}
		wp_enqueue_style( 'flxi-admin', FLXI_URL . 'assets/css/admin.css', array(), FLXI_VERSION );
		if ( 'flxi-ayarlar' === $page ) {
			wp_enqueue_media();
		}
		if ( 'flxi-posta' === $page ) {
			wp_enqueue_media();
			wp_enqueue_style( 'flxi-mailbox', FLXI_URL . 'assets/css/mailbox.css', array( 'flxi-admin' ), FLXI_VERSION );
			wp_enqueue_script( 'flxi-mailbox', FLXI_URL . 'assets/js/mailbox.js', array(), FLXI_VERSION, true );
			wp_localize_script( 'flxi-mailbox', 'FLXIMB', flxi_mailbox_boot() );
		}
		if ( 'flxi-kuyruk' === $page ) {
			wp_enqueue_style( 'flxi-queue', FLXI_URL . 'assets/css/queue.css', array( 'flxi-admin' ), FLXI_VERSION );
			wp_enqueue_script( 'flxi-queue', FLXI_URL . 'assets/js/queue.js', array(), FLXI_VERSION, true );
			wp_localize_script( 'flxi-queue', 'FLXIQ', array( 'rest' => esc_url_raw( rest_url( 'flxi/v1/' ) ), 'nonce' => wp_create_nonce( 'wp_rest' ), 'labels' => flxi_queue_labels(), 'channels' => flxi_channels(), 'i18n' => flxi_queue_ui_strings(), 'tz' => wp_timezone_string() ) );
		}
		wp_enqueue_script( 'flxi-admin', FLXI_URL . 'assets/js/admin.js', array(), FLXI_VERSION, true );
		wp_localize_script(
			'flxi-admin',
			'FLXI',
			array(
				'rest'  => esc_url_raw( rest_url( 'flxi/v1/' ) ),
				'pdf'   => flxi_pdf_available(),
				'nonce' => wp_create_nonce( 'wp_rest' ),
				'i18n'  => array(
					'sending'   => __( 'Sending…', 'flx-mail' ),
					'sent'      => __( 'Sent', 'flx-mail' ),
					/* translators: %s: adres */
					'sentTo'    => __( 'Sent to %s. Check your inbox (and spam folder).', 'flx-mail' ),
					'failed'    => __( 'Could not send', 'flx-mail' ),
					'testing'   => __( 'Trying…', 'flx-mail' ),
					'ok'        => __( 'Success', 'flx-mail' ),
					'error'     => __( 'Error', 'flx-mail' ),
					/* translators: %s: sayı */
					'recipients' => __( '%s recipients', 'flx-mail' ),
					'noRecipients' => __( 'No recipients', 'flx-mail' ),
					'chooseLogo' => __( 'Choose logo', 'flx-mail' ),
					'use'       => __( 'Use', 'flx-mail' ),
					'confirmSend' => __( 'Start sending?', 'flx-mail' ),
					'checking'  => __( 'Checking…', 'flx-mail' ),
					'msg'       => array(
						'empty'      => __( 'Write the message to see how it will look.', 'flx-mail' ),
						'sampleName' => __( 'Ayşe Yılmaz', 'flx-mail' ),
						/* translators: %s: örnek kişi adı */
						'varNote'    => __( 'Variables are shown filled in for %s; the length changes with each name.', 'flx-mail' ),
						'smsSub'     => __( 'Text message', 'flx-mail' ),
						/* translators: 1: karakter sayısı, 2: karakter sınırı, 3: SMS sayısı */
						'smsStat'    => __( '%1$s / %2$s characters · %3$s SMS', 'flx-mail' ),
						/* translators: 1: SMS sayısı, 2: tek SMS karakter sınırı */
						'smsParts'   => __( 'This message is sent and billed as %1$s SMS. Keep it under %2$s characters for a single SMS.', 'flx-mail' ),
						'smsTooLong' => __( 'Longer than 6 SMS: Netgsm rejects messages over its maximum length (code 20). Shorten the text.', 'flx-mail' ),
						/* translators: 1: alıcı sayısı, 2: kişi başına SMS, 3: toplam SMS */
						'smsCredits' => __( '%1$s recipients × %2$s SMS = %3$s SMS credits.', 'flx-mail' ),
						/* translators: %s: karakterler */
						'smsBad'     => __( 'Not supported in SMS and may arrive as "?" or be dropped: %s', 'flx-mail' ),
						'smsTr'      => __( 'Turkish characters are on: one SMS holds 155 characters, longer messages 146 per part. ç ğ ı ş Ğ İ Ş count as two characters.', 'flx-mail' ),
						'smsAscii'   => __( 'Turkish characters are off: ş, ğ, ı, ç, ö, ü are sent as s, g, i, c, o, u. One SMS holds 160 characters, longer messages 153 per part.', 'flx-mail' ),
						'smsIysOff'  => __( 'Sent as an informational message (no İYS check). For promotional content turn on the İYS filter in the Netgsm connection.', 'flx-mail' ),
						'smsIysOn'   => __( 'Commercial message: Netgsm does not deliver to numbers without İYS consent.', 'flx-mail' ),
						/* translators: 1: karakter sayısı, 2: karakter sınırı */
						'waStat'     => __( '%1$s / %2$s characters', 'flx-mail' ),
						'waTooLong'  => __( 'WhatsApp accepts at most 4,096 characters in one message. Shorten the text.', 'flx-mail' ),
						'waWindow'   => __( 'WhatsApp Cloud API: free text only reaches people who wrote to you in the last 24 hours. Others need an approved template.', 'flx-mail' ),
						'waNotOpen'  => __( 'This WhatsApp account is not connected right now. Connect it under Connections before sending.', 'flx-mail' ),
						'waUnofficial' => __( 'Bulk messages to people who have not saved your number can get the number restricted by WhatsApp. Send to people who expect your message and keep a delay between messages.', 'flx-mail' ),
						'waFormat'   => __( '*bold*, _italic_, ~strikethrough~ and ```monospace``` are shown formatted. Links become clickable.', 'flx-mail' ),
					),
					'copied'    => __( 'Copied', 'flx-mail' ),
					'pdf'       => __( 'Download PDF', 'flx-mail' ),
					'pdfWait'   => __( 'Preparing PDF…', 'flx-mail' ),
					'test'      => array(
						'title'      => __( 'Test', 'flx-mail' ),
						'check'      => __( 'Check connection', 'flx-mail' ),
						'checkHelp'  => __( 'Sends no message; only checks the connection.', 'flx-mail' ),
						'to'         => __( 'Recipient number', 'flx-mail' ),
						'toHelp'     => __( 'With country code, e.g. 905301234567. Messages go to this number.', 'flx-mail' ),
						'scenarios'  => __( 'What to send?', 'flx-mail' ),
						'text'       => __( 'Text', 'flx-mail' ),
						'image'      => __( 'Image', 'flx-mail' ),
						'audio'      => __( 'Voice message', 'flx-mail' ),
						'document'   => __( 'Document (PDF)', 'flx-mail' ),
						'template'   => __( 'Layout', 'flx-mail' ),
						'message'    => __( 'Message text', 'flx-mail' ),
						'caption'    => __( 'Image / document caption', 'flx-mail' ),
						/* translators: %s: site adı */
						'sampleText' => sprintf( __( 'Hello, this is a %s test message. 🌱', 'flx-mail' ), get_bloginfo( 'name' ) ),
						/* translators: %s: site adı */
						'sampleCap'  => sprintf( __( 'Test image · %s', 'flx-mail' ), get_bloginfo( 'name' ) ),
						/* translators: %s: site adı */
						'sampleSms'  => sprintf( __( 'Test SMS · %s', 'flx-mail' ), get_bloginfo( 'name' ) ),
						'preview'    => __( 'Preview', 'flx-mail' ),
						'send'       => __( 'Send', 'flx-mail' ),
						/* translators: %d: mesaj sayısı */
						'sendN'      => __( 'Send %d messages', 'flx-mail' ),
						'needTo'     => __( 'Enter the recipient number first.', 'flx-mail' ),
						'needOne'    => __( 'Pick at least one scenario.', 'flx-mail' ),
						'notOpen'    => __( 'The number is not connected; messages will not go out. Scan the QR with "Connect" first.', 'flx-mail' ),
						'window'     => __( '24-hour rule: if the person has not written to this line in the last 24 hours, text, image, audio and documents will not go out; only approved templates. Send a message to this line from that number first.', 'flx-mail' ),
						'tplPick'    => __( 'Choose a template', 'flx-mail' ),
						'tplLoad'    => __( 'Loading templates…', 'flx-mail' ),
						'tplNone'    => __( 'No approved templates.', 'flx-mail' ),
						/* translators: %d: değişken sırası */
						'tplParam'   => __( 'Variable {{%d}}', 'flx-mail' ),
						'smsNote'    => __( 'SMS is paid; each message is deducted from the balance.', 'flx-mail' ),
						'pdfName'    => 'test-belgesi.pdf',
						'pdfMeta'    => __( '1 page · PDF', 'flx-mail' ),
						'sending'    => __( 'Sending…', 'flx-mail' ),
						'delivered'  => __( 'Sent', 'flx-mail' ),
						/* translators: 1: başarılı, 2: toplam */
						'summary'    => __( '%1$d / %2$d sent.', 'flx-mail' ),
						'checkPhone' => __( 'Check the phone.', 'flx-mail' ),
						'sms'        => __( 'SMS', 'flx-mail' ),
					),
					'samples'   => array(
						'image' => FLXI_URL . 'assets/test/ornek.jpg',
						'audio' => FLXI_URL . 'assets/test/ornek.ogg',
					),
					'prov'      => array(
						'title'       => __( 'Provider settings', 'flx-mail' ),
						'instance'    => __( 'Instance settings', 'flx-mail' ),
						'noSettings'  => __( 'This server does not expose instance settings; they cannot be changed from here.', 'flx-mail' ),
						'notApplied'  => __( 'Not supported by this provider', 'flx-mail' ),
						'rejectCall'  => __( 'Reject calls', 'flx-mail' ),
						'rejectCallH' => __( 'Automatically reject incoming calls.', 'flx-mail' ),
						'msgCall'     => __( 'Message sent when a call is rejected', 'flx-mail' ),
						'groupsIgnore' => __( 'Ignore groups', 'flx-mail' ),
						'groupsIgnoreH' => __( 'Group messages are not sent to the site.', 'flx-mail' ),
						'alwaysOnline' => __( 'Always online', 'flx-mail' ),
						'alwaysOnlineH' => __( 'Keep the number shown as online.', 'flx-mail' ),
						'readMessages' => __( 'Mark messages as read', 'flx-mail' ),
						'readMessagesH' => __( 'Incoming messages are marked read automatically.', 'flx-mail' ),
						'readStatus'  => __( 'View statuses', 'flx-mail' ),
						'readStatusH' => __( 'Mark contacts\' statuses as seen.', 'flx-mail' ),
						'syncFullHistory' => __( 'Sync full history', 'flx-mail' ),
						'syncFullHistoryH' => __( 'Ask WhatsApp for the whole chat history when the number links (applies on the next link).', 'flx-mail' ),
						'webhook'     => __( 'Webhook', 'flx-mail' ),
						'noWebhook'   => __( 'This server does not expose webhook settings.', 'flx-mail' ),
						'enabled'     => __( 'Enabled', 'flx-mail' ),
						'url'         => __( 'URL', 'flx-mail' ),
						'byEvents'    => __( 'Webhook by events', 'flx-mail' ),
						'byEventsH'   => __( 'Add the event name to the end of the URL.', 'flx-mail' ),
						'base64'      => __( 'Media as base64', 'flx-mail' ),
						'base64H'     => __( 'Send media data inside the webhook.', 'flx-mail' ),
						'events'      => __( 'Events', 'flx-mail' ),
						'markAll'     => __( 'Mark all', 'flx-mail' ),
						'unmarkAll'   => __( 'Unmark all', 'flx-mail' ),
						'hookWarn'    => __( 'Flux Chat sets this address itself; changing it or the events can stop incoming messages.', 'flx-mail' ),
						'actions'     => __( 'Actions', 'flx-mail' ),
						'import'      => __( 'Import past chats', 'flx-mail' ),
						'importH'     => __( 'Fetches the latest chats and messages from the server into Flux Chat.', 'flx-mail' ),
						'importNeed'  => __( 'Importing past chats needs Flux Chat.', 'flx-mail' ),
						'importing'   => __( 'Importing… this can take a minute.', 'flx-mail' ),
						'imported'    => __( 'Past chats imported.', 'flx-mail' ),
						'save'        => __( 'Save', 'flx-mail' ),
						'saved'       => __( 'Saved.', 'flx-mail' ),
					),
					'wa'        => array(
						'testing'       => __( 'Testing the server…', 'flx-mail' ),
						/* translators: %d: sunucudaki hesap sayısı */
						'testOk'        => __( 'Server and key work. Accounts on the server: %d.', 'flx-mail' ),
						'open'          => __( 'Connected', 'flx-mail' ),
						'connecting'    => __( 'Waiting for QR', 'flx-mail' ),
						'close'         => __( 'Not connected', 'flx-mail' ),
						'missing'       => __( 'Not on the server', 'flx-mail' ),
						'new'           => __( 'No account yet', 'flx-mail' ),
						'use'           => __( 'Use', 'flx-mail' ),
						'inUse'         => __( 'used by another connection', 'flx-mail' ),
						'current'       => __( 'current', 'flx-mail' ),
						'noAccounts'    => __( 'No accounts on the server yet. Create a new one below.', 'flx-mail' ),
						'unreach'       => __( 'Server unreachable', 'flx-mail' ),
						'unknown'       => __( 'Status unknown', 'flx-mail' ),
						'wait'          => __( 'Please wait…', 'flx-mail' ),
						'scan'          => __( 'Scan the QR with the phone.', 'flx-mail' ),
						'pairHint'      => __( 'Type this code in WhatsApp on the phone.', 'flx-mail' ),
						'done'          => __( 'Connected.', 'flx-mail' ),
						'okDone'        => __( 'OK', 'flx-mail' ),
						'confirmLogout' => __( 'Log the number out? Messages won\'t arrive; reconnecting needs a QR scan.', 'flx-mail' ),
						'version'       => __( 'Version', 'flx-mail' ),
						'store'         => __( 'Data store', 'flx-mail' ),
						'file'          => __( 'File', 'flx-mail' ),
						'lastKa'        => __( 'Last keep-alive', 'flx-mail' ),
						'never'         => __( 'none yet', 'flx-mail' ),
						'voice'         => __( 'Voice message converter', 'flx-mail' ),
						'yes'           => __( 'Yes', 'flx-mail' ),
						'no'            => __( 'None', 'flx-mail' ),
						'publicUrl'     => __( 'Bridge public address', 'flx-mail' ),
						'publicUrlHelp' => __( 'Keep-alive sends requests to this address. E.g. https://example.org', 'flx-mail' ),
						'keepAlive'     => __( 'Keep awake (so Hostinger doesn\'t put the app to sleep)', 'flx-mail' ),
						'db'            => __( 'Database', 'flx-mail' ),
						'dbLocked'      => __( 'The database comes from the bridge\'s environment variables; it can\'t be changed here.', 'flx-mail' ),
						'driver'        => __( 'Store', 'flx-mail' ),
						'host'          => __( 'Server', 'flx-mail' ),
						'dbName'        => __( 'Database name', 'flx-mail' ),
						'dbUser'        => __( 'User', 'flx-mail' ),
						'dbPass'        => __( 'Password', 'flx-mail' ),
						'passKeep'      => __( 'Saved · type to change', 'flx-mail' ),
						'prefix'        => __( 'Table prefix', 'flx-mail' ),
						'dbWarn'        => __( 'The password is only sent to the bridge; it isn\'t stored in WordPress.', 'flx-mail' ),
						'dbSwitch'      => __( 'Changing the store closes the numbers\' connections and they need a new QR scan. Continue?', 'flx-mail' ),
						'dbTest'        => __( 'Test database', 'flx-mail' ),
						'save'          => __( 'Save', 'flx-mail' ),
						'copy'          => __( 'Copy', 'flx-mail' ),
						'quality'       => __( 'Number quality', 'flx-mail' ),
						'qGreen'        => __( 'High', 'flx-mail' ),
						'qYellow'       => __( 'Medium', 'flx-mail' ),
						'qRed'          => __( 'Low', 'flx-mail' ),
						'hookTitle'     => __( 'Webhook (incoming messages)', 'flx-mail' ),
						'hookHelp'      => __( 'Meta for Developers › your app › WhatsApp › Configuration › Webhook: enter the address and verify token below, press "Verify and save", then subscribe to the "messages" field.', 'flx-mail' ),
						'callback'      => __( 'Callback URL', 'flx-mail' ),
						'verifyTok'     => __( 'Verify token', 'flx-mail' ),
						'lastVerify'    => __( 'Meta verification', 'flx-mail' ),
						'lastEvent'     => __( 'Last incoming event', 'flx-mail' ),
						'badSig'        => __( 'Request with a bad signature', 'flx-mail' ),
						'noSecretHit'   => __( 'Rejected (App Secret missing)', 'flx-mail' ),
						'openChats'     => __( 'Open 24-hour windows', 'flx-mail' ),
						'noSecret'      => __( 'App Secret not entered: incoming webhooks are rejected until it is entered. Add it under Edit.', 'flx-mail' ),
						'templates'     => __( 'Approved templates', 'flx-mail' ),
						'needWaba'      => __( 'WABA ID is required for templates.', 'flx-mail' ),
						'noTpl'         => __( 'No templates. Add them in WhatsApp Manager › Message templates.', 'flx-mail' ),
					),
				),
			)
		);
	}
);

/** Sayfa başlığı + sekme çubuğu. */
function flxi_page_head( $title, $sub = '', $tabs_on = true ) {
	if ( flxi_is_island() ) {
		flxi_notices(); // 1.24.0: the screen draws the header and tabs around the island.
		return;
	}
	$page  = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : 'flxi'; // phpcs:ignore
	$tabs  = array(
		'flxi'             => __( 'Emails', 'flx-mail' ),
		'flxi-gonder'      => __( 'Send', 'flx-mail' ),
		'flxi-kuyruk'      => __( 'Queue', 'flx-mail' ),
		'flxi-kayitlar'    => __( 'Log', 'flx-mail' ),
		'flxi-kara-liste'  => __( 'Blocklist', 'flx-mail' ),
		'flxi-baglantilar' => __( 'Connections', 'flx-mail' ),
		'flxi-ayarlar'     => __( 'Settings', 'flx-mail' ),
		'flxi-sistem'      => __( 'System check', 'flx-mail' ),
	);
	if ( flxi_system_moved() ) {
		unset( $tabs['flxi-sistem'] );
	}
	echo '<div class="wrap flxi-wrap"><div class="flxi-head"><div class="flxi-head__title"><img class="flxi-logo" src="' . esc_url( FLXI_URL . 'assets/icon.svg' ) . '" alt="" width="42" height="42"><div><h1>' . esc_html( $title ) . '</h1>';
	if ( $sub ) {
		echo '<p class="flxi-head__sub">' . wp_kses_post( $sub ) . '</p>';
	}
	echo '</div></div>';
	if ( $tabs_on ) {
		echo '<nav class="flxi-tabs" aria-label="' . esc_attr__( 'Communication', 'flx-mail' ) . '">';
		foreach ( $tabs as $slug => $label ) {
			printf( '<a href="%s" class="flxi-tab%s"%s>%s</a>', esc_url( flxi_admin_url( $slug ) ), $slug === $page ? ' is-active' : '', $slug === $page ? ' aria-current="page"' : '', esc_html( $label ) );
		}
		echo '</nav>';
	}
	echo '</div>';
	flxi_notices();
}

function flxi_page_foot() {
	if ( flxi_is_island() ) {
		return;
	}
	echo '</div>';
}

/** İşlem sonrası bildirim (flxi_msg / flxi_err sorgu parametresi). */
function flxi_notices() {
	// phpcs:disable WordPress.Security.NonceVerification
	if ( ! empty( $_GET['flxi_msg'] ) ) {
		echo '<div class="notice notice-success is-dismissible flxi-notice"><p>' . esc_html( sanitize_text_field( wp_unslash( $_GET['flxi_msg'] ) ) ) . '</p></div>';
	}
	if ( ! empty( $_GET['flxi_err'] ) ) {
		echo '<div class="notice notice-error is-dismissible flxi-notice"><p>' . esc_html( sanitize_text_field( wp_unslash( $_GET['flxi_err'] ) ) ) . '</p></div>';
	}
	// phpcs:enable
}

function flxi_redirect( $url, $msg = '', $err = '' ) {
	$args = array();
	if ( $msg ) {
		$args['flxi_msg'] = rawurlencode( $msg );
	}
	if ( $err ) {
		$args['flxi_err'] = rawurlencode( $err );
	}
	wp_safe_redirect( add_query_arg( $args, $url ) );
	exit;
}

function flxi_check( $action ) {
	if ( ! flxi_can_manage() ) {
		wp_die( esc_html__( 'You do not have permission.', 'flx-mail' ), '', array( 'response' => 403 ) );
	}
	check_admin_referer( $action );
}

function flxi_back( $default ) {
	$ref = wp_get_referer();
	$ref = $ref ? remove_query_arg( array( 'flxi_msg', 'flxi_err' ), $ref ) : $default;
	return $ref;
}

/** Açık/kapalı anahtarı (checkbox). */
function flxi_switch( $name, $on, $label = '', $attrs = '' ) {
	return '<label class="flxi-switch"><input type="checkbox" name="' . esc_attr( $name ) . '" value="1"' . checked( (bool) $on, true, false ) . ' ' . $attrs . '><span class="flxi-switch__track" aria-hidden="true"></span>' . ( $label ? '<span class="flxi-switch__label">' . esc_html( $label ) . '</span>' : '' ) . '</label>';
}

function flxi_badge( $text, $kind = '' ) {
	return '<span class="flxi-badge' . ( $kind ? ' flxi-badge--' . esc_attr( $kind ) : '' ) . '">' . esc_html( $text ) . '</span>';
}

function flxi_sender_label( $sender ) {
	return 'noreply' === $sender ? flxi_setting( 'noreply_email' ) : flxi_setting( 'from_email' );
}

/** Renkli menü ikonu (WordPress menü ikonlarını tek renge boyadığı için CSS ile). */
add_action(
	'admin_head',
	function () {
		echo '<style>#toplevel_page_flxi .wp-menu-image{background:url(' . esc_url( FLXI_URL . 'assets/icon.svg' ) . ') center/20px 20px no-repeat}</style>';
	}
);
