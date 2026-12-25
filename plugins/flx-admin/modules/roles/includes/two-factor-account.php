<?php
/**
 * Two-step verification of one's own account, as cards: profile page (Security tab), WooCommerce My account › Account
 * security, the shortcode [flx_account_security], and the step a required role goes through at sign-in. One script and
 * one stylesheet draw all of them (assets/js/twofactor.js, assets/css/twofactor.css). Also the weekly reminder.
 *
 * @flx-lazy show_user_profile, edit_user_profile, wp_ajax_flxr_2fa_reset, woocommerce_account_menu_items, woocommerce_before_account_navigation, woocommerce_account_account-security_endpoint, woocommerce_endpoint_account-security_title, flx_wc_endpoint_meta, flx_wc_icons
 * @flx-lazy-order 34
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/two-factor.php';

/** Line icons of the cards (24×24). */
function flxr_2fa_icon( string $name ): string {
	$p = array(
		'shield' => '<path d="M12 3 5 6v5.5c0 4.4 2.9 7.7 7 9.5 4.1-1.8 7-5.1 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
		'phone'  => '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
		'mail'   => '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
		'sms'    => '<path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01"/>',
		'chat'   => '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/><path d="M9 9.2c0 3 2.8 5.8 5.8 5.8l.9-1.5-2-1-.9.9a5 5 0 0 1-2.2-2.2l.9-.9-1-2z"/>',
		'key'    => '<circle cx="8" cy="15" r="4.5"/><path d="m11.3 11.7 8.2-8.2M16 7l3 3M13.5 9.5l2 2"/>',
		'device' => '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/>',
		'next'   => '<path d="m9 5 7 7-7 7"/>',
	);
	return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . ( $p[ $name ] ?? '' ) . '</svg>';
}

/**
 * What the cards show about the person. No secret, no full address.
 *
 * @return array<string,mixed>
 */
function flxr_2fa_view( WP_User $user ): array {
	$d    = flxr_2fa_data( $user->ID );
	$rows = array();
	foreach ( flxr_2fa_catalog() as $key => $m ) {
		$on = isset( $d['methods'][ $key ] );
		if ( ! $on && ! flxr_2fa_offered( $key ) ) {
			continue;
		}
		$rows[] = array(
			'key'     => $key,
			'label'   => $m['label'],
			'text'    => $m['description'],
			'icon'    => flxr_2fa_icon( $m['icon'] ),
			'on'      => $on,
			'primary' => $on && $d['primary'] === $key,
			'target'  => 'totp' === $key ? '' : flxr_2fa_mask( $on || 'email' === $key ? flxr_2fa_target( $user->ID, $key ) : '' ),
			'offered' => flxr_2fa_offered( $key ),
			'account' => 'email' === $key ? flxr_2fa_mask( strtolower( (string) $user->user_email ) ) : '',
			'stale'   => 'email' === $key && $on && flxr_2fa_target( $user->ID, 'email' ) !== strtolower( (string) $user->user_email ),
			'best'    => 'totp' === $key,
		);
	}
	$here    = flxr_2fa_this_device( $user->ID );
	$devices = array();
	foreach ( flxr_2fa_devices( $user->ID ) as $id => $r ) {
		$devices[] = array(
			'name'  => (string) ( $r['name'] ?? '' ),
			/* translators: %s: date */
			'until' => sprintf( __( 'until %s', 'flx-roles' ), wp_date( (string) get_option( 'date_format' ), (int) $r['until'] ) ),
			'here'  => $id === $here,
		);
	}
	$phone = flxr_user_phone( $user->ID );
	$phone = '' !== $phone ? $phone : (string) get_user_meta( $user->ID, 'billing_phone', true );
	$phone = flxr_normalize_phone( $phone );
	$usable = array();
	foreach ( flxr_2fa_methods_of( $user->ID ) ? flxr_2fa_usable( $user->ID ) : array() as $key ) {
		$usable[] = array( 'key' => $key, 'label' => flxr_2fa_catalog()[ $key ]['label'] );
	}
	return array(
		'on'       => (bool) $d['methods'],
		'methods'  => $rows,
		'usable'   => $usable,
		'backup'   => count( $d['backup'] ),
		'devices'  => $devices,
		'required' => flxr_2fa_due( $user ) > 0,
		'phone'    => '' !== $phone ? '+' . $phone : '',
	);
}

