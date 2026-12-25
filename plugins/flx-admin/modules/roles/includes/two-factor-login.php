<?php
/**
 * Two-step verification at sign-in: wp-login.php?action=flxr_2fa asks for the code, ?action=flxr_2fa_setup has a person
 * whose role requires it turn a method on. Every sign-in form ends here: WordPress, WooCommerce (also in the theme's
 * sign-in window), Google, the Flux App's browser sign-in and the "session expired" window of the panel.
 *
 * @flx-lazy login_redirect, woocommerce_login_redirect, woocommerce_registration_redirect, wp_login, secure_signon_cookie, application_password_did_authenticate, authenticate, login_form_flxr_2fa, login_form_flxr_2fa_setup, wp_ajax_flxr_2fa, wp_ajax_nopriv_flxr_2fa
 * @flx-lazy-order 32
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/two-factor.php';
require_once __DIR__ . '/two-factor-account.php';

/** Address of a step ('verify' or 'setup'), then $to. */
function flxr_2fa_url__lazy( string $state, string $to = '' ): string {
	$args = array( 'action' => 'setup' === $state ? 'flxr_2fa_setup' : 'flxr_2fa' );
	if ( '' !== $to ) {
		$args['redirect_to'] = rawurlencode( $to );
	}
	return add_query_arg( $args, site_url( 'wp-login.php', 'login' ) );
}

/* ------------------------------------------------------------------ after the password */

/** What the person who just signed in in this request still has to do: '', 'verify' or 'setup'. */
function flxr_2fa_after_login( WP_User $user ): string {
	if ( ! flxr_2fa_on() ) {
		return '';
	}
	if ( flxr_2fa_methods_of( $user->ID ) ) {
		return flxr_2fa_fresh() ? 'verify' : '';
	}
	$due = flxr_2fa_due( $user );
	return $due && time() >= $due ? 'setup' : '';
}

/**
 * @param mixed $to   Where the form wants to go.
 * @param mixed $user Signed-in user.
 * @return mixed
 */
function flxr_2fa_redirect( $to, $user ) {
	$state = $user instanceof WP_User ? flxr_2fa_after_login( $user ) : '';
	if ( '' === $state ) {
		return $to;
	}
	add_filter( 'admin_email_check_interval', '__return_zero' ); // WordPress would ask for the admin e-mail first, on a page that needs a finished sign-in.
	return flxr_2fa_url( $state, is_string( $to ) ? $to : '' );
}
add_filter( 'login_redirect', static fn( $to, $requested, $user ) => flxr_2fa_redirect( $to, $user ), 1000, 3 );
add_filter( 'woocommerce_login_redirect', static fn( $to, $user ) => flxr_2fa_redirect( $to, $user ), 1000, 2 );
add_filter( 'woocommerce_registration_redirect', static fn( $to ) => flxr_2fa_redirect( $to, wp_get_current_user() ), 1000 );

/* The panel's "session expired" window shows its own "signed in" page without a redirect: go to the code from here. */
add_action(
	'wp_login',
	static function ( $login, $user ) {
		if ( ! isset( $_REQUEST['interim-login'] ) || 'wp-login.php' !== ( $GLOBALS['pagenow'] ?? '' ) || ! $user instanceof WP_User ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		$state = flxr_2fa_after_login( $user );
		if ( '' !== $state ) {
			wp_safe_redirect( add_query_arg( 'interim-login', '1', flxr_2fa_url( $state ) ) );
			exit;
		}
	},
	PHP_INT_MAX,
	2
);

/* ------------------------------------------------------------------ password without a browser */

/** wp_signon() ends in a cookie, and the cookie waits for the code. */
function flxr_2fa_signing_on( bool $set = false ): bool {
	static $on = false;
	$on        = $on || $set;
	return $on;
}
add_filter(
	'secure_signon_cookie',
	static function ( $secure ) {
		flxr_2fa_signing_on( true );
		return $secure;
	}
);
/** Whose application password opened the sign-in that runs now (0 = none). One request can sign in several people (XML-RPC system.multicall). */
function flxr_2fa_app_password( ?int $set = null ): int {
	static $id = 0;
	if ( null !== $set ) {
		$id = $set;
	}
	return $id;
}
add_action(
	'application_password_did_authenticate',
	static function ( $user ) {
		flxr_2fa_app_password( $user instanceof WP_User ? (int) $user->ID : 0 );
	}
);
add_filter(
	'authenticate',
	static function ( $user ) {
		flxr_2fa_app_password( 0 );
		return $user;
	},
	0
);
/* XML-RPC and API logins with the account password have no place for a code. Application passwords stay: they are made in a signed-in session. */
add_filter(
	'authenticate',
	static function ( $user ) {
		$api = ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST ) || ( defined( 'REST_REQUEST' ) && REST_REQUEST && ! flxr_2fa_signing_on() );
		if ( ! $api || ! $user instanceof WP_User || flxr_2fa_app_password() === (int) $user->ID || ! flxr_2fa_needed( $user ) ) {
			return $user;
		}
		return new WP_Error( 'flxr_2fa_api', __( 'This account uses two-step verification. Use an application password here.', 'flx-roles' ), array( 'status' => 403 ) );
	},
	1000
);

