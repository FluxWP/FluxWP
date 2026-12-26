<?php
/**
 * Newsletter subscribers with double opt-in.
 *
 * A package (a preset, a form plugin) describes its forms with the `flxi_newsletter_forms` filter and draws them in its
 * own design; Flux Mail keeps the subscriber, the consent text the person saw and its version, sends the confirmation
 * e-mail and offers the confirmed addresses on the Send screen, one list per language. Without a form nothing is public.
 *
 * Steps: form → `pending` → e-mail with a link → the page asks, a button confirms (mail scanners open links, so opening
 * one never confirms) → `active` → welcome e-mail. A sign-up that is not confirmed is deleted after 7 days.
 *
 * @flx-lazy admin_post_flxi_subscribe, admin_post_nopriv_flxi_subscribe, flxi_daily, flxi_email_types, flxi_recipient_sources, flxi_recipients_from_source, flxi_email_unsubscribed, wp_privacy_personal_data_exporters, wp_privacy_personal_data_erasers
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/api.php';
require_once __DIR__ . '/optout.php';

/** How long a confirmation link works and an unconfirmed sign-up is kept. */
const FLXI_CONFIRM_DAYS = 7;

/**
 * Forms described by other packages.
 *
 * @return array<string,array{label:string,version:string,langs:array<string,array<string,string>>}> Key => form.
 */
function flxi_newsletter_forms__lazy() {
	/**
	 * key => [ label, version (of the consent text), langs => [ lang => [ consent (the text next to the box), title (name of
	 * the newsletter), locale, confirm, welcome (template keys; empty: the templates of Flux Mail) ] ] ].
	 */
	$out = array();
	foreach ( (array) apply_filters( 'flxi_newsletter_forms', array() ) as $key => $form ) {
		$langs = array();
		foreach ( (array) ( $form['langs'] ?? array() ) as $lang => $l ) {
			$consent = trim( wp_strip_all_tags( (string) ( $l['consent'] ?? '' ) ) );
			if ( '' !== $consent ) { // Without a consent text there is nothing the person could agree to.
				$langs[ sanitize_key( $lang ) ] = array(
					'consent' => $consent,
					'title'   => (string) ( $l['title'] ?? '' ),
					'locale'  => (string) ( $l['locale'] ?? '' ),
					'confirm' => (string) ( $l['confirm'] ?? '' ),
					'welcome' => (string) ( $l['welcome'] ?? '' ),
				);
			}
		}
		if ( $langs ) {
			$out[ sanitize_key( $key ) ] = array(
				'label'   => (string) ( $form['label'] ?? $key ),
				'version' => mb_substr( (string) ( $form['version'] ?? '' ), 0, 40 ),
				'langs'   => $langs,
			);
		}
	}
	return $out;
}

/** The record of an address, or null. */
function flxi_subscriber__lazy( $email ) {
	global $wpdb;
	$row = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . flxi_table( 'subscribers' ) . ' WHERE email = %s', strtolower( trim( (string) $email ) ) ), ARRAY_A ); // phpcs:ignore WordPress.DB
	return $row ? $row : null;
}

/** Runs $do in the language of the subscriber. */
function flxi_in_locale( $locale, callable $do ) {
	$on = '' !== $locale && determine_locale() !== $locale && switch_to_locale( $locale );
	try {
		return $do();
	} finally {
		if ( $on ) {
			restore_previous_locale();
		}
	}
}

/**
 * Starts a subscription: keeps the consent and sends the confirmation e-mail. Call it only for a box the person ticked.
 *
 * @param array $args form (key of flxi_newsletter_forms), lang, email, name, consent (the box was ticked).
 * @return string pending (e-mail sent), active (subscribed already), waiting (an e-mail was sent a moment ago or too many
 *                were sent), bad (address), consent (box not ticked), form (unknown form or language), failed (not sent).
 *                Show the visitor the same text for pending, active and waiting, or the form tells who is subscribed.
 */
