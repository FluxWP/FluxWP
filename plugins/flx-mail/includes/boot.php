<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app-manifest.php ---------- */

add_action(
	'plugins_loaded',
	function () {
		if ( ! defined( 'FLXAPP_VERSION' ) ) {
			return;
		}
		add_filter( 'flxapp_manifest', 'flxi_app_manifest', 10, 2 );
	},
	20
);

/**
 * @param array   $m
 * @param WP_User $user
 */
function flxi_app_manifest( $m, $user ) {
	unset( $user );
	$m['flxi'] = flxi_app_manifest_def();
	return $m;
}

/* ---------- includes/campaigns.php ---------- */

FLX_Background_Pool::register( 'flxi_run_queue', 'flx-mail' );
function flxi_unsubscribed() {
	$l = get_option( 'flxi_unsubscribed', array() );
	return is_array( $l ) ? $l : array();
}

add_action(
	'init',
	function () {
		// Links in emails sent before the FluxWP rename use yti_unsub and the old key.
		$legacy = empty( $_GET['flxi_unsub'] ) && ! empty( $_GET['yti_unsub'] ); // phpcs:ignore
		$param  = $legacy ? 'yti_unsub' : 'flxi_unsub';
		if ( empty( $_GET[ $param ] ) || empty( $_GET['k'] ) ) { // phpcs:ignore
			return;
		}
		$email = strtolower( (string) base64_decode( strtr( sanitize_text_field( wp_unslash( $_GET[ $param ] ) ), '-_', '+/' ) ) ); // phpcs:ignore
		$key   = sanitize_text_field( wp_unslash( $_GET['k'] ) ); // phpcs:ignore
		$want  = $legacy ? substr( hash_hmac( 'sha256', $email, wp_salt( 'auth' ) . 'yti-unsub' ), 0, 20 ) : flxi_unsubscribe_token( $email );
		if ( ! is_email( $email ) || ! hash_equals( $want, $key ) ) {
			wp_die( esc_html__( 'The link is invalid.', 'flx-mail' ), '', array( 'response' => 400 ) );
		}
		$post = 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ); // phpcs:ignore
		if ( $post ) {
			flxi_unsubscribe( $email, 'link' );
			// Tek tıkla çıkma (RFC 8058): e-posta istemcisi gövdesiz yanıt bekler.
			if ( isset( $_POST['List-Unsubscribe'] ) ) { // phpcs:ignore
				status_header( 200 );
				exit;
			}
			wp_die( '<h1>' . esc_html__( 'You have been unsubscribed', 'flx-mail' ) . '</h1><p>' . esc_html( sprintf( /* translators: %s: e-posta */ __( 'We will no longer send bulk emails to %s. Transactional emails such as donation and certificate emails will continue to be sent.', 'flx-mail' ), $email ) ) . '</p>', esc_html__( 'You have been unsubscribed', 'flx-mail' ), array( 'response' => 200 ) );
		}
		$form = '<h1>' . esc_html__( 'Do you want to unsubscribe from bulk emails?', 'flx-mail' ) . '</h1><p>' . esc_html( $email ) . '</p><form method="post"><button type="submit" class="button button-primary" style="padding:10px 20px;font-size:15px">' . esc_html__( 'Yes, unsubscribe me', 'flx-mail' ) . '</button></form>';
		wp_die( $form, esc_html__( 'Unsubscribe', 'flx-mail' ), array( 'response' => 200 ) ); // phpcs:ignore
	}
);

/* ---------- includes/subscribers.php ---------- */

