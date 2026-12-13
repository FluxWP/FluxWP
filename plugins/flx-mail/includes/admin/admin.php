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
			wp_enqueue_style( 'flxi-mailbox-reui', FLXI_URL . 'assets/css/mailbox-reui.css', array( 'flxi-admin' ), FLXI_VERSION );
			wp_enqueue_style( 'flxi-mailbox', FLXI_URL . 'assets/css/mailbox.css', array( 'flxi-mailbox-reui' ), FLXI_VERSION );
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