function flxi_subscribe__lazy( array $args ) {
	global $wpdb;
	$key   = sanitize_key( $args['form'] ?? '' );
	$lang  = sanitize_key( $args['lang'] ?? '' );
	$form  = flxi_newsletter_forms()[ $key ] ?? null;
	$text  = $form['langs'][ $lang ] ?? null;
	$email = strtolower( trim( (string) ( $args['email'] ?? '' ) ) );
	if ( ! $form || ! $text ) {
		return 'form';
	}
	if ( ! is_email( $email ) || strlen( $email ) > 190 ) {
		return 'bad';
	}
	if ( empty( $args['consent'] ) ) {
		return 'consent';
	}
	$t   = flxi_table( 'subscribers' );
	$old = flxi_subscriber( $email );
	if ( $old && 'active' === $old['status'] && ! in_array( $email, flxi_unsubscribed(), true ) ) {
		return 'active';
	}
	if ( $old && 'pending' === $old['status'] && $old['created_at'] > gmdate( 'Y-m-d H:i:s', time() - 15 * MINUTE_IN_SECONDS ) ) {
		return 'waiting';
	}
	// The form must not be a way to fill a stranger's mailbox.
	if ( flxi_contact_blocked( '', $email, 'email' ) ) {
		return 'waiting';
	}
	if ( ! flx_rate_limit( 'flxi-newsletter-to|' . md5( $email ), 3, DAY_IN_SECONDS ) ) {
		return $old ? 'waiting' : 'failed'; // Without a record nothing has reached them: do not send them to their inbox.
	}
	$token = wp_generate_password( 40, false );
	$name  = mb_substr( trim( sanitize_text_field( (string) ( $args['name'] ?? '' ) ) ), 0, 100 );
	$row   = array(
		'email'           => $email,
		'name'            => '' !== $name || ! $old ? $name : $old['name'],
		'lang'            => $lang,
		'status'          => 'pending',
		'source'          => mb_substr( $key, 0, 40 ),
		'consent_text'    => $text['consent'],
		'consent_version' => $form['version'],
		'token_hash'      => hash( 'sha256', $token ),
		'created_at'      => flxi_now(),
	);
	if ( $old ) {
		$wpdb->update( $t, $row, array( 'id' => $old['id'] ) ); // phpcs:ignore WordPress.DB
	} else {
		$quiet = $wpdb->suppress_errors(); // Two clicks at once: the address is unique, the second one waits.
		$saved = $wpdb->insert( $t, $row ); // phpcs:ignore WordPress.DB
		$wpdb->suppress_errors( $quiet );
		if ( ! $saved ) {
			return flxi_subscriber( $email ) ? 'waiting' : 'failed';
		}
	}
	$link = add_query_arg( array( 'flxi_confirm' => $token, 'l' => $lang ), home_url( '/' ) );
	$ok   = flxi_newsletter_mail( 'confirm', $row, $text, array( 'onay_link' => $link ) );
	if ( ! $ok ) { // Back to how it was, so that the next try sends again.
		if ( $old ) {
			$wpdb->update( $t, $old, array( 'id' => $old['id'] ) ); // phpcs:ignore WordPress.DB
		} else {
			$wpdb->delete( $t, array( 'email' => $email ) ); // phpcs:ignore WordPress.DB
		}
		return 'failed';
	}
	do_action( 'flxi_newsletter_pending', $email, $row );
	return 'pending';
}

/** Sends the confirmation or the welcome e-mail. The welcome e-mail has the unsubscribe link, the confirmation needs none. */
function flxi_newsletter_mail( $kind, array $row, array $text, array $vars = array() ) {
	$title = '' !== $text['title'] ? $text['title'] : flxi_brand()['org'];
	$name  = trim( (string) $row['name'] );
	$args  = array(
		'to'       => $row['email'],
		'template' => '' !== $text[ $kind ] ? $text[ $kind ] : 'flx-mail/newsletter-' . $kind,
		'vars'     => $vars + array(
			'ad'     => '' !== $name ? preg_split( '/\s+/u', $name )[0] : '',
			'bulten' => $title,
		),
		'lang'     => $row['lang'],
	);
	if ( 'welcome' === $kind ) {
		$args['unsubscribe_url'] = flxi_unsubscribe_url( $row['email'] );
		$args['headers']         = flxi_unsubscribe_headers( $row['email'] );
	}
	return flxi_in_locale( $text['locale'], static fn() => (bool) flxi_send_email( $args ) );
}