/* ------------------------------------------------------------------ shared by the two pages */

add_action( 'login_form_flxr_2fa', 'flxr_2fa_verify_screen' );
add_action( 'login_form_flxr_2fa_setup', 'flxr_2fa_setup_screen' );

/** Where to go when done. */
function flxr_2fa_target_url( WP_User $user ): string {
	$to = isset( $_REQUEST['redirect_to'] ) ? wp_validate_redirect( esc_url_raw( (string) wp_unslash( $_REQUEST['redirect_to'] ) ), '' ) : ''; // phpcs:ignore WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	return '' !== $to ? $to : ( flxr_2fa_is_staff( $user ) && flxr_panel_allowed( $user ) ? admin_url() : flxr_account_url() );
}

/**
 * The person this browser still has to verify or set up; sends everybody else where they belong.
 */
function flxr_2fa_screen_user( string $state ): WP_User {
	nocache_headers();
	$me = wp_get_current_user();
	$s  = flxr_2fa_session();
	if ( $s && $s['state'] === $state ) {
		$user = get_userdata( $s['id'] );
		if ( $user instanceof WP_User ) {
			switch_to_user_locale( $user->ID );
			return $user;
		}
	}
	if ( $s && in_array( $s['state'], array( 'verify', 'setup' ), true ) ) {
		$url = flxr_2fa_url( $s['state'], isset( $_REQUEST['redirect_to'] ) ? (string) wp_unslash( $_REQUEST['redirect_to'] ) : '' ); // phpcs:ignore WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	} else {
		$url = $me->exists() ? flxr_2fa_target_url( $me ) : wp_login_url( isset( $_REQUEST['redirect_to'] ) ? esc_url_raw( (string) wp_unslash( $_REQUEST['redirect_to'] ) ) : '' ); // phpcs:ignore WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	}
	wp_safe_redirect( $url );
	exit;
}

/** "Use another account": ends the half-done sign-in. */
function flxr_2fa_cancel( WP_User $user ): void {
	$s = flxr_2fa_session( $user->ID );
	if ( $s ) {
		WP_Session_Tokens::get_instance( $user->ID )->destroy( $s['token'] );
	}
	wp_clear_auth_cookie();
	wp_safe_redirect( wp_login_url() );
	exit;
}

function flxr_2fa_interim(): bool {
	return isset( $_REQUEST['interim-login'] ); // phpcs:ignore WordPress.Security.NonceVerification
}

/** Signed in completely: on to the target, or close the "session expired" window. */
function flxr_2fa_finish( WP_User $user ): void {
	if ( flxr_2fa_interim() ) {
		$GLOBALS['interim_login'] = 'success'; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- wp-login.php's own flag: the panel closes the window.
		login_header( '', '<p class="message">' . esc_html__( 'You have signed in.', 'flx-roles' ) . '</p>' );
		login_footer();
		exit;
	}
	wp_safe_redirect( flxr_2fa_target_url( $user ) );
	exit;
}

function flxr_2fa_page_assets(): void {
	add_filter( 'login_body_class', static fn( $c ) => array_merge( (array) $c, array( 'flx2fa-login' ) ) );
	add_action( 'login_enqueue_scripts', 'flxr_2fa_enqueue', 30 );
}

/* ------------------------------------------------------------------ the code */

function flxr_2fa_verify_screen(): void {
	$user    = flxr_2fa_screen_user( 'verify' );
	$usable  = flxr_2fa_usable( $user->ID );
	$choices = $usable;
	if ( flxr_2fa_data( $user->ID )['backup'] ) {
		$choices[] = 'backup';
	}
	// phpcs:disable WordPress.Security.NonceVerification -- the nonce of a sent form is checked below.
	$method = sanitize_key( wp_unslash( $_REQUEST['method'] ?? '' ) );
	$method = in_array( $method, $choices, true ) ? $method : (string) ( $usable[0] ?? 'backup' );
	$error  = null;
	$wait   = 0;
	$sends  = ! in_array( $method, array( 'totp', 'backup' ), true );
	if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
		$do = sanitize_key( wp_unslash( $_POST['do'] ?? '' ) );
		if ( ! wp_verify_nonce( sanitize_key( wp_unslash( $_POST['flx2fa_nonce'] ?? '' ) ), 'flxr_2fa_' . $user->ID ) ) {
			$error = new WP_Error( 'flxr_2fa_page', __( 'The page has expired. Try again.', 'flx-roles' ) );
		} elseif ( 'cancel' === $do ) {
			flxr_2fa_cancel( $user );
		} elseif ( 'send' !== $do ) {
			$r = flxr_2fa_check( $user->ID, $method, sanitize_text_field( wp_unslash( $_POST['code'] ?? '' ) ) );
			if ( true === $r ) {
				flxr_2fa_pass( $user->ID );
				if ( ! empty( $_POST['trust'] ) ) {
					flxr_2fa_trust_device( $user->ID );
				}
				do_action( 'flx_user_2fa_passed', $user->ID, $method );
				flxr_2fa_finish( $user );
			}
			$error = $r;
		}
	}
	// phpcs:enable
	if ( $sends ) { // The first view sends the code; a reload within the pause does not send another one.
		$sent = null === $error ? flxr_2fa_send( $user->ID, 'use', $method, flxr_2fa_target( $user->ID, $method ) ) : 0;
		if ( is_wp_error( $sent ) ) {
			$error = $sent;
		} else {
			$wait = $sent;
		}
	}
	flxr_2fa_page_assets();
	login_header( __( 'Two-step verification', 'flx-roles' ), '', $error );
	$to   = isset( $_REQUEST['redirect_to'] ) ? esc_url_raw( (string) wp_unslash( $_REQUEST['redirect_to'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	$self = flxr_2fa_url( 'verify', $to );
	$self = flxr_2fa_interim() ? add_query_arg( 'interim-login', '1', $self ) : $self;
	$cat  = flxr_2fa_catalog();
	$days = flxr_2fa_settings()['trusted_days'];
	$mask = $sends ? flxr_2fa_mask( flxr_2fa_target( $user->ID, $method ) ) : '';
	if ( 'totp' === $method ) {
		$lead = __( 'Enter the 6-digit code shown in your authenticator app.', 'flx-roles' );
	} elseif ( 'backup' === $method ) {
		$lead = __( 'Enter one of the backup codes you saved. Each code works once.', 'flx-roles' );
	} else {
		/* translators: %s: masked e-mail address or phone number */
		$lead = sprintf( __( 'Enter the 6-digit code we sent to %s.', 'flx-roles' ), $mask );
	}
	?>
<form method="post" class="flx2fa-form" id="flx2fa-form" action="<?php echo esc_url( add_query_arg( 'method', $method, $self ) ); ?>">
	<div class="flx2fa-head">
		<span class="flx2fa-badge"><?php echo flxr_2fa_icon( 'backup' === $method ? 'key' : $cat[ $method ]['icon'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- own SVG. ?></span>
		<h2><?php esc_html_e( 'Two-step verification', 'flx-roles' ); ?></h2>
		<p><?php echo esc_html( $lead ); ?></p>
	</div>
	<?php wp_nonce_field( 'flxr_2fa_' . $user->ID, 'flx2fa_nonce', false ); ?>
	<label class="screen-reader-text" for="flx2fa-code"><?php esc_html_e( 'Verification code', 'flx-roles' ); ?></label>
	<?php if ( 'backup' === $method ) : ?>
	<input class="input flx2fa-code is-backup" id="flx2fa-code" name="code" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="xxxx-xxxx-xxxx" maxlength="20" required autofocus>
	<?php else : ?>
	<input class="input flx2fa-code" id="flx2fa-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]*" placeholder="000000" maxlength="7" required autofocus>
	<?php endif; ?>
	<?php if ( $days > 0 ) : ?>
	<label class="flx2fa-trust"><input type="checkbox" name="trust" value="1"> <span>
		<?php
		/* translators: %s: number of days */
		echo esc_html( sprintf( _n( 'Do not ask on this device for %s day', 'Do not ask on this device for %s days', $days, 'flx-roles' ), number_format_i18n( $days ) ) );
		?>
	</span></label>
	<?php endif; ?>
	<button type="submit" name="do" value="verify" class="button button-primary button-large flx2fa-go"><?php esc_html_e( 'Verify', 'flx-roles' ); ?></button>
	<?php if ( $sends ) : ?>
	<button type="submit" name="do" value="send" formnovalidate class="flx2fa-link" data-wait="<?php echo esc_attr( (string) $wait ); ?>"><?php esc_html_e( 'Send a new code', 'flx-roles' ); ?></button>
	<?php endif; ?>
</form>
	<?php
	$others = array_values( array_diff( $choices, array( $method ) ) );
	if ( $others ) {
		echo '<div class="flx2fa-others"><p>' . esc_html__( 'Try another way', 'flx-roles' ) . '</p>';
		foreach ( $others as $key ) {
			$label = 'backup' === $key ? __( 'Backup code', 'flx-roles' ) : $cat[ $key ]['label'];
			$hint  = in_array( $key, array( 'totp', 'backup' ), true ) ? '' : flxr_2fa_mask( flxr_2fa_target( $user->ID, $key ) );
			echo '<a class="flx2fa-other" href="' . esc_url( add_query_arg( 'method', $key, $self ) ) . '">' . flxr_2fa_icon( 'backup' === $key ? 'key' : $cat[ $key ]['icon'] ) // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- own SVG.
				. '<span>' . esc_html( $label ) . ( '' !== $hint ? '<small>' . esc_html( $hint ) . '</small>' : '' ) . '</span>' . flxr_2fa_icon( 'next' ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- own SVG.
		}
		echo '</div>';
	}
	flxr_2fa_cancel_form( $user, $self );
	login_footer( 'flx2fa-code' );
	exit;
}

function flxr_2fa_cancel_form( WP_User $user, string $action ): void {
	echo '<form method="post" class="flx2fa-cancel" action="' . esc_url( $action ) . '">';
	wp_nonce_field( 'flxr_2fa_' . $user->ID, 'flx2fa_nonce', false );
	echo '<button type="submit" name="do" value="cancel" class="flx2fa-link">' . esc_html__( 'Sign in with another account', 'flx-roles' ) . '</button></form>';
}

/* ------------------------------------------------------------------ required: turn a method on before going on */

function flxr_2fa_setup_screen(): void {
	$user = flxr_2fa_screen_user( 'setup' );
	if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) && isset( $_POST['flx2fa_nonce'] ) && wp_verify_nonce( sanitize_key( wp_unslash( $_POST['flx2fa_nonce'] ) ), 'flxr_2fa_' . $user->ID ) ) {
		flxr_2fa_cancel( $user );
	}
	flxr_2fa_page_assets();
	add_filter( 'login_body_class', static fn( $c ) => array_merge( (array) $c, array( 'is-setup' ) ) );
	login_header( __( 'Set up two-step verification', 'flx-roles' ) );
	echo '<div class="flx2fa-page"><div class="flx2fa-head"><span class="flx2fa-badge">' . flxr_2fa_icon( 'shield' ) . '</span><h2>' . esc_html__( 'Protect your account', 'flx-roles' ) . '</h2><p>' . esc_html__( 'Your role requires two-step verification. Choose a method to continue.', 'flx-roles' ) . '</p></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- own SVG.
	echo flxr_2fa_mount( $user, flxr_2fa_interim() ? add_query_arg( 'interim-login', '1', flxr_2fa_url( 'verify' ) ) : flxr_2fa_target_url( $user ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped inside.
	echo '</div>';
	flxr_2fa_cancel_form( $user, flxr_2fa_url( 'setup' ) );
	login_footer();
	exit;
}

/* ------------------------------------------------------------------ the cards' requests */

add_action( 'wp_ajax_flxr_2fa', 'flxr_2fa_ajax' );
add_action( 'wp_ajax_nopriv_flxr_2fa', 'flxr_2fa_ajax' ); // A person who still has to set it up is "nobody" until then.

function flxr_2fa_ajax(): void {
	nocache_headers();
	$me = wp_get_current_user();
	if ( ! $me->exists() ) {
		$s  = flxr_2fa_session();
		$me = $s && 'setup' === $s['state'] ? get_userdata( $s['id'] ) : null;
	}
	if ( ! $me instanceof WP_User || ! check_ajax_referer( 'flxr_2fa_cards', 'nonce', false ) ) {
		wp_send_json( array( 'error' => __( 'The page has expired. Reload it and try again.', 'flx-roles' ), 'code' => 'expired' ), 403 );
	}
	if ( ! flxr_2fa_can_use( $me ) || ! flxr_2fa_session( $me->ID ) ) { // Only a signed-in browser, not an API key.
		wp_send_json( array( 'error' => __( 'Two-step verification is not available for your account.', 'flx-roles' ), 'code' => 'off' ), 403 );
	}
	switch_to_user_locale( $me->ID );
	$op     = sanitize_key( wp_unslash( $_POST['op'] ?? '' ) );
	$method = sanitize_key( wp_unslash( $_POST['method'] ?? '' ) );
	$code   = sanitize_text_field( wp_unslash( $_POST['code'] ?? '' ) );
	$phone  = flxr_normalize_phone( sanitize_text_field( wp_unslash( $_POST['phone'] ?? '' ) ) );
	$id     = (int) $me->ID;
	$out    = array();
	$r      = true;
	if ( in_array( $op, array( 'start', 'confirm', 'remove', 'backup' ), true ) && ! flxr_2fa_recent( $id ) ) {
		wp_send_json( array( 'code' => 'verify', 'error' => __( 'Confirm that it is you first.', 'flx-roles' ) ), 403 );
	}
	switch ( $op ) {
		case 'state':
			break;
		case 'start':
			if ( ! flxr_2fa_offered( $method ) ) {
				$r = new WP_Error( 'flxr_2fa_method', __( 'This method is not available.', 'flx-roles' ) );
			} elseif ( 'totp' === $method ) {
				$secret = flxr_2fa_new_secret( $id );
				$out    = array( 'secret' => flxr_2fa_base32( $secret ), 'uri' => flxr_2fa_uri( $me, $secret ) );
			} elseif ( 'email' !== $method && '' === $phone ) {
				$r = new WP_Error( 'flxr_2fa_phone', __( 'Enter a valid phone number with its country code.', 'flx-roles' ) );
			} else {
				$target = 'email' === $method ? strtolower( (string) $me->user_email ) : $phone;
				$r      = flxr_2fa_send( $id, 'new', $method, $target );
				$out    = array( 'wait' => is_int( $r ) ? $r : 0, 'target' => flxr_2fa_mask( $target ) );
			}
			break;
		case 'confirm':
			$r = flxr_2fa_turn_on( $id, $method, $code, $phone );
			if ( is_array( $r ) ) {
				$out['codes'] = $r;
				flxr_2fa_pass( $id );
				wp_set_current_user( $id ); // Signed in completely from here on; the next nonce is theirs.
			}
			break;
		case 'primary':
			$d = flxr_2fa_data( $id );
			if ( isset( $d['methods'][ $method ] ) ) {
				$d['primary'] = $method;
				flxr_2fa_save( $id, $d );
			}
			break;
		case 'remove':
			$r = flxr_2fa_turn_off( $id, $method );
			break;
		case 'backup':
			$out['codes'] = flxr_2fa_backup_renew( $id );
			break;
		case 'forget':
			delete_user_meta( $id, 'flx_2fa_devices' );
			break;
		case 'ask':
			$r   = in_array( $method, flxr_2fa_usable( $id ), true ) ? flxr_2fa_send( $id, 'use', $method, flxr_2fa_target( $id, $method ) ) : new WP_Error( 'flxr_2fa_method', __( 'This method is not available.', 'flx-roles' ) );
			$out = array( 'wait' => is_int( $r ) ? $r : 0, 'target' => flxr_2fa_mask( flxr_2fa_target( $id, $method ) ) );
			break;
		case 'verify':
			// Without a method yet, the account password confirms the person.
			$r = 'password' === $method ? flxr_2fa_check_password( $me, (string) wp_unslash( $_POST['code'] ?? '' ) ) : flxr_2fa_check( $id, $method, $code ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- a password is compared as typed.
			if ( true === $r ) {
				flxr_2fa_pass( $id );
			}
			break;
		case 'later':
			update_user_meta( $id, 'flx_2fa_remind', time() + WEEK_IN_SECONDS );
			break;
		default:
			$r = new WP_Error( 'flxr_2fa_op', 'Unknown operation.' );
	}
	if ( is_wp_error( $r ) ) {
		$status = $r->get_error_data();
		wp_send_json( array( 'error' => $r->get_error_message(), 'code' => $r->get_error_code() ), is_array( $status ) ? (int) ( $status['status'] ?? 400 ) : 400 );
	}
	wp_send_json( $out + array( 'state' => flxr_2fa_view( $me ), 'nonce' => wp_create_nonce( 'flxr_2fa_cards' ) ) );
}
