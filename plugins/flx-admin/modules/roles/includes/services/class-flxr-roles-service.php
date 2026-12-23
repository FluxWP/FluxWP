<?php
/**
 * Roles and access: the one place that reads and changes FluxWP roles, their capabilities, their people
 * and the page settings. GraphQL and Flux AI call this.
 * Permission checks stay with the caller (manage_options; promote_users for people), as before.
 *
 * Errors are WP_Error with `graphql_code` INVALID_INPUT / NOT_FOUND and the input `field`.
 *
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/access.php';
require_once dirname( __DIR__ ) . '/account.php';
require_once dirname( __DIR__ ) . '/people.php';
require_once dirname( __DIR__ ) . '/phone.php';
require_once dirname( __DIR__ ) . '/referral.php';
require_once dirname( __DIR__ ) . '/status.php';

/**
 * @phpstan-type FlxrSaveRole array{key: string, capabilities?: list<string>|null, home?: string|null}
 */
final class FLXR_Roles_Service {

	public const CACHE_TAG = 'flx-roles:roles';

	/** Highest number of people a role lists (screen limit). */
	public const MEMBERS_MAX = 300;

	/**
	 * Role keys in priority order.
	 *
	 * @return list<string>
	 */
	public static function role_keys(): array {
		return array_map( 'strval', array_keys( self::raw_roles() ) );
	}

	/**
	 * Every role Flux Roles manages.
	 *
	 * @return list<FLXR_Role>
	 */
	public static function roles(): array {
		$counts = count_users();
		$avail  = $counts['avail_roles'];
		$out    = array();
		foreach ( self::role_keys() as $key ) {
			$out[] = self::build_role( $key, is_numeric( $avail[ $key ] ?? null ) ? (int) $avail[ $key ] : 0 );
		}
		return $out;
	}

	public static function role( string $key ): ?FLXR_Role {
		if ( ! in_array( $key, self::role_keys(), true ) ) {
			return null;
		}
		foreach ( self::roles() as $r ) {
			if ( $r->key === $key ) {
				return $r;
			}
		}
		return null;
	}

	/**
	 * Capability table groups.
	 *
	 * @return list<FLXR_Capability_Group>
	 */
	public static function groups(): array {
		$out = array();
		foreach ( self::raw_catalog() as $gkey => $g ) {
			$active = ! empty( $g['active'] );
			$caps   = array();
			foreach ( self::group_caps( $g ) as $cap => $c ) {
				$caps[] = new FLXR_Capability(
					$cap,
					self::str( $c['label'] ?? $cap ),
					! empty( $c['locked'] ),
					! empty( $c['warn'] ),
					$active && ! empty( $c['new'] ) && ! flxr_cap_supported( $cap ),
				);
			}
			$plugin = self::str( $g['plugin'] ?? '' );
			$out[]  = new FLXR_Capability_Group( (string) $gkey, self::str( $g['label'] ?? $gkey ), '' !== $plugin ? $plugin : null, $active, $caps );
		}
		return $out;
	}

	/**
	 * Every catalog capability: [ cap => [ label, group label ] ].
	 *
	 * @return array<string,array{label:string,group:string}>
	 */
	public static function capability_labels(): array {
		$out = array();
		foreach ( self::raw_catalog() as $g ) {
			foreach ( self::group_caps( $g ) as $cap => $c ) {
				$out[ $cap ] = array(
					'label' => self::str( $c['label'] ?? $cap ),
					'group' => self::str( $g['label'] ?? '' ),
				);
			}
		}
		return $out;
	}

	public static function config(): FLXR_Config {
		$choices = array();
		foreach ( self::raw_home_choices() as $k => $ch ) {
			$choices[] = new FLXR_Home_Choice( $k, $ch );
		}
		return new FLXR_Config(
			self::referral_days(),
			$choices,
			admin_url( 'user-new.php' ),
			null, // The permissions table is this screen's own table since Flux Admin 1.20.0 (no separate tab).
		);
	}

	/**
	 * People in a role, by display name.
	 *
	 * @return array{items: list<FLXR_Member>, total: int}
	 */
	public static function members( string $role, int $offset, int $limit ): array {
		if ( ! in_array( $role, self::role_keys(), true ) ) {
			return array(
				'items' => array(),
				'total' => 0,
			);
		}
		$offset = max( 0, min( $offset, self::MEMBERS_MAX ) );
		$limit  = max( 0, min( $limit, self::MEMBERS_MAX - $offset ) );
		$q      = new WP_User_Query(
			array(
				'role'            => $role,
				'flxr_any_status' => true,
				'orderby'     => 'display_name',
				'order'       => 'ASC',
				'number'      => max( 1, $limit ),
				'offset'      => $offset,
				'count_total' => true,
			)
		);
		$items = array();
		foreach ( $limit > 0 ? (array) $q->get_results() : array() as $u ) {
			if ( $u instanceof WP_User ) {
				$items[] = self::member( $u );
			}
		}
		return array(
			'items' => $items,
			'total' => min( self::MEMBERS_MAX, $q->get_total() ),
		);
	}