add_action(
	'init',
	static function () {
		if ( ! empty( $_GET['flxi_confirm'] ) && is_string( $_GET['flxi_confirm'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			flxi_newsletter_page( sanitize_text_field( wp_unslash( $_GET['flxi_confirm'] ) ), isset( $_GET['l'] ) && is_string( $_GET['l'] ) ? sanitize_key( $_GET['l'] ) : '' ); // phpcs:ignore WordPress.Security.NonceVerification
		}
	}
);
add_action(
	'flx_person_updated',
	static function ( $id, $changes ) {
		if ( is_array( $changes ) && isset( $changes['consent_email'] ) && ! (int) $changes['consent_email'] ) {
			flxi_newsletter_person_changed( (int) $id );
		}
	},
	10,
	2
);

/* ---------- includes/core-emails.php ---------- */

$GLOBALS['flxi_comment_built'] = array();
foreach ( array( 'notification' => 'core/comment_author', 'moderation' => 'core/comment_moderation' ) as $flxi_kind => $flxi_key ) {
	add_filter(
		'comment_' . $flxi_kind . '_text',
		function ( $text, $comment_id ) use ( $flxi_key ) {
			$built                                      = flxi_build_template( $flxi_key, flxi_comment_vars( $comment_id ) );
			$GLOBALS['flxi_comment_built'][ $flxi_key ] = $built;
			return $built['html'];
		},
		20,
		2
	);
	add_filter(
		'comment_' . $flxi_kind . '_subject',
		function ( $subject ) use ( $flxi_key ) {
			return isset( $GLOBALS['flxi_comment_built'][ $flxi_key ] ) ? $GLOBALS['flxi_comment_built'][ $flxi_key ]['subject'] : $subject;
		},
		20
	);
	add_filter(
		'comment_' . $flxi_kind . '_headers',
		function ( $headers ) use ( $flxi_key ) {
			if ( ! isset( $GLOBALS['flxi_comment_built'][ $flxi_key ] ) ) {
				return $headers;
			}
			unset( $GLOBALS['flxi_comment_built'][ $flxi_key ] );
			$lines   = flxi_header_remove( flxi_header_lines( $headers ), 'Content-Type' );
			$lines[] = 'Content-Type: text/html; charset=UTF-8';
			$lines[] = 'X-FLXI-Template: ' . $flxi_key;
			$lines[] = 'X-FLXI-Rendered: 1';
			return implode( "\n", $lines ) . "\n";
		},
		20
	);
}

unset( $flxi_kind, $flxi_key );

/* ---------- includes/mailbox/sync.php ---------- */

/** Posta kutusu açık ve bağlantı bilgisi var mı? */
function flxi_mailbox_enabled() {
	$c = flxi_imap_creds();
	return (bool) flxi_setting( 'mailbox_enabled' ) && '' !== $c['host'] && '' !== $c['user'] && '' !== $c['pass'];
}

/** IMAP bağlantı bilgisi: boş alanlar SMTP (bilgi@) hesabından gelir. Şifre yalnız sunucuda kullanılır. */
function flxi_imap_creds() {
	$s    = flxi_settings();
	$user = trim( (string) $s['imap_user'] );
	$pass = defined( 'FLXI_IMAP_PASS' ) ? (string) FLXI_IMAP_PASS : flxi_decrypt( $s['imap_pass'] );
	if ( '' === $user ) {
		$user = trim( (string) $s['smtp_user'] );
	}
	if ( '' === $pass ) {
		$pass = flxi_smtp_password( false );
	}
	return array(
		'host'   => trim( (string) $s['imap_host'] ),
		'port'   => (int) $s['imap_port'] ? (int) $s['imap_port'] : 993,
		'secure' => (string) $s['imap_secure'],
		'user'   => $user,
		'pass'   => $pass,
	);
}

add_filter(
	'cron_schedules',
	function ( $s ) {
		$s['flxi_mailbox'] = array(
			'interval' => 5 * MINUTE_IN_SECONDS,
			'display'  => 'Flux Mail posta kutusu',
		);
		return $s;
	}
);

add_action(
	'init',
	function () {
		$on = flxi_mailbox_enabled();
		$at = wp_next_scheduled( 'flxi_mailbox_sync' );
		if ( $on && ! $at ) {
			wp_schedule_event( time() + 60, 'flxi_mailbox', 'flxi_mailbox_sync' );
		} elseif ( ! $on && $at ) {
			wp_clear_scheduled_hook( 'flxi_mailbox_sync' );
		}
	}
);

/* ---------- includes/mailer.php ---------- */

/** Gönderilmekte olan e-postanın bağlamı (wp_mail_from, phpmailer_init vb. için). */
$GLOBALS['flxi_current'] = null;
/** E-posta istemcileri emojiyi kendisi gösterir; WordPress'in emojiyi s.w.org görseline çevirmesi gereksiz (engelli görsellerde boş kutu çıkar). */
add_action(
	'init',
	function () {
		if ( apply_filters( 'flxi_native_emoji', true ) ) {
			remove_filter( 'wp_mail', 'wp_staticize_emoji_for_email' );
		}
	}
);

/* ---------- includes/netgsm-jobs.php ---------- */

FLX_Background_Pool::register( 'flxi_netgsm_poll', 'flx-mail' );
/** Re-arm durable reports after reactivation or a missing cron event. */
function flxi_netgsm_resume() {
	if ( wp_next_scheduled( 'flxi_netgsm_poll' ) ) { return; }
	$active = get_option( 'flxi_netgsm_active', array() );
	if ( $active ) { flx_background_schedule( 'flxi_netgsm_poll', array(), max( 1, min( $active ) - time() ) ); }
}

add_action( 'init', 'flxi_netgsm_resume', 99 );

/* ---------- includes/social-login.php ---------- */

/** Nextend Social Login: Google OAuth tamamlanıp kullanıcı bağlandığında/oluşturulduğunda tetiklenir. */
foreach ( array( 'nsl_google_register_new_user', 'nsl_google_login' ) as $flxi_nsl_hook ) {
	add_action(
		$flxi_nsl_hook,
		function ( $user_id ) {
			flxi_maybe_mark_social_user( $user_id, true );
		}
	);
}

unset( $flxi_nsl_hook );

/* ---------- includes/wa-sync.php ---------- */

add_action(
	'admin_init',
	function () {
		if ( ! wp_next_scheduled( 'flxi_wa_sync' ) ) {
			wp_schedule_event( time() + 300, 'hourly', 'flxi_wa_sync' );
		}
	}
);
