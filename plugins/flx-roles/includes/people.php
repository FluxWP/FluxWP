<?php
/**
 * People (1.8.0): a FluxWP role holder's organization and own bank account.
 *
 * - Organization: user meta `flx_org` (ID). The list comes from the `flxr_orgs` filter (id => name), e.g.
 *   Flux Donate gives its source partners; `flxr_org_create` (name → id or WP_Error) adds one from the
 *   People tab. Without a provider the field is hidden.
 * - Bank account: user meta `flx_iban` (no spaces, upper case) and `flx_iban_holder`. Other packages read
 *   it with flxr_user_bank(), e.g. Flux Chat sends a staff member's own IBAN with the payment messages of
 *   the donations they open.
 *
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

/**
 * Organizations a person can belong to.
 *
 * @return array<int,string> id => name
 */
function flxr_orgs(): array {
	$out = array();
	foreach ( (array) apply_filters( 'flxr_orgs', array() ) as $id => $name ) {
		if ( (int) $id > 0 && is_scalar( $name ) && '' !== trim( (string) $name ) ) {
			$out[ (int) $id ] = trim( (string) $name );
		}
	}
	return $out;
}

/** Does any package give organizations? */
function flxr_orgs_on(): bool {
	return (bool) has_filter( 'flxr_orgs' );
}

/** The person's organization ID (0 = none). */
function flxr_user_org( $user_id ): int {
	return max( 0, (int) get_user_meta( (int) $user_id, 'flx_org', true ) );
}

/** The person's organization name ('' = none or the organization is gone). */
function flxr_user_org_name( $user_id ): string {
	$id = flxr_user_org( $user_id );
	return $id ? (string) ( flxr_orgs()[ $id ] ?? '' ) : '';
}

/** IBAN without spaces, upper case ('' when empty). */
function flxr_iban_clean( $raw ): string {
	return strtoupper( (string) preg_replace( '/[^A-Za-z0-9]/', '', (string) $raw ) );
}

/** Valid IBAN (country code, check digits, mod 97)? */
function flxr_iban_valid( string $iban ): bool {
	if ( ! preg_match( '/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/', $iban ) ) {
		return false;
	}
	$s   = substr( $iban, 4 ) . substr( $iban, 0, 4 );
	$num = '';
	foreach ( str_split( $s ) as $ch ) {
		$num .= ctype_alpha( $ch ) ? (string) ( ord( $ch ) - 55 ) : $ch;
	}
	$mod = 0;
	foreach ( str_split( $num, 7 ) as $part ) {
		$mod = (int) ( (string) $mod . $part ) % 97;
	}
	return 1 === $mod;
}

/** The user who has this IBAN, other than $except (null = nobody): an IBAN belongs to one user only. */
function flxr_iban_owner( string $iban, int $except = 0 ): ?WP_User {
	$iban = flxr_iban_clean( $iban );
	if ( '' === $iban ) {
		return null;
	}
	$ids = get_users(
		array(
			'meta_key'     => 'flx_iban', // phpcs:ignore WordPress.DB.SlowDBQuery
			'meta_value'   => $iban, // phpcs:ignore WordPress.DB.SlowDBQuery
			'exclude'      => $except ? array( $except ) : array(),
			'fields'       => 'ID',
			'number'       => 1,
			'blog_id'      => 0,
		)
	);
	$u = $ids ? get_userdata( (int) $ids[0] ) : false;
	return $u instanceof WP_User ? $u : null;
}

/** IBAN in groups of four (TR12 3456 …). */
function flxr_iban_display( string $iban ): string {
	return trim( chunk_split( flxr_iban_clean( $iban ), 4, ' ' ) );
}

/**
 * The person's own bank account.
 *
 * @return array{holder: string, iban: string} iban '' when none is saved; holder as typed ('' = the payer uses the organization's account holder).
 */
function flxr_user_bank( $user_id ): array {
	$iban   = flxr_iban_clean( get_user_meta( (int) $user_id, 'flx_iban', true ) );
	$holder = trim( (string) get_user_meta( (int) $user_id, 'flx_iban_holder', true ) );
	return array(
		'holder' => '' !== $iban ? $holder : '',
		'iban'   => $iban,
	);
}

/**
 * Saves the person's bank account ('' clears it).
 *
 * @return true|WP_Error
 */
function flxr_set_user_bank( $user_id, $iban, $holder ) {
	$iban = flxr_iban_clean( $iban );
	if ( '' !== $iban && ! flxr_iban_valid( $iban ) ) {
		return new WP_Error( 'flxr_iban', __( 'The IBAN is not valid; check the digits.', 'flx-roles' ) );
	}
	if ( '' === $iban ) {
		delete_user_meta( (int) $user_id, 'flx_iban' );
		delete_user_meta( (int) $user_id, 'flx_iban_holder' );
		return true;
	}
	update_user_meta( (int) $user_id, 'flx_iban', $iban );
	update_user_meta( (int) $user_id, 'flx_iban_holder', sanitize_text_field( (string) $holder ) );
	return true;
}

/**
 * Saves the person's organization (0 clears it).
 *
 * @return true|WP_Error
 */