/**
 * Looks at a confirmation link and, with $confirm, completes the subscription.
 *
 * @return array{state:string,row:?array<string,mixed>} state: ask, done, expired.
 */
function flxi_newsletter_confirm( $token, $confirm ) {
	global $wpdb;
	$t   = flxi_table( 'subscribers' );
	$row = preg_match( '/^[A-Za-z0-9]{40}$/', (string) $token ) ? $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $t WHERE token_hash = %s", hash( 'sha256', (string) $token ) ), ARRAY_A ) : null; // phpcs:ignore WordPress.DB
	if ( $row && 'active' === $row['status'] ) {
		return array( 'state' => 'done', 'row' => $row );
	}
	if ( ! $row || 'pending' !== $row['status'] || $row['created_at'] < gmdate( 'Y-m-d H:i:s', time() - FLXI_CONFIRM_DAYS * DAY_IN_SECONDS ) ) {
		return array( 'state' => 'expired', 'row' => null );
	}
	if ( ! $confirm ) {
		return array( 'state' => 'ask', 'row' => $row );
	}
	$now = flxi_now();
	// Only the request that changes the row goes on: two clicks send one welcome e-mail.
	$won = $wpdb->query( $wpdb->prepare( "UPDATE $t SET status = 'active', confirmed_at = %s, unsubscribed_at = NULL WHERE id = %d AND status = 'pending'", $now, $row['id'] ) ); // phpcs:ignore WordPress.DB
	$row = array_merge( $row, array( 'status' => 'active', 'confirmed_at' => $now, 'unsubscribed_at' => null ) );
	if ( 1 === (int) $won ) {
		flxi_resubscribe( $row['email'], 'newsletter' );
		if ( function_exists( 'flx_person_ensure' ) ) {
			flx_person_ensure( array( 'email' => $row['email'], 'name' => $row['name'], 'consent_email' => 1, 'source' => 'newsletter' ) );
		}
		$text = flxi_newsletter_forms()[ $row['source'] ]['langs'][ $row['lang'] ] ?? null;
		if ( $text ) {
			flxi_newsletter_mail( 'welcome', $row, $text );
		}
		do_action( 'flxi_newsletter_confirmed', $row['email'], $row );
	}
	return array( 'state' => 'done', 'row' => $row );
}

/** The page behind the link in the confirmation e-mail (includes/boot.php calls it). */
function flxi_newsletter_page__lazy( $token, $lang ) {
	$res    = flxi_newsletter_confirm( $token, 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) );
	$lang   = $res['row'] ? $res['row']['lang'] : sanitize_key( $lang );
	$forms  = flxi_newsletter_forms();
	$form   = $res['row'] && isset( $forms[ $res['row']['source'] ] ) ? $forms[ $res['row']['source'] ] : reset( $forms );
	$text   = $form['langs'][ $lang ] ?? array();
	$name   = ! empty( $text['title'] ) ? $text['title'] : flxi_brand()['org'];
	$locale = $text['locale'] ?? '';
	flxi_in_locale(
		$locale,
		static function () use ( $res, $name ) {
			$args = array( 'response' => 'expired' === $res['state'] ? 410 : 200 );
			if ( 'ask' === $res['state'] ) {
				/* translators: %s: name of the newsletter (the organisation) */
				$title = sprintf( __( 'Do you want to confirm your subscription to the %s newsletter?', 'flx-mail' ), $name );
				$html  = '<h1>' . esc_html( $title ) . '</h1><p>' . esc_html( $res['row']['email'] ) . '</p><form method="post"><button type="submit" class="button button-primary" style="padding:10px 20px;font-size:15px">' . esc_html__( 'Yes, confirm', 'flx-mail' ) . '</button></form>';
			} else {
				$title = 'done' === $res['state'] ? __( 'You are subscribed. Thank you.', 'flx-mail' ) : __( 'This link has expired. You can fill in the form again.', 'flx-mail' );
				$html  = '<h1>' . esc_html( $title ) . '</h1>';
				$args += array( 'link_url' => home_url( '/' ), 'link_text' => $name );
			}
			header( 'Referrer-Policy: no-referrer' ); // The address of this page holds the key.
			wp_die( $html, esc_html( $title ), $args ); // phpcs:ignore WordPress.Security.EscapeOutput
		}
	);
}

