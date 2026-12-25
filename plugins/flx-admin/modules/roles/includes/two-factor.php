<?php
/**
 * Two-step verification: methods, codes, backup codes, trusted devices.
 *
 * Methods: authenticator app (TOTP, RFC 6238), e-mail, SMS and WhatsApp code. The site decides which ones people may
 * turn on (flxr_2fa_settings()); a method somebody already uses keeps working when the site stops offering it, so a
 * settings change never locks anybody out. SMS and WhatsApp go through Flux Mail / Flux Chat connections.
 *
 * The check itself sits in the session (boot.php): a new sign-in of a person with a method on is "nobody" until the
 * code is entered on wp-login.php?action=flxr_2fa (two-factor-login.php). People manage their methods on their profile
 * and in My account (two-factor-account.php).
 *
 * Kept per person (user meta):
 *  - flx_2fa          methods (secret encrypted), first choice, backup code hashes
 *  - flx_2fa_step     last used TOTP step (a code works once)
 *  - flx_2fa_fail     wrong codes and lock
 *  - flx_2fa_code     the sent code (hash), what it is for and when it ends
 *  - flx_2fa_sent     times of the codes sent in the last hour
 *  - flx_2fa_devices  trusted devices (token hashes)
 *  - flx_2fa_remind   next reminder in the panel
 *  - flx_2fa_since    when they got a role that requires it
 *
 * API: flxr_2fa_methods_of( $id ), flxr_2fa_reset( $id ); action: flx_user_2fa_changed( $id, $what, $method ).
 *
 * @flx-lazy flxapp_otp_second_step, flxapp_otp_allowed, flxa_profile_summary, flxi_mail_logged, after_password_reset, set_user_role, add_user_role
 * @flx-lazy-order 31
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/account.php';
require_once __DIR__ . '/phone.php';

const FLXR_2FA_TRIES    = 5;                     // Wrong codes before a pause.
const FLXR_2FA_CODE_TTL = 10 * MINUTE_IN_SECONDS;
const FLXR_2FA_RESEND   = 45;                    // Seconds between two sent codes.
const FLXR_2FA_HOURLY   = 6;                     // Sent codes per person and hour.
const FLXR_2FA_CONFIRMED    = 10 * MINUTE_IN_SECONDS; // Changing methods asks for a code again after this.
const FLXR_2FA_BACKUPS  = 10;

/* ------------------------------------------------------------------ methods */

/**
 * Every method the package knows.
 *
 * @return array<string,array{label: string, description: string, icon: string}>
 */
function flxr_2fa_catalog(): array {
	return array(
		'totp'     => array(
			'label'       => __( 'Authenticator app', 'flx-roles' ),
			'description' => __( 'A code from an app on your phone. Works without internet or signal.', 'flx-roles' ),
			'icon'        => 'phone',
		),
		'email'    => array(
			'label'       => __( 'E-mail', 'flx-roles' ),
			'description' => __( 'We send a code to your e-mail address at each sign-in.', 'flx-roles' ),
			'icon'        => 'mail',
		),
		'sms'      => array(
			'label'       => __( 'SMS', 'flx-roles' ),
			'description' => __( 'We send a code to your phone by text message.', 'flx-roles' ),
			'icon'        => 'sms',
		),
		'whatsapp' => array(
			'label'       => __( 'WhatsApp', 'flx-roles' ),
			'description' => __( 'We send a code to your WhatsApp.', 'flx-roles' ),
			'icon'        => 'chat',
		),
	);
}

/** Name of a method; '' when unknown. */
function flxr_2fa_method_label__lazy( string $method ): string {
	return flxr_2fa_catalog()[ $method ]['label'] ?? '';
}

/** Can the site send with this method? */
function flxr_2fa_available( string $method ): bool {
	switch ( $method ) {
		case 'totp':
		case 'email':
			return true;
		case 'sms':
			return function_exists( 'flxi_send_message' ) && function_exists( 'flxi_get_channel_connection' ) && null !== flxi_get_channel_connection( 'sms' );
		case 'whatsapp':
			return function_exists( 'flxi_send_message' ) && function_exists( 'flxi_get_channel_connection' ) && null !== flxi_get_channel_connection( 'whatsapp' );
	}
	return false;
}

/** May people turn this method on? The authenticator app stands in when no chosen method works (connection removed). */
function flxr_2fa_offered( string $method ): bool {
	$on = array_filter( flxr_2fa_settings()['methods'], 'flxr_2fa_available' );
	return in_array( $method, $on ? $on : array( 'totp' ), true );
}

/** Must this person enter a code, or set one up, to sign in now? */
function flxr_2fa_needed( WP_User $user ): bool {
	if ( ! flxr_2fa_on() ) {
		return false;
	}
	$due = flxr_2fa_due( $user );
	return flxr_2fa_methods_of( $user->ID ) || ( $due && time() >= $due );
}

/** Works for the site (panel, a FluxWP role), not a customer? */
function flxr_2fa_is_staff( WP_User $user ): bool {
	return '' !== flxr_user_role( $user ) || $user->has_cap( 'edit_posts' ) || $user->has_cap( 'manage_options' ) || $user->has_cap( 'manage_woocommerce' );
}

/** May the person set it up themselves? */
function flxr_2fa_can_use( WP_User $user ): bool {
	return flxr_2fa_on() && ( flxr_2fa_settings()['customers'] || flxr_2fa_methods_of( $user->ID ) || flxr_2fa_due( $user ) || flxr_2fa_is_staff( $user ) );
}

/**
 * The person's record.
 *
 * @return array{methods: array<string,array<string,mixed>>, primary: string, backup: list<string>}
 */
function flxr_2fa_data( int $user_id ): array {
	$d       = get_user_meta( $user_id, FLXR_2FA_META, true );
	$d       = is_array( $d ) ? $d : array();
	$methods = is_array( $d['methods'] ?? null ) ? $d['methods'] : array();
	$primary = (string) ( $d['primary'] ?? '' );
	return array(
		'methods' => $methods,
		'primary' => isset( $methods[ $primary ] ) ? $primary : (string) ( array_key_first( $methods ) ?? '' ),
		'backup'  => array_values( array_map( 'strval', (array) ( $d['backup'] ?? array() ) ) ),
	);
}