	public static function member( WP_User $u ): FLXR_Member {
		$phone = self::str( flxr_user_phone( $u->ID ) );
		$link  = user_can( $u, FLXR_CAP_REF ) ? self::str( flxr_ref_link( $u->ID ) ) : '';
		$role  = self::str( flxr_user_role( $u ) );
		$bank  = flxr_user_bank( $u->ID );
		$org   = flxr_user_org( $u->ID );
		$active = flxr_user_active( $u->ID );
		return new FLXR_Member(
			(int) $u->ID,
			$u->display_name,
			$u->user_email,
			$phone,
			self::str( get_edit_user_link( $u->ID ) ),
			$link,
			self::str( $u->first_name ),
			self::str( $u->last_name ),
			$role,
			'' !== $role ? self::role_label( $role ) : '',
			$org,
			$org ? self::str( flxr_orgs()[ $org ] ?? '' ) : '',
			$bank['iban'],
			$bank['holder'],
			user_can( $u, 'manage_options' ) || in_array( 'administrator', (array) $u->roles, true ),
			self::str( $u->user_login ),
			self::str( $u->user_registered ),
			'' !== $role ? $role : self::str( array_values( (array) $u->roles )[0] ?? '' ),
			self::role_names( $u ),
			self::delete_url( $u ),
			get_current_user_id() === (int) $u->ID,
			$active,
			$active ? 0 : flxr_user_inactive_since( $u->ID ),
			flxr_user_last_login( $u->ID ),
			flxr_user_last_seen( $u->ID ),
			flxr_status_blocker( $u, ! $active ),
			self::access( $u, 'panel' ),
			self::access( $u, 'app' ),
			flxr_must_change_password( $u->ID ),
			get_current_user_id() === (int) $u->ID ? __( 'Change your own access and password on your profile.', 'flx-roles' ) : flxr_access_blocker( $u ),
		);
	}

	private static function access( WP_User $u, string $which ): FLXR_Access {
		$a = flxr_access_state( $u, $which );
		return new FLXR_Access( $a['default'], $a['override'], $a['effective'], $a['fixed'] );
	}

	/**
	 * Sets panel / app access of many users ('on', 'off', '' = as the role; null = unchanged).
	 *
	 * @param list<int> $ids User IDs (at most 500).
	 * @return array{changed: int, skipped: list<string>}
	 */
	public static function set_users_access( array $ids, ?string $panel, ?string $app ): array {
		$changed = 0;
		$skipped = array();
		foreach ( array_slice( array_unique( array_map( 'intval', $ids ) ), 0, 500 ) as $id ) {
			$u = $id > 0 ? get_userdata( $id ) : false;
			if ( ! $u instanceof WP_User ) {
				continue;
			}
			$ok = true;
			foreach ( array( 'panel' => $panel, 'app' => $app ) as $which => $value ) {
				if ( null === $value ) {
					continue;
				}
				if ( 'panel' === $which && flxr_access_state( $u, 'panel' )['fixed'] ) {
					continue;
				}
				if ( flxr_set_access( $u->ID, $which, $value ) instanceof WP_Error ) {
					$ok = false;
				}
			}
			if ( $ok ) {
				++$changed;
			} else {
				$skipped[] = $u->display_name;
			}
		}
		self::changed();
		return array(
			'changed' => $changed,
			'skipped' => $skipped,
		);
	}

	/**
	 * Password help for many users: a temporary password (must be changed at the next sign-in) and/or the sign-in
	 * details sent by WhatsApp or e-mail (with the temporary password, or a link to choose one).
	 *
	 * @param list<int> $ids      User IDs (at most 200).
	 * @param string    $password Temporary password ('' = none; then $send sends a link to choose one).
	 * @param string    $send     'whatsapp', 'email' or ''.
	 * @return array{changed: int, skipped: list<string>}
	 */
	public static function users_password( array $ids, string $password, string $send ): array {
		$changed = 0;
		$skipped = array();
		$send    = in_array( $send, array( 'whatsapp', 'email' ), true ) ? $send : '';
		foreach ( array_slice( array_unique( array_map( 'intval', $ids ) ), 0, 200 ) as $id ) {
			$u = $id > 0 ? get_userdata( $id ) : false;
			if ( ! $u instanceof WP_User ) {
				continue;
			}
			$r = '' !== $password ? flxr_set_temp_password( $u->ID, $password ) : true;
			if ( true === $r && '' !== $send ) {
				$r = flxr_send_login( $u->ID, $send, $password );
			}
			if ( $r instanceof WP_Error ) {
				$skipped[] = $u->display_name . ': ' . $r->get_error_message();
			} else {
				++$changed;
			}
		}
		self::changed();
		return array(
			'changed' => $changed,
			'skipped' => $skipped,
		);
	}

	/**
	 * Names of the user's WordPress roles, in the user's language.
	 *
	 * @return list<string>
	 */
	private static function role_names( WP_User $u ): array {
		$names = wp_roles()->role_names;
		$out   = array();
		foreach ( (array) $u->roles as $r ) {
			$r     = self::str( $r );
			$out[] = in_array( $r, self::role_keys(), true ) ? self::role_label( $r ) : translate_user_role( self::str( $names[ $r ] ?? $r ) );
		}
		return $out;
	}