/** Script and stylesheet of the cards and of the code page. */
function flxr_2fa_enqueue(): void {
	wp_enqueue_style( 'flxr-2fa', FLXA_URL . 'assets/css/twofactor.css', array(), FLXR_VERSION );
	if ( ! wp_script_is( 'flxr-2fa', 'registered' ) ) {
		wp_register_script( 'flxr-2fa-qr', FLXA_URL . 'assets/js/qrcode.js', array(), FLXR_VERSION, true );
		wp_register_script( 'flxr-2fa', FLXA_URL . 'assets/js/twofactor.js', array( 'flxr-2fa-qr' ), FLXR_VERSION, true );
		wp_localize_script( 'flxr-2fa', 'FLXR_2FA', array( 'ajax' => admin_url( 'admin-ajax.php' ), 'i18n' => flxr_2fa_texts() ) );
	}
	wp_enqueue_script( 'flxr-2fa' );
}

/** @return array<string,string> */
function flxr_2fa_texts(): array {
	return array(
		'on'          => __( 'On', 'flx-roles' ),
		'off'         => __( 'Off', 'flx-roles' ),
		'best'        => __( 'Recommended', 'flx-roles' ),
		'first'       => __( 'Asked first', 'flx-roles' ),
		'makeFirst'   => __( 'Ask this one first', 'flx-roles' ),
		'back'        => __( 'Back', 'flx-roles' ),
		'next'        => __( 'Continue', 'flx-roles' ),
		'done'        => __( 'Done', 'flx-roles' ),
		'cancel'      => __( 'Cancel', 'flx-roles' ),
		'copy'        => __( 'Copy', 'flx-roles' ),
		'copied'      => __( 'Copied', 'flx-roles' ),
		'failed'      => __( 'Something went wrong. Try again.', 'flx-roles' ),
		'code'        => __( 'Verification code', 'flx-roles' ),
		'verify'      => __( 'Verify', 'flx-roles' ),
		'turnOn'      => __( 'Turn on', 'flx-roles' ),
		'turnOff'     => __( 'Turn off', 'flx-roles' ),
		'turnOffAsk'  => __( 'Turn this method off?', 'flx-roles' ),
		'lastAsk'     => __( 'This is your only method. Without it your account is protected by your password alone.', 'flx-roles' ),
		'again'       => __( 'Set up again', 'flx-roles' ),
		'againText'   => __( 'New phone? Set the app up again; the old one stops working.', 'flx-roles' ),
		'changePhone' => __( 'Change number', 'flx-roles' ),
		'protected'   => __( 'Your account is protected', 'flx-roles' ),
		'protectedT'  => __( 'We ask for a code when you sign in on a new device.', 'flx-roles' ),
		'open'        => __( 'Your account is protected by your password only', 'flx-roles' ),
		'openT'       => __( 'Turn on a method: even if somebody learns your password, they cannot sign in.', 'flx-roles' ),
		'none'        => __( 'No method can be turned on right now. Contact the site administrator.', 'flx-roles' ),
		'step1'       => __( 'Install an authenticator app', 'flx-roles' ),
		'step1T'      => __( 'Google Authenticator, Microsoft Authenticator, 1Password, Apple Passwords or any other app works.', 'flx-roles' ),
		'step2'       => __( 'Scan the QR code', 'flx-roles' ),
		'step2T'      => __( 'In the app choose to add an account and point the camera at this code.', 'flx-roles' ),
		'step3'       => __( 'Enter the 6-digit code from the app', 'flx-roles' ),
		'cannotScan'  => __( 'Cannot scan it? Add the key by hand', 'flx-roles' ),
		'key'         => __( 'Setup key', 'flx-roles' ),
		'link'        => __( 'Copy setup link', 'flx-roles' ),
		'openApp'     => __( 'Open in the app on this phone', 'flx-roles' ),
		'qr'          => __( 'QR code for the authenticator app', 'flx-roles' ),
		'phone'       => __( 'Phone number', 'flx-roles' ),
		'phoneT'      => __( 'With the country code, for example +90 532 123 45 67.', 'flx-roles' ),
		'send'        => __( 'Send code', 'flx-roles' ),
		'resend'      => __( 'Send a new code', 'flx-roles' ),
		/* translators: %s: seconds */
		'resendIn'    => __( 'New code in %s s', 'flx-roles' ),
		/* translators: %s: masked e-mail address or phone number */
		'sentTo'      => __( 'Enter the 6-digit code we sent to %s.', 'flx-roles' ),
		/* translators: %s: masked e-mail address */
		'mailTo'      => __( 'Codes go to your account\'s address, %s.', 'flx-roles' ),
		'backup'      => __( 'Backup codes', 'flx-roles' ),
		'backupT'     => __( 'For the day you do not have your phone with you.', 'flx-roles' ),
		/* translators: %s: number of codes */
		'backupLeft'  => __( '%s codes left', 'flx-roles' ),
		'backupSave'  => __( 'Save your backup codes', 'flx-roles' ),
		'backupSaveT' => __( 'Each code signs you in once when you cannot use your method. Keep them somewhere safe; they are not shown again.', 'flx-roles' ),
		'backupNew'   => __( 'Create new codes', 'flx-roles' ),
		'backupNewT'  => __( 'You have codes that still work. If you lost the list, create new ones; the old ones stop working.', 'flx-roles' ),
		'download'    => __( 'Download', 'flx-roles' ),
		'saved'       => __( 'I saved them', 'flx-roles' ),
		'devices'     => __( 'Trusted devices', 'flx-roles' ),
		'devicesT'    => __( 'We do not ask for a code on these devices.', 'flx-roles' ),
		'devicesNone' => __( 'No trusted devices. Tick "Do not ask on this device" when you sign in to add one.', 'flx-roles' ),
		'thisDevice'  => __( 'This device', 'flx-roles' ),
		'forget'      => __( 'Forget all devices', 'flx-roles' ),
		'who'         => __( 'Confirm that it is you', 'flx-roles' ),
		'whoPass'     => __( 'Enter your account password. If you do not have one, sign out and sign in again.', 'flx-roles' ),
		'password'    => __( 'Password', 'flx-roles' ),
		'newAddress'  => __( 'Use the new address', 'flx-roles' ),
		/* translators: %s: masked e-mail address */
		'newAddressT' => __( 'Your account now has another address (%s). Codes go to the old one until you confirm the new one.', 'flx-roles' ),
		'whoT'        => __( 'Enter a code before changing your security settings.', 'flx-roles' ),
		'useBackup'   => __( 'Use a backup code', 'flx-roles' ),
		'site'        => wp_specialchars_decode( (string) get_bloginfo( 'name' ), ENT_QUOTES ),
	);
}