/* ---------- Form ---------- */

/** Hidden fields of a form. The package draws the visible ones: email, name (optional) and the box consent=1. */
function flxi_newsletter_fields__lazy( $form, $lang ) {
	return '<input type="hidden" name="action" value="flxi_subscribe"><input type="hidden" name="form" value="' . esc_attr( $form ) . '"><input type="hidden" name="lang" value="' . esc_attr( $lang ) . '">'
		. '<span style="position:absolute;left:-9999px" aria-hidden="true"><input type="text" name="website" value="" tabindex="-1" autocomplete="off"></span>';
}

/**
 * Result of a form after it was sent, for the page the visitor came back to.
 *
 * @return string '' (not sent), sent, bad, consent, limit, failed.
 */
function flxi_newsletter_result__lazy( $form ) {
	// phpcs:disable WordPress.Security.NonceVerification.Recommended
	$code = isset( $_GET['flxi_news'] ) ? sanitize_key( wp_unslash( $_GET['flxi_news'] ) ) : '';
	$from = isset( $_GET['flxi_form'] ) ? sanitize_key( wp_unslash( $_GET['flxi_form'] ) ) : '';
	// phpcs:enable
	return $from === $form && in_array( $code, array( 'sent', 'bad', 'consent', 'limit', 'failed' ), true ) ? $code : '';
}

/** Handles a form. No nonce: pages come from a cache, and nothing happens without the e-mail being confirmed. */
function flxi_newsletter_submit() {
	// phpcs:disable WordPress.Security.NonceVerification.Missing
	$in = static fn( string $k ): string => isset( $_POST[ $k ] ) && is_scalar( $_POST[ $k ] ) ? sanitize_text_field( wp_unslash( (string) $_POST[ $k ] ) ) : '';
	// phpcs:enable
	$form = sanitize_key( $in( 'form' ) );
	if ( '' !== $in( 'website' ) ) {
		$code = 'sent'; // A bot filled the hidden field.
	} elseif ( ! is_email( $in( 'email' ) ) ) {
		$code = 'bad';
	} elseif ( '1' !== $in( 'consent' ) ) {
		$code = 'consent';
	} elseif ( ! flx_rate_limit( 'flxi-newsletter|' . flx_client_ip(), 5, HOUR_IN_SECONDS ) ) {
		$code = 'limit';
	} else {
		$res  = flxi_subscribe( array( 'form' => $form, 'lang' => $in( 'lang' ), 'email' => $in( 'email' ), 'name' => $in( 'name' ), 'consent' => true ) );
		$code = in_array( $res, array( 'pending', 'active', 'waiting' ), true ) ? 'sent' : ( 'bad' === $res ? 'bad' : 'failed' );
	}
	$back = wp_get_referer();
	$back = remove_query_arg( array( 'flxi_news', 'flxi_form' ), $back ? $back : home_url( '/' ) );
	nocache_headers();
	wp_safe_redirect( add_query_arg( array( 'flxi_news' => $code, 'flxi_form' => $form ), $back ) . '#flxi-newsletter-' . $form, 303 );
	exit;
}
add_action( 'admin_post_flxi_subscribe', 'flxi_newsletter_submit' );
add_action( 'admin_post_nopriv_flxi_subscribe', 'flxi_newsletter_submit' );

/* ---------- Permission ---------- */

/** Unsubscribed by a link, by another package or by hand: the record says so. */
add_action(
	'flxi_email_unsubscribed',
	static function ( $email ) {
		global $wpdb;
		$wpdb->query( $wpdb->prepare( 'UPDATE ' . flxi_table( 'subscribers' ) . " SET status = 'unsubscribed', unsubscribed_at = %s, token_hash = '' WHERE email = %s AND status <> 'unsubscribed'", flxi_now(), strtolower( (string) $email ) ) ); // phpcs:ignore WordPress.DB
	}
);