/**
 * @param array{methods: array<string,array<string,mixed>>, primary: string, backup: list<string>} $d
 */
function flxr_2fa_save( int $user_id, array $d ): void {
	if ( ! $d['methods'] ) {
		flxr_2fa_forget( $user_id );
		return;
	}
	update_user_meta( $user_id, FLXR_2FA_META, $d );
}

/** Removes everything two-step verification keeps about the person. */
function flxr_2fa_forget( int $user_id ): void {
	foreach ( array( FLXR_2FA_META, 'flx_2fa_step', 'flx_2fa_fail', 'flx_2fa_code', 'flx_2fa_sent', 'flx_2fa_devices' ) as $key ) {
		delete_user_meta( $user_id, $key );
	}
}

/* ------------------------------------------------------------------ secret */

/** Encrypts a secret with the site's keys (sodium). */
function flxr_2fa_encrypt( string $plain ): string {
	$key   = sodium_crypto_generichash( wp_salt( 'secure_auth' ) . 'flxr_2fa', '', SODIUM_CRYPTO_SECRETBOX_KEYBYTES );
	$nonce = random_bytes( SODIUM_CRYPTO_SECRETBOX_NONCEBYTES );
	return base64_encode( $nonce . sodium_crypto_secretbox( $plain, $nonce, $key ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions
}

/** The secret; '' when the site's keys changed since it was saved (site moved, new salts in wp-config.php). */
function flxr_2fa_decrypt( string $stored ): string {
	$raw = base64_decode( $stored, true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions
	if ( false === $raw || strlen( $raw ) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ) {
		return '';
	}
	$key   = sodium_crypto_generichash( wp_salt( 'secure_auth' ) . 'flxr_2fa', '', SODIUM_CRYPTO_SECRETBOX_KEYBYTES );
	$plain = sodium_crypto_secretbox_open( substr( $raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ), substr( $raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ), $key );
	return false === $plain ? '' : $plain;
}

/**
 * Methods the person can answer with now, first choice first. When the site's keys changed, the authenticator secret
 * cannot be read any more, and without its connection SMS or WhatsApp cannot send: if nothing else is left, a code to the
 * account's e-mail address stands in.
 *
 * @return list<string>
 */
function flxr_2fa_usable( int $user_id ): array {
	$d    = flxr_2fa_data( $user_id );
	$keys = array_keys( $d['methods'] );
	usort( $keys, static fn( $a, $b ) => (int) ( $b === $d['primary'] ) <=> (int) ( $a === $d['primary'] ) );
	$out = array();
	foreach ( $keys as $key ) {
		if ( 'totp' === $key && '' === flxr_2fa_decrypt( (string) ( $d['methods']['totp']['secret'] ?? '' ) ) ) {
			continue;
		}
		if ( ! flxr_2fa_available( (string) $key ) ) {
			continue;
		}
		$out[] = (string) $key;
	}
	return ! $out && $keys ? array( 'email' ) : $out;
}

/* ------------------------------------------------------------------ TOTP (RFC 6238: SHA-1, 6 digits, 30 seconds) */

const FLXR_2FA_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function flxr_2fa_base32( string $bytes ): string {
	$bits = '';
	foreach ( str_split( $bytes ) as $c ) {
		$bits .= str_pad( decbin( ord( $c ) ), 8, '0', STR_PAD_LEFT );
	}
	$out = '';
	foreach ( str_split( $bits, 5 ) as $five ) {
		$out .= FLXR_2FA_BASE32[ (int) bindec( str_pad( $five, 5, '0' ) ) ];
	}
	return $out;
}

function flxr_2fa_totp( string $secret, int $step ): string {
	$h = hash_hmac( 'sha1', pack( 'J', $step ), $secret, true );
	$o = ord( $h[19] ) & 15;
	$n = unpack( 'N', substr( $h, $o, 4 ) );
	return str_pad( (string) ( ( (int) ( $n[1] ?? 0 ) & 0x7fffffff ) % 1000000 ), 6, '0', STR_PAD_LEFT );
}

/** The step the code belongs to (one step early or late is fine), after $after; 0 = wrong. */
function flxr_2fa_totp_step( string $secret, string $code, int $after = 0 ): int {
	if ( '' === $secret || ! preg_match( '/^\d{6}$/', $code ) ) {
		return 0;
	}
	$now   = intdiv( time(), 30 );
	$found = 0;
	foreach ( array( $now, $now - 1, $now + 1 ) as $step ) {
		if ( hash_equals( flxr_2fa_totp( $secret, $step ), $code ) && $step > $after ) {
			$found = $step;
		}
	}
	return $found;
}

/** Link an authenticator app understands (the QR code holds the same). */
function flxr_2fa_uri( WP_User $user, string $secret ): string {
	$site = trim( str_replace( ':', ' ', wp_specialchars_decode( (string) get_bloginfo( 'name' ), ENT_QUOTES ) ) );
	$site = '' !== $site ? $site : (string) wp_parse_url( home_url(), PHP_URL_HOST );
	return 'otpauth://totp/' . rawurlencode( $site ) . ':' . rawurlencode( $user->user_email ? $user->user_email : $user->user_login )
		. '?' . http_build_query( array( 'secret' => flxr_2fa_base32( $secret ), 'issuer' => $site, 'algorithm' => 'SHA1', 'digits' => 6, 'period' => 30 ), '', '&', PHP_QUERY_RFC3986 );
}

/* ------------------------------------------------------------------ checking a code */

/**
 * Runs $do for the person while no other request does (two parallel requests cannot use one code twice or get more
 * tries). Without MySQL locks (SQLite) it simply runs.
 *
 * @template T
 * @param callable(): T $run
 * @return T
 */
function flxr_2fa_alone( int $user_id, callable $run ) {
	global $wpdb;
	$name = substr( 'flx2fa_' . md5( $wpdb->dbname . $wpdb->prefix ), 0, 40 ) . '_' . $user_id;
	$old  = $wpdb->suppress_errors( true );
	$wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 10)', $name ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	$wpdb->suppress_errors( $old );
	wp_cache_delete( $user_id, 'user_meta' );
	try {
		return $run();
	} finally {
		$old = $wpdb->suppress_errors( true );
		$wpdb->query( $wpdb->prepare( 'DO RELEASE_LOCK(%s)', $name ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		$wpdb->suppress_errors( $old );
	}
}

/** Seconds the person has to wait after too many wrong codes. */
function flxr_2fa_locked( int $user_id ): int {
	$f = get_user_meta( $user_id, 'flx_2fa_fail', true );
	return is_array( $f ) ? max( 0, (int) ( $f['until'] ?? 0 ) - time() ) : 0;
}

function flxr_2fa_locked_error( int $user_id ): WP_Error {
	$min = max( 1, (int) ceil( flxr_2fa_locked( $user_id ) / 60 ) );
	/* translators: %s: minutes */
	return new WP_Error( 'flxr_2fa_locked', sprintf( _n( 'Too many wrong codes. Try again in %s minute.', 'Too many wrong codes. Try again in %s minutes.', $min, 'flx-roles' ), number_format_i18n( $min ) ), array( 'status' => 429 ) );
}

/** Counts a wrong code. Every 5th one pauses the person for 15, 30, 60 … minutes (at most 4 hours) and tells them once. Returns what to show: $wrong or the pause. */
function flxr_2fa_failed( int $user_id, WP_Error $wrong, bool $tell = true ): WP_Error {
	$f     = get_user_meta( $user_id, 'flx_2fa_fail', true );
	$n     = is_array( $f ) && time() - (int) ( $f['at'] ?? 0 ) < DAY_IN_SECONDS ? (int) ( $f['n'] ?? 0 ) : 0;
	$until = 0;
	++$n;
	if ( 0 === $n % FLXR_2FA_TRIES ) {
		$until = time() + (int) min( 4 * HOUR_IN_SECONDS, 15 * MINUTE_IN_SECONDS * 2 ** ( intdiv( $n, FLXR_2FA_TRIES ) - 1 ) );
		delete_user_meta( $user_id, 'flx_2fa_code' );
	}
	update_user_meta( $user_id, 'flx_2fa_fail', array( 'n' => $n, 'at' => time(), 'until' => $until ) );
	if ( $tell && FLXR_2FA_TRIES === $n ) {
		flxr_2fa_notify( $user_id, 'locked' );
	}
	return $until ? flxr_2fa_locked_error( $user_id ) : $wrong;
}

/**
 * Checks a sign-in code: a method the person uses, or 'backup'.
 *
 * @return true|WP_Error
 */
function flxr_2fa_check( int $user_id, string $method, string $code ) {
	$left = null;
	$r    = flxr_2fa_alone(
		$user_id,
		static function () use ( $user_id, $method, $code, &$left ) {
			if ( flxr_2fa_locked( $user_id ) ) {
				return flxr_2fa_locked_error( $user_id );
			}
			$ok = false;
			if ( 'backup' === $method ) {
				$d    = flxr_2fa_data( $user_id );
				$hash = flxr_2fa_backup_hash( $user_id, $code );
				$keep = array_values( array_filter( $d['backup'], static fn( $h ) => ! hash_equals( $h, $hash ) ) );
				$ok   = count( $keep ) < count( $d['backup'] );
				if ( $ok ) {
					$left        = count( $keep );
					$d['backup'] = $keep;
					flxr_2fa_save( $user_id, $d );
				}
			} elseif ( in_array( $method, flxr_2fa_usable( $user_id ), true ) ) {
				$code = (string) preg_replace( '/\D/', '', $code );
				if ( 'totp' === $method ) {
					$secret = flxr_2fa_decrypt( (string) ( flxr_2fa_data( $user_id )['methods']['totp']['secret'] ?? '' ) );
					$step   = flxr_2fa_totp_step( $secret, $code, (int) get_user_meta( $user_id, 'flx_2fa_step', true ) );
					$ok     = $step > 0;
					if ( $ok ) {
						update_user_meta( $user_id, 'flx_2fa_step', $step );
					}
				} else {
					$ok = flxr_2fa_sent_code_ok( $user_id, 'use', $method, flxr_2fa_target( $user_id, $method ), $code );
				}
			}
			if ( ! $ok ) {
				return flxr_2fa_failed( $user_id, new WP_Error( 'flxr_2fa_code', __( 'The code is wrong or has expired.', 'flx-roles' ), array( 'status' => 400 ) ) );
			}
			delete_user_meta( $user_id, 'flx_2fa_fail' );
			return true;
		}
	);
	if ( null !== $left ) {
		flxr_2fa_notify( $user_id, 'backup_used', '', $left );
	}
	return $r;
}

/**
 * The account password, asked before the first method is turned on: an open or stolen session alone must not be able
 * to put its own phone on the account.
 *
 * @return true|WP_Error
 */
function flxr_2fa_check_password( WP_User $user, string $password ) {
	$id = (int) $user->ID;
	if ( flxr_2fa_methods_of( $id ) ) {
		return new WP_Error( 'flxr_2fa_method', __( 'This method is not available.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	return flxr_2fa_alone(
		$id,
		static function () use ( $user, $id, $password ) {
			if ( flxr_2fa_locked( $id ) ) {
				return flxr_2fa_locked_error( $id );
			}
			if ( ! wp_check_password( $password, $user->user_pass, $id ) ) {
				return flxr_2fa_failed( $id, new WP_Error( 'flxr_2fa_password', __( 'The password is wrong.', 'flx-roles' ), array( 'status' => 400 ) ), false );
			}
			delete_user_meta( $id, 'flx_2fa_fail' );
			return true;
		}
	);
}

/* A password reset proves the mailbox: whoever kept trying codes with the old password no longer holds the account up. */
add_action(
	'after_password_reset',
	static function ( $user ) {
		if ( $user instanceof WP_User ) {
			delete_user_meta( $user->ID, 'flx_2fa_fail' );
			delete_user_meta( $user->ID, 'flx_2fa_sent' );
		}
	}
);

/* The time to set it up starts when the person gets a role that requires it. */
add_action(
	'set_user_role',
	static function ( $id, $role, $old ) {
		if ( ! in_array( $role, (array) $old, true ) && isset( flxr_2fa_settings()['required'][ $role ] ) ) {
			update_user_meta( (int) $id, 'flx_2fa_since', time() );
		}
	},
	10,
	3
);
add_action(
	'add_user_role',
	static function ( $id, $role ) {
		if ( isset( flxr_2fa_settings()['required'][ $role ] ) ) {
			update_user_meta( (int) $id, 'flx_2fa_since', time() );
		}
	},
	10,
	2
);

/* ------------------------------------------------------------------ sent codes (e-mail, SMS, WhatsApp) */

/**
 * Where a method sends: the address or phone confirmed for it. A new e-mail address of the account does not count until
 * it is confirmed too (My account changes it without a password).
 */
function flxr_2fa_target( int $user_id, string $method ): string {
	if ( 'email' === $method ) {
		$to = (string) ( flxr_2fa_data( $user_id )['methods']['email']['to'] ?? '' );
		$u  = '' === $to ? get_userdata( $user_id ) : false;
		return $u instanceof WP_User ? strtolower( (string) $u->user_email ) : $to;
	}
	return (string) ( flxr_2fa_data( $user_id )['methods'][ $method ]['phone'] ?? '' );
}

/** a•••@example.com, •••• 4567. */
function flxr_2fa_mask( string $target ): string {
	if ( false !== strpos( $target, '@' ) ) {
		list( $name, $host ) = explode( '@', $target, 2 );
		return mb_substr( $name, 0, 1 ) . '•••@' . $host;
	}
	return '' === $target ? '' : '•••• ' . substr( $target, -4 );
}

function flxr_2fa_code_hash( int $user_id, string $purpose, string $method, string $target, string $code ): string {
	return hash_hmac( 'sha256', implode( '|', array( $user_id, $purpose, $method, $target, $code ) ), wp_salt( 'nonce' ) );
}

/** Is this the code that was sent? It is used up when right. */
function flxr_2fa_sent_code_ok( int $user_id, string $purpose, string $method, string $target, string $code ): bool {
	$c = get_user_meta( $user_id, 'flx_2fa_code', true );
	if ( ! is_array( $c ) || time() > (int) ( $c['exp'] ?? 0 ) || ! hash_equals( (string) ( $c['hash'] ?? '' ), flxr_2fa_code_hash( $user_id, $purpose, $method, $target, $code ) ) ) {
		return false;
	}
	delete_user_meta( $user_id, 'flx_2fa_code' );
	return true;
}

/**
 * Sends a code. $purpose: 'use' (sign-in, confirming it is you) or 'new' (turning a method on; $target is the number).
 *
 * @return int|WP_Error Seconds until another one can be sent.
 */
function flxr_2fa_send( int $user_id, string $purpose, string $method, string $target ) {
	$user = get_userdata( $user_id );
	if ( ! $user instanceof WP_User || '' === $target || 'totp' === $method || ! isset( flxr_2fa_catalog()[ $method ] ) ) {
		return new WP_Error( 'flxr_2fa_send', __( 'The code could not be sent.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	$code = str_pad( (string) random_int( 0, 999999 ), 6, '0', STR_PAD_LEFT );
	$slot = flxr_2fa_alone(
		$user_id,
		static function () use ( $user_id, $purpose, $method, $target, $code ) {
			if ( flxr_2fa_locked( $user_id ) ) {
				return flxr_2fa_locked_error( $user_id );
			}
			$now  = time();
			$prev = get_user_meta( $user_id, 'flx_2fa_code', true );
			$wait = is_array( $prev ) ? (int) ( $prev['at'] ?? 0 ) + FLXR_2FA_RESEND - $now : 0;
			$same = is_array( $prev ) && ( $prev['purpose'] ?? '' ) === $purpose && ( $prev['method'] ?? '' ) === $method && ( $prev['target'] ?? '' ) === md5( $target );
			if ( $wait > 0 && $same ) {
				return $wait; // Just sent (page reloaded): that code still works.
			}
			$sent = array_values( array_filter( array_map( 'intval', (array) get_user_meta( $user_id, 'flx_2fa_sent', true ) ), static fn( $t ) => $t > $now - HOUR_IN_SECONDS ) );
			if ( count( $sent ) >= FLXR_2FA_HOURLY || ( 'email' !== $method && ! flxr_2fa_phone_quota( $target, $purpose ) ) ) {
				return new WP_Error( 'flxr_2fa_quota', __( 'Too many codes were sent. Try again in an hour or use another method.', 'flx-roles' ), array( 'status' => 429 ) );
			}
			$sent[] = $now;
			update_user_meta( $user_id, 'flx_2fa_sent', $sent );
			update_user_meta(
				$user_id,
				'flx_2fa_code',
				array(
					'purpose' => $purpose,
					'method'  => $method,
					'target'  => md5( $target ),
					'hash'    => flxr_2fa_code_hash( $user_id, $purpose, $method, $target, $code ),
					'at'      => $now,
					'exp'     => $now + FLXR_2FA_CODE_TTL,
				)
			);
			return 0;
		}
	);
	if ( 0 !== $slot ) {
		return $slot;
	}
	$ok = flxr_2fa_deliver( $user, $method, $target, $code );
	if ( ! $ok ) {
		delete_user_meta( $user_id, 'flx_2fa_code' );
		return new WP_Error( 'flxr_2fa_send', __( 'The code could not be sent. Try another method or contact the site administrator.', 'flx-roles' ), array( 'status' => 502 ) );
	}
	return FLXR_2FA_RESEND;
}

/**
 * Paid messages: at most 6 an hour to one number and 12 from one address, whichever account asks. Turning a method on
 * has its own count, so nobody can use up the owner's sign-in codes by entering their number.
 */
function flxr_2fa_phone_quota( string $phone, string $purpose ): bool {
	$ip = function_exists( 'flx_client_ip' ) ? (string) flx_client_ip() : (string) ( $_SERVER['REMOTE_ADDR'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
	$ok = true;
	foreach ( array( $purpose . '|p|' . $phone => FLXR_2FA_HOURLY, $purpose . '|i|' . $ip => 2 * FLXR_2FA_HOURLY ) as $id => $max ) {
		$key = 'flxr_2fa_q_' . md5( $id . wp_salt( 'nonce' ) );
		$row = get_transient( $key );
		$row = is_array( $row ) && (int) $row[1] > time() ? $row : array( 0, time() + HOUR_IN_SECONDS );
		if ( (int) $row[0] >= $max ) {
			$ok = false;
			continue;
		}
		set_transient( $key, array( (int) $row[0] + 1, (int) $row[1] ), max( 1, (int) $row[1] - time() ) );
	}
	return $ok;
}

function flxr_2fa_deliver( WP_User $user, string $method, string $target, string $code ): bool {
	$switched = switch_to_user_locale( $user->ID );
	$site     = wp_specialchars_decode( (string) get_bloginfo( 'name' ), ENT_QUOTES );
	/* translators: 1: code, 2: site name */
	$text = sprintf( __( '%1$s is your verification code for %2$s. It is valid for 10 minutes. Do not share it with anyone.', 'flx-roles' ), $code, $site );
	/**
	 * Sends the code another way. Return true (sent) or false (failed); null = the built-in ways.
	 */
	$sent = apply_filters( 'flxr_2fa_send', null, $user, $method, $target, $code, $text );
	if ( null === $sent ) {
		if ( 'email' === $method ) {
			/* translators: %s: site name */
			$subject = sprintf( __( 'Your verification code for %s', 'flx-roles' ), $site );
			flxr_2fa_hide_code( $code );
			$sent = flxr_2fa_mail(
				$target,
				$subject,
				__( 'Your verification code', 'flx-roles' ),
				'<p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:16px 0">' . esc_html( $code ) . '</p>'
				. '<p>' . esc_html__( 'The code is valid for 10 minutes. If you are not signing in right now, somebody knows your password: change it.', 'flx-roles' ) . '</p>'
			);
			flxr_2fa_hide_code( '' );
		} else {
			$sent = flxr_2fa_message( $method, $target, $text );
		}
	}
	if ( $switched ) {
		restore_previous_locale();
	}
	return (bool) $sent;
}

/** SMS or WhatsApp, kept out of the message log and the chat. */
function flxr_2fa_message( string $channel, string $phone, string $text ): bool {
	$to = '+' . ltrim( $phone, '+' );
	if ( 'whatsapp' === $channel && function_exists( 'flxc_send_private_text' ) && true === flxc_send_private_text( $to, $text, array( 'source' => 'flx-roles-2fa' ) ) ) {
		return true;
	}
	if ( ! function_exists( 'flxi_send_message' ) ) {
		return false;
	}
	$r = flxi_send_message( $channel, $to, $text, array( 'source' => 'flx-roles-2fa', 'log' => false, 'ignore_blocklist' => true ) );
	return ! empty( $r['ok'] );
}

/** E-mail in the site's template (Flux Mail), else a plain HTML one. */
function flxr_2fa_mail( string $to, string $subject, string $heading, string $body ): bool {
	if ( ! is_email( $to ) ) {
		return false;
	}
	if ( function_exists( 'flxi_send_email' ) ) {
		return (bool) flxi_send_email( array( 'to' => $to, 'subject' => $subject, 'heading' => $heading, 'body' => $body ) );
	}
	return (bool) wp_mail( $to, $subject, '<div style="font:16px/1.5 -apple-system,Segoe UI,sans-serif;max-width:480px"><h2>' . esc_html( $heading ) . '</h2>' . $body . '</div>', array( 'Content-Type: text/html; charset=UTF-8' ) );
}

/** The code being sent, so that Flux Mail's log does not keep it. */
function flxr_2fa_hide_code( ?string $set = null ): string {
	static $code = '';
	if ( null !== $set ) {
		$code = $set;
	}
	return $code;
}
add_action(
	'flxi_mail_logged',
	static function ( $id ) {
		$code = flxr_2fa_hide_code();
		if ( '' === $code || ! function_exists( 'flxi_table' ) ) {
			return;
		}
		global $wpdb;
		$wpdb->query( $wpdb->prepare( 'UPDATE %i SET body = REPLACE(body, %s, %s) WHERE id = %d', flxi_table( 'log' ), $code, '••••••', (int) $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	}
);

/* ------------------------------------------------------------------ turning methods on and off */

/** Where the secret of this browser's setup waits: another session of the person never gets to see it. */
function flxr_2fa_new_key( int $user_id ): string {
	return 'flxr_2fa_new_' . $user_id . '_' . substr( hash( 'sha256', (string) ( flxr_2fa_session( $user_id )['token'] ?? '' ) ), 0, 16 );
}

/** The authenticator secret waiting for its first code (30 minutes). */
function flxr_2fa_new_secret( int $user_id ): string {
	$key = flxr_2fa_new_key( $user_id );
	$old = flxr_2fa_decrypt( (string) get_transient( $key ) );
	if ( '' !== $old ) {
		return $old;
	}
	$secret = random_bytes( 20 );
	set_transient( $key, flxr_2fa_encrypt( $secret ), 30 * MINUTE_IN_SECONDS );
	return $secret;
}

/**
 * Turns a method on after its first right code.
 *
 * @param string $phone Number of an SMS / WhatsApp method (digits with country code).
 * @return list<string>|WP_Error New backup codes to show once (empty when the person already has some).
 */
function flxr_2fa_turn_on( int $user_id, string $method, string $code, string $phone = '' ) {
	if ( ! flxr_2fa_offered( $method ) ) {
		return new WP_Error( 'flxr_2fa_method', __( 'This method is not available.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	$code  = (string) preg_replace( '/\D/', '', $code );
	$first = false;
	$r     = flxr_2fa_alone(
		$user_id,
		static function () use ( $user_id, $method, $code, $phone, &$first ) {
			if ( flxr_2fa_locked( $user_id ) ) {
				return flxr_2fa_locked_error( $user_id );
			}
			$row = array( 'at' => time() );
			if ( 'totp' === $method ) {
				$secret = flxr_2fa_decrypt( (string) get_transient( flxr_2fa_new_key( $user_id ) ) );
				if ( '' === $secret ) {
					return new WP_Error( 'flxr_2fa_expired', __( 'The setup has expired. Start again.', 'flx-roles' ), array( 'status' => 400 ) );
				}
				$step = flxr_2fa_totp_step( $secret, $code );
				$ok   = $step > 0;
				if ( $ok ) {
					$row['secret'] = flxr_2fa_encrypt( $secret );
					update_user_meta( $user_id, 'flx_2fa_step', $step );
					delete_transient( flxr_2fa_new_key( $user_id ) );
				}
			} else {
				$user = get_userdata( $user_id );
				$to   = 'email' === $method ? strtolower( $user instanceof WP_User ? (string) $user->user_email : '' ) : $phone;
				$ok   = flxr_2fa_sent_code_ok( $user_id, 'new', $method, $to, $code );

				$row[ 'email' === $method ? 'to' : 'phone' ] = $to;
			}
			if ( ! $ok ) {
				return flxr_2fa_failed( $user_id, new WP_Error( 'flxr_2fa_code', __( 'The code is wrong or has expired.', 'flx-roles' ), array( 'status' => 400 ) ) );
			}
			delete_user_meta( $user_id, 'flx_2fa_fail' );
			$d                       = flxr_2fa_data( $user_id );
			$first                   = ! $d['methods'];
			$d['methods'][ $method ] = $row;
			$d['primary']            = '' !== $d['primary'] ? $d['primary'] : $method;
			$codes                   = array();
			if ( ! $d['backup'] ) {
				$codes       = flxr_2fa_backup_new();
				$d['backup'] = array_map( static fn( $c ) => flxr_2fa_backup_hash( $user_id, $c ), $codes );
			}
			flxr_2fa_save( $user_id, $d );
			return $codes;
		}
	);
	if ( is_wp_error( $r ) ) {
		return $r;
	}
	if ( $first ) {
		flxr_2fa_end_other_sessions( $user_id );
	}
	delete_user_meta( $user_id, 'flx_2fa_remind' );
	flxr_2fa_notify( $user_id, 'on', $method );
	do_action( 'flx_user_2fa_changed', $user_id, 'on', $method );
	return $r;
}

/**
 * Turns a method off. The last one of somebody who must use two-step verification stays.
 *
 * @return true|WP_Error
 */
function flxr_2fa_turn_off( int $user_id, string $method ) {
	$user = get_userdata( $user_id );
	$d    = flxr_2fa_data( $user_id );
	if ( ! $user instanceof WP_User || ! isset( $d['methods'][ $method ] ) ) {
		return new WP_Error( 'flxr_2fa_method', __( 'This method is not turned on.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	if ( 1 === count( $d['methods'] ) && flxr_2fa_due( $user ) ) {
		return new WP_Error( 'flxr_2fa_required', __( 'Your role requires two-step verification. Turn on another method first.', 'flx-roles' ), array( 'status' => 403 ) );
	}
	unset( $d['methods'][ $method ] );
	if ( $d['primary'] === $method ) {
		$d['primary'] = (string) ( array_key_first( $d['methods'] ) ?? '' );
	}
	flxr_2fa_save( $user_id, $d );
	if ( 'totp' === $method ) {
		delete_user_meta( $user_id, 'flx_2fa_step' );
	}
	flxr_2fa_notify( $user_id, 'off', $method );
	do_action( 'flx_user_2fa_changed', $user_id, 'off', $method );
	return true;
}

/**
 * An administrator removes a person's methods, backup codes and trusted devices (lost phone).
 *
 * @return true|WP_Error
 */
function flxr_2fa_reset( int $user_id ) {
	$user = get_userdata( $user_id );
	if ( ! $user instanceof WP_User ) {
		return new WP_Error( 'flxr_not_found', __( 'User not found.', 'flx-roles' ), array( 'status' => 404 ) );
	}
	$cli = defined( 'WP_CLI' ) && WP_CLI;
	$why = $cli ? '' : flxr_2fa_reset_blocker( $user );
	if ( '' !== $why ) {
		return new WP_Error( 'flxr_2fa_reset', $why, array( 'status' => 403 ) );
	}
	if ( ! flxr_2fa_methods_of( $user_id ) ) {
		return true;
	}
	flxr_2fa_forget( $user_id );
	WP_Session_Tokens::get_instance( $user_id )->destroy_all(); // A sign-in that waits for its code must not become a full one.
	flxr_2fa_notify( $user_id, 'reset' );
	do_action( 'flx_user_2fa_changed', $user_id, 'reset', '' );
	return true;
}

/** Why the signed-in user may not reset this person; '' when they may. */
function flxr_2fa_reset_blocker( WP_User $user ): string {
	if ( get_current_user_id() === (int) $user->ID ) {
		return __( 'Change your own methods on your profile.', 'flx-roles' );
	}
	if ( user_can( $user, 'manage_options' ) && ! current_user_can( 'manage_options' ) ) {
		return __( 'You are not allowed to change this user.', 'flx-roles' );
	}
	return flxr_access_blocker( $user );
}

/** Ends the person's sessions, except this browser's own. */
function flxr_2fa_end_other_sessions( int $user_id ): void {
	$s = flxr_2fa_session( $user_id );
	$m = WP_Session_Tokens::get_instance( $user_id );
	if ( $s && '' !== $s['token'] ) {
		$m->destroy_others( $s['token'] );
	} else {
		$m->destroy_all();
	}
}

/** Marks this browser's session: the code was right, now. */
function flxr_2fa_pass( int $user_id ): void {
	$s = flxr_2fa_session( $user_id );
	if ( ! $s ) {
		return;
	}
	$m   = WP_Session_Tokens::get_instance( $user_id );
	$row = $m->get( $s['token'] );
	if ( ! is_array( $row ) ) {
		return;
	}
	$row['flx2fa']    = 'ok';
	$row['flx2fa_at'] = time();
	$m->update( $s['token'], $row );
	$s['state'] = '';
	flxr_2fa_session( 0, $s, true );
}

/** Did this session enter a code in the last minutes? Changing methods needs that; before the first method, a sign-in or the password. */
function flxr_2fa_recent( int $user_id ): bool {
	$s   = flxr_2fa_session( $user_id );
	$row = $s ? WP_Session_Tokens::get_instance( $user_id )->get( $s['token'] ) : null;
	if ( ! is_array( $row ) ) {
		return false;
	}
	$at = max( (int) ( $row['flx2fa_at'] ?? 0 ), flxr_2fa_methods_of( $user_id ) ? 0 : (int) ( $row['login'] ?? 0 ) );
	return time() - $at < FLXR_2FA_CONFIRMED;
}

/* ------------------------------------------------------------------ backup codes */

/** @return list<string> */
function flxr_2fa_backup_new(): array {
	$abc = 'abcdefghjkmnpqrstuvwxyz23456789'; // No look-alikes (0/o, 1/l/i).
	$out = array();
	for ( $i = 0; $i < FLXR_2FA_BACKUPS; $i++ ) {
		$c = '';
		for ( $k = 0; $k < 12; $k++ ) {
			$c .= $abc[ random_int( 0, strlen( $abc ) - 1 ) ];
		}
		$out[] = implode( '-', str_split( $c, 4 ) );
	}
	return $out;
}

/** 59 random bits: a plain hash is enough, and it survives a move to other site keys. */
function flxr_2fa_backup_hash( int $user_id, string $code ): string {
	return hash( 'sha256', 'flx2fa|' . $user_id . '|' . preg_replace( '/[^a-z0-9]/', '', strtolower( $code ) ) );
}

/**
 * New backup codes; the old ones stop working.
 *
 * @return list<string>
 */
function flxr_2fa_backup_renew( int $user_id ): array {
	$d = flxr_2fa_data( $user_id );
	if ( ! $d['methods'] ) {
		return array();
	}
	$codes       = flxr_2fa_backup_new();
	$d['backup'] = array_map( static fn( $c ) => flxr_2fa_backup_hash( $user_id, $c ), $codes );
	flxr_2fa_save( $user_id, $d );
	do_action( 'flx_user_2fa_changed', $user_id, 'backup', '' );
	return $codes;
}

/* ------------------------------------------------------------------ trusted devices */

function flxr_2fa_device_cookie( int $user_id ): string {
	return 'flx_2fa_' . substr( md5( site_url() . '|' . $user_id ), 0, 12 );
}

/**
 * The person's trusted devices that still count: neither expired nor from before a password change.
 *
 * @return array<string,array<string,mixed>> Token hash => row.
 */
function flxr_2fa_devices( int $user_id ): array {
	$u   = get_userdata( $user_id );
	$all = get_user_meta( $user_id, 'flx_2fa_devices', true );
	if ( ! $u instanceof WP_User || ! is_array( $all ) || flxr_2fa_settings()['trusted_days'] < 1 ) {
		return array();
	}
	$pass = flxr_2fa_pass_mark( $u );
	return array_filter( $all, static fn( $r ) => is_array( $r ) && (int) ( $r['until'] ?? 0 ) > time() && hash_equals( $pass, (string) ( $r['pass'] ?? '' ) ) );
}

function flxr_2fa_pass_mark( WP_User $u ): string {
	return substr( hash( 'sha256', $u->user_pass ), 0, 16 );
}

/** This browser's trusted device ('' = none). */
function flxr_2fa_this_device( int $user_id ): string {
	$raw = isset( $_COOKIE[ flxr_2fa_device_cookie( $user_id ) ] ) ? (string) wp_unslash( $_COOKIE[ flxr_2fa_device_cookie( $user_id ) ] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- only hashed.
	$id  = '' === $raw ? '' : hash( 'sha256', $raw );
	return '' !== $id && isset( flxr_2fa_devices( $user_id )[ $id ] ) ? $id : '';
}

function flxr_2fa_device_trusted__lazy( int $user_id ): bool {
	return '' !== flxr_2fa_this_device( $user_id );
}

function flxr_2fa_trust_device( int $user_id ): void {
	$u    = get_userdata( $user_id );
	$days = flxr_2fa_settings()['trusted_days'];
	if ( ! $u instanceof WP_User || $days < 1 ) {
		return;
	}
	$token = wp_generate_password( 43, false );
	$until = time() + $days * DAY_IN_SECONDS;
	$all   = flxr_2fa_devices( $user_id );
	$all[ hash( 'sha256', $token ) ] = array(
		'at'    => time(),
		'until' => $until,
		'name'  => flxr_2fa_browser(),
		'pass'  => flxr_2fa_pass_mark( $u ),
	);
	update_user_meta( $user_id, 'flx_2fa_devices', array_slice( $all, -10, null, true ) );
	setcookie(
		flxr_2fa_device_cookie( $user_id ),
		$token,
		array(
			'expires'  => $until,
			'path'     => (string) constant( 'COOKIEPATH' ) ? (string) constant( 'COOKIEPATH' ) : '/',
			'domain'   => (string) COOKIE_DOMAIN,
			'secure'   => is_ssl(),
			'httponly' => true,
			'samesite' => 'Lax',
		)
	);
}

/** "Chrome, Windows" from the browser's own name. */
function flxr_2fa_browser(): string {
	$ua  = isset( $_SERVER['HTTP_USER_AGENT'] ) ? (string) wp_unslash( $_SERVER['HTTP_USER_AGENT'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- only matched.
	$pick = static function ( array $list ) use ( $ua ): string {
		foreach ( $list as $needle => $name ) {
			if ( false !== stripos( $ua, (string) $needle ) ) {
				return $name;
			}
		}
		return '';
	};
	$b = $pick( array( 'Edg' => 'Edge', 'OPR/' => 'Opera', 'SamsungBrowser' => 'Samsung Internet', 'Firefox' => 'Firefox', 'FxiOS' => 'Firefox', 'CriOS' => 'Chrome', 'Chrome' => 'Chrome', 'Safari' => 'Safari' ) );
	$o = $pick( array( 'iPhone' => 'iPhone', 'iPad' => 'iPad', 'Android' => 'Android', 'Windows' => 'Windows', 'Macintosh' => 'Mac', 'Linux' => 'Linux' ) );
	$n = implode( ', ', array_filter( array( $b, $o ) ) );
	return '' !== $n ? $n : __( 'Unknown device', 'flx-roles' );
}

/* ------------------------------------------------------------------ messages to the person */

/** Tells the person by e-mail about a change of their account's protection. */
function flxr_2fa_notify( int $user_id, string $what, string $method = '', int $left = 0 ): void {
	$user = get_userdata( $user_id );
	if ( ! $user instanceof WP_User || ! is_email( $user->user_email ) ) {
		return;
	}
	$switched = switch_to_user_locale( $user_id );
	$site     = wp_specialchars_decode( (string) get_bloginfo( 'name' ), ENT_QUOTES );
	$label    = flxr_2fa_catalog()[ $method ]['label'] ?? '';
	$texts    = array(
		/* translators: %s: method, e.g. Authenticator app */
		'on'          => array( __( 'Two-step verification is on', 'flx-roles' ), sprintf( __( 'This method was turned on for your account: %s.', 'flx-roles' ), $label ) ),
		/* translators: %s: method, e.g. Authenticator app */
		'off'         => array( __( 'A verification method was turned off', 'flx-roles' ), sprintf( __( 'This method was turned off for your account: %s.', 'flx-roles' ), $label ) ),
		'reset'       => array( __( 'Two-step verification was reset', 'flx-roles' ), __( 'An administrator removed the verification methods of your account. You now sign in with only your password; turn it on again on your profile.', 'flx-roles' ) ),
		/* translators: %s: number of codes */
		'backup_used' => array( __( 'A backup code was used', 'flx-roles' ), sprintf( __( 'Somebody signed in to your account with a backup code. Codes left: %s.', 'flx-roles' ), number_format_i18n( $left ) ) ),
		'locked'      => array( __( 'Wrong verification codes', 'flx-roles' ), __( 'Your password was entered correctly, but the verification code was wrong several times. If this was not you, somebody knows your password: change it now.', 'flx-roles' ) ),
	);
	if ( isset( $texts[ $what ] ) ) {
		flxr_2fa_mail(
			$user->user_email,
			/* translators: 1: site name, 2: subject */
			sprintf( __( '[%1$s] %2$s', 'flx-roles' ), $site, $texts[ $what ][0] ),
			$texts[ $what ][0],
			'<p>' . esc_html( $texts[ $what ][1] ) . '</p><p>' . esc_html__( 'If you did not expect this, contact the site administrator.', 'flx-roles' ) . '</p>'
		);
	}
	if ( $switched ) {
		restore_previous_locale();
	}
}

/* ------------------------------------------------------------------ other doors */

/*
 * Flux App's sign-in with an e-mailed or WhatsApp code is one step: a person with two-step verification uses the
 * browser sign-in of the app instead. Older Flux App versions do not ask and get no code at all.
 */
add_filter(
	'flxapp_otp_second_step',
	static function ( $needed, $user ) {
		return $needed || ( $user instanceof WP_User && flxr_2fa_needed( $user ) );
	},
	10,
	2
);
add_filter(
	'flxapp_otp_allowed',
	static function ( $ok, $user ) {
		$asks = defined( 'FLXAPP_VERSION' ) && version_compare( (string) FLXAPP_VERSION, '3.0.1', '>=' );
		return $ok && ( $asks || ! $user instanceof WP_User || ! flxr_2fa_needed( $user ) );
	},
	30,
	2
);

add_filter(
	'flxa_profile_summary',
	static function ( $chips, $user ) {
		$chips = is_array( $chips ) ? $chips : array();
		if ( $user instanceof WP_User && flxr_2fa_on() ) {
			$chips[] = array(
				'label' => __( 'Two-step verification', 'flx-roles' ),
				'value' => flxr_2fa_methods_of( $user->ID ) ? __( 'On', 'flx-roles' ) : __( 'Off', 'flx-roles' ),
				'icon'  => 'shield',
			);
		}
		return $chips;
	},
	12,
	2
);

/**
 * wp flx-2fa status | reset <user id, name or e-mail>
 *
 * @param list<string> $args
 */
function flxr_2fa_cli__lazy( array $args ): void {
	if ( 'reset' === ( $args[0] ?? '' ) && '' !== ( $args[1] ?? '' ) ) {
		$who  = $args[1];
		$user = ctype_digit( $who ) ? get_userdata( (int) $who ) : ( is_email( $who ) ? get_user_by( 'email', $who ) : get_user_by( 'login', $who ) );
		$r    = flxr_2fa_reset( $user instanceof WP_User ? (int) $user->ID : 0 );
		if ( is_wp_error( $r ) ) {
			WP_CLI::error( $r->get_error_message() );
		}
		WP_CLI::success( 'Two-step verification removed. The person signs in with only their password.' );
		return;
	}
	if ( 'status' !== ( $args[0] ?? 'status' ) ) {
		WP_CLI::error( 'Usage: wp flx-2fa status | wp flx-2fa reset <user>' );
	}
	$s = flxr_2fa_settings();
	WP_CLI::log( 'On: ' . ( flxr_2fa_on() ? 'yes' : 'no' ) . ', methods: ' . implode( ', ', $s['methods'] ) . ', required roles: ' . ( implode( ', ', array_keys( $s['required'] ) ) ?: '-' ) );
	foreach ( get_users( array( 'meta_key' => FLXR_2FA_META, 'fields' => array( 'ID', 'user_login' ), 'flxr_any_status' => true ) ) as $u ) { // phpcs:ignore WordPress.DB.SlowDBQuery
		WP_CLI::log( $u->ID . "\t" . $u->user_login . "\t" . implode( ', ', array_keys( flxr_2fa_methods_of( $u->ID ) ) ) );
	}
}