/**
 * The element the script draws the cards into.
 *
 * @param string $next Address to go on to once a method is on ('' = stay).
 */
function flxr_2fa_mount( WP_User $user, string $next = '' ): string {
	flxr_2fa_enqueue();
	return '<div class="flx2fa" data-flx2fa="' . esc_attr( (string) wp_json_encode( array( 'state' => flxr_2fa_view( $user ), 'nonce' => wp_create_nonce( 'flxr_2fa_cards' ), 'next' => $next ) ) ) . '"><noscript>' . esc_html__( 'Turn on JavaScript to set up two-step verification.', 'flx-roles' ) . '</noscript></div>';
}

/** Cards of the signed-in person (shortcode, My account); '' when they cannot use it. */
function flxr_2fa_panel_html__lazy(): string {
	$user = wp_get_current_user();
	if ( ! $user->exists() || ! flxr_2fa_can_use( $user ) ) {
		return '';
	}
	do_action( 'litespeed_control_set_nocache', 'flx-roles two-step' );
	return flxr_2fa_mount( $user );
}

/** Where the person sets it up: their profile in the panel, else My account. */
function flxr_2fa_self_url( WP_User $user ): string {
	if ( flxr_2fa_is_staff( $user ) && flxr_panel_allowed( $user ) ) {
		return self_admin_url( 'profile.php#security' );
	}
	return function_exists( 'wc_get_account_endpoint_url' ) ? wc_get_account_endpoint_url( 'account-security' ) : self_admin_url( 'profile.php#security' );
}