/** The e-mail permission of the shared person was switched off (Flux CRM): the subscription ends too. */
function flxi_newsletter_person_changed__lazy( $person_id ) {
	$p   = function_exists( 'flx_person_get' ) ? flx_person_get( (int) $person_id ) : null;
	$row = $p && '' !== (string) $p['email'] && ! (int) $p['consent_email'] ? flxi_subscriber( $p['email'] ) : null;
	if ( $row && 'active' === $row['status'] ) {
		flxi_unsubscribe( $row['email'], 'flx-crm' );
	}
}

/* ---------- Send screen ---------- */

/** Number of confirmed subscribers per language. */
function flxi_newsletter_counts() {
	global $wpdb;
	$rows = $wpdb->get_results( 'SELECT lang, COUNT(*) AS n FROM ' . flxi_table( 'subscribers' ) . " WHERE status = 'active' GROUP BY lang ORDER BY lang", ARRAY_A ); // phpcs:ignore WordPress.DB
	return array_map( 'intval', array_column( (array) $rows, 'n', 'lang' ) );
}

add_filter(
	'flxi_recipient_sources',
	static function ( $out ) {
		$n = flxi_newsletter_counts();
		foreach ( flxi_newsletter_forms() as $form ) {
			$n += array_fill_keys( array_keys( $form['langs'] ), 0 );
		}
		foreach ( $n as $lang => $count ) {
			/* translators: 1: language code, 2: number of people */
			$out[ 'newsletter:' . $lang ] = sprintf( __( 'Newsletter subscribers, %1$s (%2$s)', 'flx-mail' ), strtoupper( (string) $lang ), number_format_i18n( $count ) );
		}
		return $out;
	}
);

add_filter(
	'flxi_recipients_from_source',
	static function ( $list, $source, $channel ) {
		if ( 'email' !== $channel || 0 !== strpos( (string) $source, 'newsletter:' ) ) { // They agreed to e-mails only.
			return $list;
		}
		global $wpdb;
		$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT name, email FROM ' . flxi_table( 'subscribers' ) . " WHERE status = 'active' AND lang = %s ORDER BY id", substr( (string) $source, 11 ) ), ARRAY_A ); // phpcs:ignore WordPress.DB
		return array_merge( (array) $list, (array) $rows );
	},
	10,
	3
);

/* ---------- Templates ---------- */

add_filter(
	'flxi_email_types',
	static function ( $types ) {
		if ( ! flxi_newsletter_forms() ) {
			return $types;
		}
		$base = array(
			'group'     => __( 'Newsletter', 'flx-mail' ),
			'recipient' => 'user',
			'vars'      => array(
				'ad'     => __( 'Person\'s name', 'flx-mail' ),
				'bulten' => __( 'Name of the newsletter', 'flx-mail' ),
			),
			'sample'    => array( 'ad' => 'Ayşe', 'bulten' => flxi_brand()['org'], 'onay_link' => home_url( '/' ) ),
		);
		$types['flx-mail/newsletter-confirm'] = array(
			'label'       => __( 'Newsletter: confirm the address', 'flx-mail' ),
			'description' => __( 'Sent when someone fills in a newsletter form. The subscription starts when they press the button.', 'flx-mail' ),
			'can_disable' => false, // Nobody could subscribe.
			'vars'        => $base['vars'] + array( 'onay_link' => __( 'Confirmation link', 'flx-mail' ) ),
			'defaults'    => array(
				'subject'     => __( 'Confirm your subscription', 'flx-mail' ),
				'heading'     => __( 'Confirm your subscription', 'flx-mail' ),
				'body'        => '<p>' . __( 'Hello {ad},', 'flx-mail' ) . '</p><p>' . __( 'We received a request to subscribe this address to the {bulten} newsletter. Press the button below to finish signing up. The link works for 7 days.', 'flx-mail' ) . '</p><p>' . __( 'If you did not ask for this, you do not need to do anything. Unconfirmed sign-ups are deleted.', 'flx-mail' ) . '</p>',
				'button_text' => __( 'Confirm my subscription', 'flx-mail' ),
				'button_url'  => '{onay_link}',
			),
		) + $base;
		$types['flx-mail/newsletter-welcome'] = array(
			'label'       => __( 'Newsletter: welcome', 'flx-mail' ),
			'description' => __( 'Sent once, after the address is confirmed.', 'flx-mail' ),
			'defaults'    => array(
				'subject' => __( 'You are subscribed', 'flx-mail' ),
				'heading' => __( 'Welcome', 'flx-mail' ),
				'body'    => '<p>' . __( 'Hello {ad},', 'flx-mail' ) . '</p><p>' . __( 'Thank you for subscribing to the {bulten} newsletter.', 'flx-mail' ) . '</p>',
			),
		) + $base;
		return $types;
	}
);