	/** WordPress "delete user" page (it asks what to do with the user's content); '' when not allowed. */
	private static function delete_url( WP_User $u ): string {
		if ( is_multisite() || get_current_user_id() === (int) $u->ID || ! current_user_can( 'delete_user', $u->ID ) ) {
			return '';
		}
		return add_query_arg(
			array(
				'action'   => 'delete',
				'user'     => (int) $u->ID,
				'_wpnonce' => wp_create_nonce( 'bulk-users' ),
			),
			admin_url( 'users.php' )
		);
	}

	/**
	 * Every WordPress role for the Users screen: name, user count, FluxWP or not, whether the viewer may give it.
	 * FluxWP roles first (priority order), then the others as WordPress lists them.
	 *
	 * @return list<FLXR_User_Role>
	 */
	public static function user_roles(): array {
		if ( ! function_exists( 'get_editable_roles' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		$counts   = count_users();
		$avail    = $counts['avail_roles'];
		$editable = array_map( 'strval', array_keys( (array) get_editable_roles() ) );
		$flux     = self::role_keys();
		$names    = (array) wp_roles()->role_names;
		$keys     = array_values( array_unique( array_merge( array_values( array_intersect( $flux, array_map( 'strval', array_keys( $names ) ) ) ), array_map( 'strval', array_keys( $names ) ) ) ) );
		$out      = array();
		foreach ( $keys as $k ) {
			$is_flux = in_array( $k, $flux, true );
			$out[]   = new FLXR_User_Role(
				$k,
				$is_flux ? self::role_label( $k ) : translate_user_role( self::str( $names[ $k ] ?? $k ) ),
				(int) ( $avail[ $k ] ?? 0 ),
				$is_flux,
				in_array( $k, $editable, true ),
			);
		}
		return $out;
	}

	/** Every user on the site (Users screen total). */
	public static function user_total(): int {
		$c = count_users();
		return $c['total_users'];
	}

	/** Another active administrator exists besides this user. */
	private static function has_other_admin( int $except ): bool {
		$ids = get_users(
			array(
				'role'    => 'administrator',
				'exclude' => array( $except ),
				'fields'  => 'ID',
				'number'  => 1,
			)
		);
		return ! empty( $ids );
	}

	/**
	 * Validate the requested role without altering the user or their profile.
	 *
	 * @return true|WP_Error
	 */
	private static function validate_user_role( WP_User $u, string $role ) {
		if ( ! function_exists( 'get_editable_roles' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		if ( ! isset( get_editable_roles()[ $role ] ) ) {
			return self::invalid( __( 'Choose a role.', 'flx-roles' ), 'role' );
		}
		if ( get_current_user_id() === (int) $u->ID ) {
			return self::invalid( __( 'You can\'t change your own role.', 'flx-roles' ), 'role' );
		}
		if ( ! current_user_can( 'promote_user', $u->ID ) ) {
			return self::invalid( __( 'You are not allowed to change this user\'s role.', 'flx-roles' ), 'role' );
		}
		if ( user_can( $u, 'manage_options' ) && 'administrator' !== $role ) {
			if ( ! self::has_other_admin( (int) $u->ID ) ) {
				return self::invalid( __( 'This is the last administrator; make someone else an administrator first.', 'flx-roles' ), 'role' );
			}
			$without_admin = clone $u;
			unset( $without_admin->caps['administrator'] );
			$without_admin->get_role_caps();
			if ( user_can( $without_admin, 'manage_options' ) ) {
				return self::invalid( __( 'This user\'s administrator access comes from elsewhere and can\'t be removed here.', 'flx-roles' ), 'role' );
			}
		}
		return true;
	}

	/**
	 * Gives a user one role (Users screen and bulk change). FluxWP roles preserve unrelated roles.
	 *
	 * @return true|WP_Error
	 */
	public static function set_user_role( WP_User $u, string $role ) {
		$valid = self::validate_user_role( $u, $role );
		if ( $valid instanceof WP_Error ) {
			return $valid;
		}
		if ( user_can( $u, 'manage_options' ) && 'administrator' !== $role ) {
			$u->remove_role( 'administrator' );
		}
		if ( in_array( $role, (array) $u->roles, true ) && ( in_array( $role, self::role_keys(), true ) || 1 === count( (array) $u->roles ) ) ) {
			return true;
		}
		if ( in_array( $role, self::role_keys(), true ) ) {
			$r = self::add_member( $role, $u->user_login );
			return $r instanceof WP_Error ? $r : true;
		}
		$u->set_role( $role );
		self::changed();
		return true;
	}

	/**
	 * Bulk role change.
	 *
	 * @param list<int> $ids  User IDs.
	 * @param string    $role Role key.
	 * @return array{changed: int, skipped: list<string>}|WP_Error skipped: names of users left as they were.
	 */
	public static function set_users_role( array $ids, string $role ) {
		if ( ! function_exists( 'get_editable_roles' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		if ( ! isset( get_editable_roles()[ $role ] ) ) {
			return self::invalid( __( 'Choose a role.', 'flx-roles' ), 'role' );
		}
		$changed = 0;
		$skipped = array();
		foreach ( array_slice( array_unique( array_map( 'intval', $ids ) ), 0, 500 ) as $id ) {
			$u = $id > 0 ? get_userdata( $id ) : false;
			if ( ! $u instanceof WP_User ) {
				continue;
			}
			$r = self::set_user_role( $u, $role );
			if ( $r instanceof WP_Error ) {
				$skipped[] = $u->display_name;
			} else {
				++$changed;
			}
		}
		self::changed();
		return array(
			'changed' => $changed,
			'skipped' => $skipped,
		);
	}

	/**
	 * Makes many accounts active or inactive (Users screen). Yourself, the last active administrator and users the
	 * viewer may not change are skipped.
	 *
	 * @param list<int> $ids    User IDs (at most 500).
	 * @param bool      $active Active or inactive.
	 * @return array{changed: int, skipped: list<string>}
	 */
	public static function set_users_active( array $ids, bool $active ): array {
		$changed = 0;
		$skipped = array();
		foreach ( array_slice( array_unique( array_map( 'intval', $ids ) ), 0, 500 ) as $id ) {
			$u = $id > 0 ? get_userdata( $id ) : false;
			if ( ! $u instanceof WP_User ) {
				continue;
			}
			if ( flxr_user_active( $u->ID ) === $active ) {
				continue;
			}
			$r = flxr_set_user_active( $u->ID, $active );
			if ( $r instanceof WP_Error ) {
				$skipped[] = $u->display_name;
			} else {
				++$changed;
			}
		}
		self::changed();
		return array(
			'changed' => $changed,
			'skipped' => $skipped,
		);
	}

	/** Inactive accounts on the site (Users screen tab badge). */
	public static function inactive_total(): int {
		$q = new WP_User_Query(
			array(
				'fields'          => 'ID',
				'number'          => 1,
				'count_total'     => true,
				'flxr_any_status' => true,
				'meta_query'      => array( // phpcs:ignore WordPress.DB.SlowDBQuery
					array(
						'key'     => FLXR_INACTIVE_KEY,
						'compare' => 'EXISTS',
					),
				),
			)
		);
		return (int) $q->get_total();
	}

	/** Users changed outside this screen (WordPress profile, user-new.php, WooCommerce …): drop cached lists. */
	public static function users_changed(): void {
		self::changed();
	}

	/* ------------------------------------------------------------------ people (1.8.0) */

	/**
	 * Everyone with a FluxWP role, by name; filtered by a search text, organization (-1 = none) or role.
	 *
	 * @return array{items: list<FLXR_Member>, total: int}
	 */
	public static function people( string $search, int $org, string $role, int $offset, int $limit, bool $all = false, string $orderby = 'name', string $order = 'ASC', string $status = '' ): array {
		$keys  = self::role_keys();
		$sorts = array(
			'name'       => 'display_name',
			'email'      => 'user_email',
			'login'      => 'user_login',
			'registered' => 'user_registered',
		);
		$args  = array(
			'orderby'     => $sorts[ $orderby ] ?? 'display_name',
			'order'       => 'DESC' === strtoupper( $order ) ? 'DESC' : 'ASC',
			'number'      => max( 1, $limit ),
			'offset'      => max( 0, $offset ),
			'count_total' => true,
			'flxr_any_status' => true,
		);
		if ( $all ) {
			// 1.9.0 Users screen: every WordPress user; the role filter takes any WordPress role.
			if ( '' !== $role ) {
				if ( ! isset( wp_roles()->role_names[ $role ] ) ) {
					return array(
						'items' => array(),
						'total' => 0,
					);
				}
				$args['role__in'] = array( $role );
			}
			$keys = array( '' ); // Not empty: the list never short-cuts below.
		} else {
			$args['role__in'] = '' !== $role && in_array( $role, $keys, true ) ? array( $role ) : $keys;
		}
		if ( ! $keys ) {
			return array(
				'items' => array(),
				'total' => 0,
			);
		}
		$meta = array();
		// 1.11.0: active / inactive accounts only.
		if ( 'inactive' === $status || 'active' === $status ) {
			$meta[] = array(
				'key'     => FLXR_INACTIVE_KEY,
				'compare' => 'inactive' === $status ? 'EXISTS' : 'NOT EXISTS',
			);
		}
		$search = trim( $search );
		if ( '' !== $search ) {
			$digits = preg_replace( '/\D+/', '', $search );
			$plain  = (string) preg_replace( '/\s+/', '', $search );
			$digits = (string) $digits;
			if ( strlen( $digits ) >= 4 && strlen( $digits ) >= strlen( $plain ) - 1 ) {
				$meta[] = array(
					'key'     => FLXR_PHONE_KEY,
					'value'   => $digits,
					'compare' => 'LIKE',
				);
			} else {
				$args['search']         = '*' . $search . '*';
				$args['search_columns'] = array( 'display_name', 'user_email', 'user_login', 'user_nicename' );
			}
		}
		if ( $org > 0 ) {
			$meta[] = array(
				'key'   => 'flx_org',
				'value' => (string) $org,
			);
		} elseif ( -1 === $org ) {
			$meta[] = array(
				'key'     => 'flx_org',
				'compare' => 'NOT EXISTS',
			);
		}
		if ( $meta ) {
			$args['meta_query'] = $meta; // phpcs:ignore WordPress.DB.SlowDBQuery
		}
		$q     = new WP_User_Query( $args );
		$items = array();
		foreach ( $limit > 0 ? (array) $q->get_results() : array() as $u ) {
			if ( $u instanceof WP_User ) {
				$items[] = self::member( $u );
			}
		}
		return array(
			'items' => $items,
			'total' => $q->get_total(),
		);
	}

	/**
	 * Organizations a person can belong to.
	 *
	 * @return list<FLXR_Org>
	 */
	public static function orgs(): array {
		$out = array();
		foreach ( flxr_orgs() as $id => $name ) {
			$out[] = new FLXR_Org( (int) $id, $name );
		}
		return $out;
	}

	/**
	 * Adds an organization through its provider (flxr_org_create).
	 *
	 * @return FLXR_Org|WP_Error
	 */
	public static function create_org( string $name ) {
		$name = sanitize_text_field( $name );
		if ( '' === $name ) {
			return self::invalid( __( 'Enter a name.', 'flx-roles' ), 'name' );
		}
		if ( ! has_filter( 'flxr_org_create' ) ) {
			return self::invalid( __( 'Organizations are added in the package that keeps them.', 'flx-roles' ), 'name' );
		}
		foreach ( flxr_orgs() as $id => $have ) {
			if ( 0 === strcasecmp( $have, $name ) ) {
				return new FLXR_Org( (int) $id, $have );
			}
		}
		$id = apply_filters( 'flxr_org_create', 0, $name );
		if ( $id instanceof WP_Error ) {
			return self::invalid( $id->get_error_message(), 'name' );
		}
		if ( ! is_numeric( $id ) || (int) $id <= 0 ) {
			return self::invalid( __( 'The action could not be completed.', 'flx-roles' ), 'name' );
		}
		self::changed();
		return new FLXR_Org( (int) $id, $name );
	}

	/**
	 * Adds or changes a person: name, e-mail, WhatsApp number, FluxWP role, organization and own bank
	 * account. A new person becomes a WordPress user (no e-mail is sent; they can reset the password
	 * later to sign in). An administrator's role changes only with explicit intent (never the last administrator's, never your own).
	 *
	 * @param array<string,mixed> $in id, firstName, lastName, email, phone, role, changeRole, org, iban, ibanHolder.
	 * @return FLXR_Member|WP_Error
	 */
	public static function save_person( array $in ) {
		$id    = max( 0, self::int( $in['id'] ?? 0 ) );
		$first = sanitize_text_field( self::str( $in['firstName'] ?? '' ) );
		$last  = sanitize_text_field( self::str( $in['lastName'] ?? '' ) );
		$email = sanitize_email( self::str( $in['email'] ?? '' ) );
		$phone = self::str( $in['phone'] ?? '' );
		$role  = self::str( $in['role'] ?? '' );
		$org   = max( 0, self::int( $in['org'] ?? 0 ) );
		$iban  = flxr_iban_clean( self::str( $in['iban'] ?? '' ) );
		$hold  = sanitize_text_field( self::str( $in['ibanHolder'] ?? '' ) );
		$login = trim( self::str( $in['login'] ?? '' ) );
		$u     = $id ? get_userdata( $id ) : null;
		if ( $id && ! $u instanceof WP_User ) {
			return self::not_found();
		}
		$admin = $u instanceof WP_User && user_can( $u, 'manage_options' );

		if ( '' === trim( $first . $last ) ) {
			return self::invalid( __( 'Enter a name.', 'flx-roles' ), 'firstName' );
		}
		if ( '' !== self::str( $in['email'] ?? '' ) && ! is_email( $email ) ) {
			return self::invalid( __( 'The e-mail address is not valid.', 'flx-roles' ), 'email' );
		}
		if ( '' !== $email ) {
			$other = get_user_by( 'email', $email );
			if ( $other instanceof WP_User && (int) $other->ID !== $id ) {
				return self::invalid( __( 'Another user has this e-mail address.', 'flx-roles' ), 'email' );
			}
		}
		if ( ! function_exists( 'get_editable_roles' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}
		$self = $u instanceof WP_User && get_current_user_id() === (int) $u->ID;
		// Old Users bundles always post their preselected role. That is not permission to demote a dual-role administrator.
		$explicit_role = true === ( $in['changeRole'] ?? false );
		$change_role   = $u instanceof WP_User && ( $explicit_role || ( ! $self && ! $admin && '' !== $role ) );
		if ( $change_role && ! $self && 'administrator' === $role && in_array( $role, $u->roles, true ) ) {
			$change_role = false; // Keeping an already assigned administrator role must not replace their other roles.
		}
		if ( ! $id && ! isset( get_editable_roles()[ $role ] ) ) {
			return self::invalid( __( 'Choose a role.', 'flx-roles' ), 'role' );
		}
		if ( $change_role ) {
			$valid = self::validate_user_role( $u, $role );
			if ( $valid instanceof WP_Error ) {
				return $valid;
			}
		}
		if ( ! $id && '' !== $login ) {
			if ( ! validate_username( $login ) || sanitize_user( $login, true ) !== $login ) {
				return self::invalid( __( 'The username may only contain letters, numbers and . _ - @', 'flx-roles' ), 'login' );
			}
			if ( username_exists( $login ) ) {
				return self::invalid( __( 'This username is taken.', 'flx-roles' ), 'login' );
			}
		}
		if ( $org && ! isset( flxr_orgs()[ $org ] ) ) {
			return self::invalid( __( 'Unknown organization.', 'flx-roles' ), 'org' );
		}
		if ( '' !== $iban && ! flxr_iban_valid( $iban ) ) {
			return self::invalid( __( 'The IBAN is not valid; check the digits.', 'flx-roles' ), 'iban' );
		}
		if ( '' !== $iban && ( ! $id || flxr_user_bank( $id )['iban'] !== $iban ) ) {
			$owner = flxr_iban_owner( $iban, $id );
			if ( $owner instanceof WP_User ) {
				/* translators: %s: user name */
				return self::invalid( sprintf( __( 'This IBAN belongs to another user: %s.', 'flx-roles' ), $owner->display_name ), 'iban' );
			}
		}
		if ( '' !== trim( $phone ) ) {
			$key   = flxr_normalize_phone( $phone );
			$owner = '' !== $key ? flxr_user_by_phone( $key, true ) : null;
			if ( '' === $key ) {
				return self::invalid( __( 'The phone number is not valid.', 'flx-roles' ), 'phone' );
			}
			if ( $owner instanceof WP_User && (int) $owner->ID !== $id ) {
				/* translators: %s: user name */
				return self::invalid( sprintf( __( 'This number already belongs to %s.', 'flx-roles' ), $owner->display_name ), 'phone' );
			}
		} elseif ( ! $id && '' === $email ) {
			return self::invalid( __( 'Enter a WhatsApp number or an e-mail address.', 'flx-roles' ), 'phone' );
		}

		$name = trim( $first . ' ' . $last );
		if ( ! $id ) {
			$id = wp_insert_user(
				array(
					'user_login'   => '' !== $login ? $login : self::new_login( $email, $phone, $name ),
					'user_pass'    => wp_generate_password( 24 ),
					'user_email'   => $email,
					'first_name'   => $first,
					'last_name'    => $last,
					'display_name' => $name,
					'role'         => $role,
				)
			);
			if ( $id instanceof WP_Error ) {
				return self::invalid( $id->get_error_message(), 'email' );
			}
			$u = get_userdata( $id );
			if ( ! $u instanceof WP_User ) {
				return self::not_found();
			}
			if ( ! empty( $in['notify'] ) && '' !== $email ) {
				wp_new_user_notification( $id, null, 'user' ); // WordPress e-mail with a link to set the password.
			}
		} else {
			if ( ! $u instanceof WP_User ) {
				return self::not_found();
			}
			$r = wp_update_user(
				array(
					'ID'           => $id,
					'user_email'   => '' !== $email ? $email : $u->user_email,
					'first_name'   => $first,
					'last_name'    => $last,
					'display_name' => $name,
				)
			);
			if ( $r instanceof WP_Error ) {
				return self::invalid( $r->get_error_message(), 'email' );
			}
			if ( $change_role ) {
				$set = self::set_user_role( $u, $role );
				if ( $set instanceof WP_Error ) {
					return $set;
				}
			}
		}
		$r = flxr_set_user_phone( $id, $phone );
		if ( $r instanceof WP_Error ) {
			return self::invalid( $r->get_error_message(), 'phone' );
		}
		flxr_set_user_org( $id, $org );
		flxr_set_user_bank( $id, $iban, $hold );
		clean_user_cache( $id );
		self::changed();
		$fresh = get_userdata( $id );
		return $fresh instanceof WP_User ? self::member( $fresh ) : self::not_found();
	}

	/** Free username from the e-mail, the number or the name. */
	private static function new_login( string $email, string $phone, string $name ): string {
		$base = '' !== $email ? strstr( $email, '@', true ) : '';
		$base = '' !== (string) $base ? (string) $base : ( '' !== trim( $phone ) ? 'p' . self::str( flxr_normalize_phone( $phone ) ) : sanitize_title( $name ) );
		$base = sanitize_user( (string) $base, true );
		$base = '' !== $base ? substr( $base, 0, 50 ) : 'person';
		$try  = $base;
		for ( $i = 2; username_exists( $try ); $i++ ) {
			$try = $base . $i;
		}
		return $try;
	}

	private static function role_label( string $key ): string {
		$r = self::raw_roles()[ $key ] ?? null;
		return is_array( $r ) && isset( $r['label'] ) ? self::str( $r['label'] ) : $key;
	}

	/**
	 * @param mixed $v Value.
	 */
	private static function int( $v ): int {
		return is_numeric( $v ) ? (int) $v : 0;
	}

	/**
	 * Saves the table and settings in one go. Only the roles given change; for each one, `capabilities`
	 * is the full list of catalog capabilities that are on (locked ones are left alone), `home` the screen
	 * after login. `referral_days` (1–365) is left alone when null. Nothing is written when any part is wrong.
	 *
	 * @param list<FlxrSaveRole> $roles         Roles.
	 * @param int|null           $referral_days Referral link lifetime.
	 * @return true|WP_Error
	 */
	public static function save( array $roles, ?int $referral_days = null ) {
		$keys    = self::role_keys();
		$caps    = self::capability_labels();
		$choices = self::raw_home_choices();
		foreach ( $roles as $i => $r ) {
			if ( ! in_array( $r['key'], $keys, true ) ) {
				return self::invalid( __( 'Unknown role.', 'flx-roles' ), 'roles.' . $i . '.key' );
			}
			foreach ( $r['capabilities'] ?? array() as $cap ) {
				if ( ! isset( $caps[ $cap ] ) ) {
					/* translators: %s: capability name */
					return self::invalid( sprintf( __( 'Unknown permission: %s.', 'flx-roles' ), $cap ), 'roles.' . $i . '.capabilities' );
				}
			}
			if ( isset( $r['home'] ) && ! isset( $choices[ $r['home'] ] ) ) {
				return self::invalid( __( 'This screen is not available.', 'flx-roles' ), 'roles.' . $i . '.home' );
			}
		}
		if ( null !== $referral_days && ( $referral_days < 1 || $referral_days > 365 ) ) {
			return self::invalid( __( 'Enter 1 to 365 days.', 'flx-roles' ), 'referralDays' );
		}

		$locked = array();
		foreach ( self::raw_catalog() as $g ) {
			foreach ( self::group_caps( $g ) as $cap => $c ) {
				if ( ! empty( $c['locked'] ) ) {
					$locked[ $cap ] = true;
				}
			}
		}
		$settings = (array) flxr_settings();
		$home     = is_array( $settings['home'] ?? null ) ? $settings['home'] : array();
		foreach ( $roles as $r ) {
			if ( isset( $r['capabilities'] ) ) {
				foreach ( array_keys( $caps ) as $cap ) {
					if ( ! isset( $locked[ $cap ] ) ) {
						flxr_set_role_cap( $r['key'], $cap, in_array( $cap, $r['capabilities'], true ) );
					}
				}
			}
			if ( isset( $r['home'] ) ) {
				$home[ $r['key'] ] = $r['home'];
			}
		}
		$settings['home'] = $home;
		if ( null !== $referral_days ) {
			$settings['ref_days'] = $referral_days;
		}
		update_option( 'flxr_settings', $settings, false );
		self::changed();
		return true;
	}

	/**
	 * Adds a role from the panel (starts with admin panel access only).
	 *
	 * @return FLXR_Role|WP_Error
	 */
	public static function create_role( string $name ) {
		$key = flxr_add_custom_role( $name );
		if ( $key instanceof WP_Error ) {
			return self::invalid( $key->get_error_message(), 'name' );
		}
		self::changed();
		return self::role( self::str( $key ) ) ?? self::not_found();
	}

	/**
	 * Deletes a role added from the panel; its people move to the default role.
	 *
	 * @return true|WP_Error
	 */
	public static function delete_role( string $key ) {
		if ( ! self::is_custom( $key ) ) {
			return self::invalid( __( 'Only roles added from the panel can be deleted.', 'flx-roles' ), 'key' );
		}
		flxr_delete_custom_role( $key );
		self::changed();
		return true;
	}

	/**
	 * Back to the default permissions.
	 *
	 * @return FLXR_Role|WP_Error
	 */
	public static function reset_role( string $key ) {
		if ( ! in_array( $key, self::role_keys(), true ) ) {
			return self::invalid( __( 'Unknown role.', 'flx-roles' ), 'key' );
		}
		flxr_reset_role( $key );
		self::changed();
		return self::role( $key ) ?? self::not_found();
	}

	/**
	 * Gives a user (username or e-mail) the role. Other FluxWP roles and subscriber/customer are removed;
	 * other roles (e.g. Call Center agent) stay.
	 *
	 * @return FLXR_Member|WP_Error
	 */
	public static function add_member( string $role, string $who ) {
		if ( ! in_array( $role, self::role_keys(), true ) ) {
			return self::invalid( __( 'Unknown role.', 'flx-roles' ), 'role' );
		}
		$who = trim( $who );
		$u   = is_email( $who ) ? get_user_by( 'email', $who ) : get_user_by( 'login', $who );
		if ( ! $u instanceof WP_User ) {
			return self::invalid( __( 'No user with this username or email. Create the user first.', 'flx-roles' ), 'login' );
		}
		if ( user_can( $u, 'manage_options' ) ) {
			return self::invalid( __( 'Administrators can\'t get this role; they already see everything.', 'flx-roles' ), 'login' );
		}
		foreach ( self::role_keys() as $other ) {
			if ( $other !== $role ) {
				$u->remove_role( $other );
			}
		}
		foreach ( array( 'subscriber', 'customer' ) as $low ) {
			$u->remove_role( $low );
		}
		$u->add_role( $role );
		self::changed();
		return self::member( $u );
	}

	/**
	 * Takes the role from a user; with no role left they get the default role.
	 *
	 * @return true|WP_Error
	 */
	public static function remove_member( string $role, int $user_id ) {
		if ( ! in_array( $role, self::role_keys(), true ) ) {
			return self::invalid( __( 'Unknown role.', 'flx-roles' ), 'role' );
		}
		$u = get_userdata( $user_id );
		if ( ! $u instanceof WP_User ) {
			return self::not_found();
		}
		$u->remove_role( $role );
		if ( ! $u->roles ) {
			$u->add_role( self::str( get_option( 'default_role', 'subscriber' ) ) );
		}
		self::changed();
		return true;
	}

	public static function referral_days(): int {
		$v = flxr_setting( 'ref_days' );
		return max( 1, min( 365, is_numeric( $v ) ? (int) $v : 30 ) );
	}

	public static function is_custom( string $key ): bool {
		$r = self::raw_roles()[ $key ] ?? null;
		return is_array( $r ) && ! empty( $r['custom'] );
	}

	/* ------------------------------------------------------------------ internals */

	private static function build_role( string $key, int $count ): FLXR_Role {
		$r    = self::raw_roles()[ $key ] ?? array();
		$on   = array();
		foreach ( array_keys( self::capability_labels() ) as $cap ) {
			if ( flxr_role_has( $key, $cap ) ) {
				$on[] = $cap;
			}
		}
		$settings = (array) flxr_settings();
		$home     = is_array( $settings['home'] ?? null ) ? $settings['home'] : array();
		$want     = self::str( $home[ $key ] ?? 'auto' );
		return new FLXR_Role(
			$key,
			self::str( $r['label'] ?? $key ),
			self::str( $r['desc'] ?? '' ),
			! empty( $r['custom'] ),
			$count,
			$on,
			isset( self::raw_home_choices()[ $want ] ) ? $want : 'auto',
		);
	}

	/**
	 * flxr_roles() with array rows.
	 *
	 * @return array<string,array<mixed>>
	 */
	private static function raw_roles(): array {
		$out = array();
		foreach ( (array) flxr_roles() as $k => $r ) {
			if ( is_array( $r ) ) {
				$out[ (string) $k ] = $r;
			}
		}
		return $out;
	}

	/**
	 * Catalog capabilities that are always on and cannot be changed: [ cap => true ].
	 *
	 * @return array<string,true>
	 */
	public static function locked_caps(): array {
		$out = array();
		foreach ( self::raw_catalog() as $g ) {
			foreach ( self::group_caps( $g ) as $cap => $c ) {
				if ( ! empty( $c['locked'] ) ) {
					$out[ $cap ] = true;
				}
			}
		}
		return $out;
	}

	/**
	 * flxr_catalog() with array rows.
	 *
	 * @return array<string,array<mixed>>
	 */
	private static function raw_catalog(): array {
		$out = array();
		foreach ( (array) flxr_catalog() as $k => $g ) {
			if ( is_array( $g ) ) {
				$out[ (string) $k ] = $g;
			}
		}
		return $out;
	}

	/**
	 * Capabilities of a catalog group.
	 *
	 * @param array<mixed> $g Group.
	 * @return array<string,array<mixed>>
	 */
	private static function group_caps( array $g ): array {
		$out = array();
		foreach ( is_array( $g['caps'] ?? null ) ? $g['caps'] : array() as $cap => $c ) {
			$out[ (string) $cap ] = is_array( $c ) ? $c : array();
		}
		return $out;
	}

	/**
	 * Home choices: [ key => label ].
	 *
	 * @return array<string,string>
	 */
	private static function raw_home_choices(): array {
		$out = array();
		foreach ( (array) flxr_home_choices() as $k => $ch ) {
			$out[ (string) $k ] = is_array( $ch ) ? self::str( $ch[0] ?? $k ) : (string) $k;
		}
		return $out;
	}

	private static function changed(): void {
		if ( function_exists( 'flx_gql_purge' ) ) {
			flx_gql_purge( array( self::CACHE_TAG ) );
		}
	}

	private static function invalid( string $message, string $field ): WP_Error {
		return new WP_Error(
			'flxr_invalid',
			$message,
			array(
				'graphql_code' => 'INVALID_INPUT',
				'field'        => $field,
				'status'       => 400,
			)
		);
	}

	private static function not_found(): WP_Error {
		return new WP_Error(
			'flxr_not_found',
			__( 'Not found.', 'flx-roles' ),
			array(
				'graphql_code' => 'NOT_FOUND',
				'status'       => 404,
			)
		);
	}

	/**
	 * @param mixed $v Value.
	 */
	private static function str( $v ): string {
		return is_scalar( $v ) ? (string) $v : '';
	}
}