/* ------------------------------------------------------------------ profile page */

add_action(
	'show_user_profile',
	static function ( $user ) {
		if ( $user instanceof WP_User && flxr_2fa_can_use( $user ) ) {
			echo '<h2 id="flx-2fa" data-flxa-tab="security">' . esc_html__( 'Two-step verification', 'flx-roles' ) . '</h2>' . flxr_2fa_mount( $user ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped inside.
		}
	},
	8
);

/* Somebody else's profile: what they use, and the reset for a lost phone. */
add_action(
	'edit_user_profile',
	static function ( $user ) {
		if ( ! $user instanceof WP_User || ! flxr_2fa_on() ) {
			return;
		}
		$names = array_map( static fn( $k ) => flxr_2fa_catalog()[ $k ]['label'] ?? $k, array_keys( flxr_2fa_methods_of( $user->ID ) ) );
		flxr_2fa_enqueue();
		echo '<h2 id="flx-2fa" data-flxa-tab="security">' . esc_html__( 'Two-step verification', 'flx-roles' ) . '</h2>';
		echo '<div class="flx2fa"><div class="flx2fa-status' . ( $names ? ' is-on' : '' ) . '">' . flxr_2fa_icon( 'shield' ) . '<div><strong>' . esc_html( $names ? implode( ', ', $names ) : __( 'Off', 'flx-roles' ) ) . '</strong><p>' // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- own SVG.
			. esc_html( $names ? __( 'If they lost their phone, reset it: their methods, backup codes and trusted devices are removed and they are signed out.', 'flx-roles' ) : __( 'This person signs in with only their password.', 'flx-roles' ) ) . '</p></div></div>';
		if ( $names && '' === flxr_2fa_reset_blocker( $user ) ) {
			echo '<p><button type="button" class="button" data-flx2fa-reset="' . esc_attr( (string) $user->ID ) . '" data-nonce="' . esc_attr( wp_create_nonce( 'flxr_2fa_reset_' . $user->ID ) ) . '" data-ask="' . esc_attr__( 'Reset two-step verification of this person?', 'flx-roles' ) . '">' . esc_html__( 'Reset', 'flx-roles' ) . '</button></p>';
		}
		echo '</div>';
	},
	8
);
add_action(
	'wp_ajax_flxr_2fa_reset',
	static function () {
		$id = absint( $_POST['user_id'] ?? 0 );
		check_ajax_referer( 'flxr_2fa_reset_' . $id, 'nonce' );
		$r = flxr_2fa_reset( $id );
		if ( is_wp_error( $r ) ) {
			wp_send_json_error( array( 'message' => $r->get_error_message() ), 403 );
		}
		wp_send_json_success();
	}
);

/* ------------------------------------------------------------------ WooCommerce My account */

add_filter(
	'woocommerce_account_menu_items',
	static function ( $items ) {
		$items = is_array( $items ) ? $items : array();
		$user  = wp_get_current_user();
		if ( ! $user->exists() || ! flxr_2fa_can_use( $user ) ) {
			return $items;
		}
		$out = array();
		foreach ( $items as $key => $label ) {
			if ( 'customer-logout' === $key ) {
				$out['account-security'] = __( 'Account security', 'flx-roles' );
			}
			$out[ $key ] = $label;
		}
		return $out + array( 'account-security' => __( 'Account security', 'flx-roles' ) );
	},
	60
);
add_filter( 'woocommerce_endpoint_account-security_title', static fn() => __( 'Account security', 'flx-roles' ) );
add_action(
	'woocommerce_account_account-security_endpoint',
	static function () {
		$html = flxr_2fa_panel_html();
		echo '' !== $html ? $html : '<p>' . esc_html__( 'Two-step verification is not available for your account.', 'flx-roles' ) . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped inside.
	}
);
/* FluxWP theme: its menu takes the icon from a variable. */
add_action(
	'woocommerce_before_account_navigation',
	static function () {
		echo '<style>.woocommerce-MyAccount-navigation-link--account-security a{--i:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'black\' stroke-width=\'1.8\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M12 3 5 6v5.5c0 4.4 2.9 7.7 7 9.5 4.1-1.8 7-5.1 7-9.5V6z\'/%3E%3Cpath d=\'m9 12 2.2 2.2L15.2 10\'/%3E%3C/svg%3E")}</style>';
	}
);
/* FluxWP theme: the card on the My account page. */
add_filter(
	'flx_wc_endpoint_meta',
	static fn( $meta, $endpoint ) => 'account-security' === $endpoint ? array( 'shield', __( 'Protect your account with a code at sign-in.', 'flx-roles' ) ) : $meta,
	10,
	2
);
add_filter(
	'flx_wc_icons',
	static function ( $icons ) {
		$icons = is_array( $icons ) ? $icons : array();
		if ( ! isset( $icons['shield'] ) ) {
			$icons['shield'] = '<path d="M12 3 5 6v5.5c0 4.4 2.9 7.7 7 9.5 4.1-1.8 7-5.1 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.2 10"/>';
		}
		return $icons;
	}
);

/* ------------------------------------------------------------------ weekly reminder */

/** A small card at the bottom of the panel for people who have no method on; "Later" hides it for a week. */
function flxr_2fa_reminder__lazy(): void {
	$user = wp_get_current_user();
	$due  = flxr_2fa_due( $user );
	if ( ( ! $due && ! flxr_2fa_settings()['remind'] ) || ! flxr_2fa_can_use( $user ) || ! flxr_panel_allowed( $user ) || flxr_is_app_session() || 'profile.php' === ( $GLOBALS['pagenow'] ?? '' ) || 'flx-security' === ( $GLOBALS['plugin_page'] ?? '' ) ) {
		return;
	}
	if ( ! array_filter( array_keys( flxr_2fa_catalog() ), 'flxr_2fa_offered' ) ) {
		return;
	}
	$text = $due
		/* translators: %s: date */
		? sprintf( __( 'Your role requires it. Set it up by %s, or you will be asked to at your next sign-in.', 'flx-roles' ), wp_date( (string) get_option( 'date_format' ), $due ) )
		: __( 'Even if somebody learns your password, they cannot sign in without the code on your phone. It takes a minute.', 'flx-roles' );
	wp_enqueue_style( 'flxr-2fa', FLXA_URL . 'assets/css/twofactor.css', array(), FLXR_VERSION ); // Printed with the footer styles.
	echo '<div class="flx2fa-nag" id="flx2fa-nag" role="region" aria-labelledby="flx2fa-nag-t"><span class="flx2fa-badge">' . flxr_2fa_icon( 'shield' ) . '</span><div><strong id="flx2fa-nag-t">' . esc_html__( 'Turn on two-step verification', 'flx-roles' ) . '</strong><p>' . esc_html( $text ) . '</p><div class="flx2fa-nag-acts"><a class="button button-primary" href="' . esc_url( flxr_2fa_self_url( $user ) ) . '">' . esc_html__( 'Set up now', 'flx-roles' ) . '</a><button type="button" class="button">' . esc_html__( 'Remind me in a week', 'flx-roles' ) . '</button></div></div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- own SVG.
	echo '<script>(function(n){n.querySelector("button").addEventListener("click",function(){n.remove();var f=new FormData();f.append("action","flxr_2fa");f.append("op","later");f.append("nonce",' . wp_json_encode( wp_create_nonce( 'flxr_2fa_cards' ) ) . ');fetch(' . wp_json_encode( admin_url( 'admin-ajax.php' ), JSON_UNESCAPED_SLASHES ) . ',{method:"POST",body:f,credentials:"same-origin"});});})(document.getElementById("flx2fa-nag"));</script>';
}