/* ---------- Upkeep and personal data ---------- */

add_action(
	'flxi_daily',
	static function () {
		global $wpdb;
		$t   = flxi_table( 'subscribers' );
		$cut = gmdate( 'Y-m-d H:i:s', time() - FLXI_CONFIRM_DAYS * DAY_IN_SECONDS );
		// Somebody who had unsubscribed and did not confirm the new sign-up stays unsubscribed.
		$wpdb->query( $wpdb->prepare( "UPDATE $t SET status = 'unsubscribed', token_hash = '' WHERE status = 'pending' AND unsubscribed_at IS NOT NULL AND created_at < %s", $cut ) ); // phpcs:ignore WordPress.DB
		$wpdb->query( $wpdb->prepare( "DELETE FROM $t WHERE status = 'pending' AND created_at < %s", $cut ) ); // phpcs:ignore WordPress.DB
	}
);

add_filter(
	'wp_privacy_personal_data_exporters',
	static function ( $list ) {
		$list['flx-mail-newsletter'] = array(
			'exporter_friendly_name' => __( 'Newsletter', 'flx-mail' ),
			'callback'               => static function ( $email ) {
				$row  = flxi_subscriber( $email );
				$data = array();
				if ( $row ) {
					$fields = array(
						__( 'Email address', 'flx-mail' ) => $row['email'],
						__( 'Person\'s name', 'flx-mail' ) => $row['name'],
						__( 'Status', 'flx-mail' )        => $row['status'],
						__( 'Consent text', 'flx-mail' )  => $row['consent_text'],
						__( 'Signed up (UTC)', 'flx-mail' ) => $row['created_at'],
						__( 'Confirmed (UTC)', 'flx-mail' ) => $row['confirmed_at'],
						__( 'Unsubscribed (UTC)', 'flx-mail' ) => $row['unsubscribed_at'],
					);
					foreach ( array_filter( $fields ) as $name => $value ) {
						$data[] = array( 'name' => $name, 'value' => $value );
					}
				}
				return array(
					'data' => $data ? array( array( 'group_id' => 'flx-mail-newsletter', 'group_label' => __( 'Newsletter', 'flx-mail' ), 'item_id' => 'newsletter-' . $row['id'], 'data' => $data ) ) : array(),
					'done' => true,
				);
			},
		);
		return $list;
	}
);

add_filter(
	'wp_privacy_personal_data_erasers',
	static function ( $list ) {
		$list['flx-mail-newsletter'] = array(
			'eraser_friendly_name' => __( 'Newsletter', 'flx-mail' ),
			'callback'             => static function ( $email ) {
				// The "unsubscribed" list keeps the address, or the next list would write to it again.
				return array( 'items_removed' => flxi_subscriber_forget( $email ), 'items_retained' => false, 'messages' => array(), 'done' => true );
			},
		);
		return $list;
	}
);

/** Deletes the record of an address. */
function flxi_subscriber_forget__lazy( $email ) {
	global $wpdb;
	return (bool) $wpdb->delete( flxi_table( 'subscribers' ), array( 'email' => strtolower( trim( (string) $email ) ) ) ); // phpcs:ignore WordPress.DB
}