function flxr_set_user_org( $user_id, $org ) {
	$org = max( 0, (int) $org );
	if ( $org && ! isset( flxr_orgs()[ $org ] ) ) {
		return new WP_Error( 'flxr_org', __( 'Unknown organization.', 'flx-roles' ) );
	}
	if ( $org ) {
		update_user_meta( (int) $user_id, 'flx_org', $org );
	} else {
		delete_user_meta( (int) $user_id, 'flx_org' );
	}
	return true;
}

/* Profile: organization and bank account under the WhatsApp number (administrators write, the person reads). */
function flxr_people_profile_field( $user ) {
	if ( ! $user instanceof WP_User ) {
		return;
	}
	$can  = current_user_can( 'promote_users' );
	$bank = flxr_user_bank( $user->ID );
	$org  = flxr_user_org( $user->ID );
	if ( ! $can && '' === $bank['iban'] && ! $org ) {
		return;
	}
	$ro = $can ? '' : ' readonly';
	echo '<h2 id="flx-org" data-flxa-tab="staff">' . esc_html__( 'Organization and bank account', 'flx-roles' ) . '</h2><table class="form-table" role="presentation">';
	if ( flxr_orgs_on() ) {
		echo '<tr><th scope="row"><label for="flxr-org">' . esc_html__( 'Organization', 'flx-roles' ) . '</label></th><td>';
		if ( $can ) {
			echo '<select id="flxr-org" name="flxr_org"><option value="0">' . esc_html__( 'None', 'flx-roles' ) . '</option>';
			foreach ( flxr_orgs() as $id => $name ) {
				echo '<option value="' . esc_attr( (string) $id ) . '"' . selected( $org, $id, false ) . '>' . esc_html( $name ) . '</option>';
			}
			echo '</select>';
		} else {
			echo '<input type="text" id="flxr-org" class="regular-text" value="' . esc_attr( flxr_user_org_name( $user->ID ) ) . '" readonly>';
		}
		echo '</td></tr>';
	}
	if ( $can ) {
		wp_nonce_field( 'flxr_people_' . $user->ID, 'flxr_people_nonce' );
	}
	echo '<tr><th scope="row"><label for="flxr-iban">IBAN</label></th><td><input type="text" id="flxr-iban" name="flxr_iban" class="regular-text" value="' . esc_attr( flxr_iban_display( $bank['iban'] ) ) . '" placeholder="TR00 0000 0000 0000 0000 0000 00" autocomplete="off"' . $ro . '></td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput
	echo '<tr><th scope="row"><label for="flxr-iban-holder">' . esc_html__( 'Account holder', 'flx-roles' ) . '</label></th><td><input type="text" id="flxr-iban-holder" name="flxr_iban_holder" class="regular-text" value="' . esc_attr( $bank['holder'] ) . '"' . $ro . '>'; // phpcs:ignore WordPress.Security.EscapeOutput
	echo '<p class="description">' . esc_html__( 'Sent with the payment link of the donations this person opens, so the transfer goes to the account they use.', 'flx-roles' ) . '</p></td></tr>';
	echo '</table>';
}
add_action( 'show_user_profile', 'flxr_people_profile_field', 9 );
add_action( 'edit_user_profile', 'flxr_people_profile_field', 9 );

function flxr_people_profile_save( $user_id ) {
	if ( ! isset( $_POST['flxr_people_nonce'] ) || ! current_user_can( 'promote_users' ) || ! current_user_can( 'edit_user', $user_id ) ) {
		return;
	}
	check_admin_referer( 'flxr_people_' . $user_id, 'flxr_people_nonce' );
	$errs = array();
	if ( isset( $_POST['flxr_org'] ) ) {
		$errs[] = flxr_set_user_org( $user_id, absint( wp_unslash( $_POST['flxr_org'] ) ) );
	}
	$errs[] = flxr_set_user_bank( $user_id, sanitize_text_field( wp_unslash( $_POST['flxr_iban'] ?? '' ) ), sanitize_text_field( wp_unslash( $_POST['flxr_iban_holder'] ?? '' ) ) );
	foreach ( $errs as $r ) {
		if ( is_wp_error( $r ) ) {
			add_action(
				'user_profile_update_errors',
				function ( $errors ) use ( $r ) {
					$errors->add( $r->get_error_code(), $r->get_error_message() );
				}
			);
		}
	}
}
add_action( 'personal_options_update', 'flxr_people_profile_save' );
add_action( 'edit_user_profile_update', 'flxr_people_profile_save' );

/* Flux Admin profile (1.12.0+): the organization as a chip on the summary card; the IBAN stays in the Staff tab. */
add_filter(
	'flxa_profile_summary',
	static function ( $chips, $user ) {
		$chips = is_array( $chips ) ? $chips : array();
		if ( ! $user instanceof WP_User ) {
			return $chips;
		}
		$org = flxr_user_org_name( $user->ID );
		if ( '' !== $org ) {
			$chips[] = array(
				'label' => __( 'Organization', 'flx-roles' ),
				'value' => $org,
				'icon'  => 'building',
			);
		}
		return $chips;
	},
	10,
	2
);

/* 1.9.0 Users screen: a user added or changed anywhere (WordPress profile, WooCommerce, CRM …) shows at once. */
foreach ( array( 'user_register', 'profile_update', 'deleted_user', 'set_user_role', 'add_user_role', 'remove_user_role' ) as $flxr_hook ) {
	add_action( $flxr_hook, array( 'FLXR_Roles_Service', 'users_changed' ) );
}
unset( $flxr_hook );
