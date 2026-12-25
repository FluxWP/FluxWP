<?php
/**
 * Two-step verification for administrators: the site's policy and who is protected. GraphQL calls this.
 * Permission checks stay with the caller (manage_options).
 *
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/two-factor.php';
require_once dirname( __DIR__ ) . '/two-factor-account.php';

/**
 * @phpstan-type FlxrTwoFactorMethod array{key: string, label: string, description: string, enabled: bool, available: bool, hint: string|null, setupUrl: string|null}
 * @phpstan-type FlxrTwoFactorRole array{key: string, label: string, required: bool, people: int, protected: int}
 * @phpstan-type FlxrTwoFactorPerson array{databaseId: int, name: string, email: string, roleLabel: string, methods: list<string>, required: bool, dueAt: string|null, isSelf: bool, canReset: bool, editUrl: string}
 */
final class FLXR_Two_Factor_Service {

	public const GRACE_DAYS   = array( 0, 1, 3, 7, 14, 30 );
	public const TRUSTED_DAYS = array( 0, 7, 30, 90 );
	public const PEOPLE_MAX   = 200;

	/**
	 * Methods with their state on this site.
	 *
	 * @return list<FlxrTwoFactorMethod>
	 */
	public static function methods(): array {
		$on  = flxr_2fa_settings()['methods'];
		$out = array();
		foreach ( flxr_2fa_catalog() as $key => $m ) {
			$ready = flxr_2fa_available( $key );
			$out[] = array(
				'key'         => $key,
				'label'       => $m['label'],
				'description' => $m['description'],
				'enabled'     => in_array( $key, $on, true ),
				'available'   => $ready,
				'hint'        => $ready ? null : ( 'sms' === $key ? __( 'Needs an SMS connection in Flux Mail.', 'flx-roles' ) : __( 'Needs a WhatsApp connection in Flux Mail.', 'flx-roles' ) ),
				'setupUrl'    => $ready || ! function_exists( 'flxi_send_message' ) ? null : admin_url( 'admin.php?page=flxi-baglantilar' ),
			);
		}
		return $out;
	}

	/**
	 * Roles whose people work in the panel.
	 *
	 * @return array<string,string> Role key => name.
	 */
	private static function staff_roles(): array {
		$own = FLXR_Roles_Service::role_keys();
		$out = array();
		foreach ( wp_roles()->role_names as $key => $name ) {
			$role = get_role( (string) $key );
			if ( $role && ( in_array( $key, $own, true ) || $role->has_cap( 'edit_posts' ) || $role->has_cap( 'manage_options' ) || $role->has_cap( 'manage_woocommerce' ) ) ) {
				$out[ (string) $key ] = translate_user_role( (string) $name );
			}
		}
		return $out;
	}

	/**
	 * Roles with how many of their people are protected.
	 *
	 * @return list<FlxrTwoFactorRole>
	 */
	public static function roles(): array {
		$counts   = count_users();
		$required = flxr_2fa_settings()['required'];
		$out      = array();
		foreach ( self::staff_roles() as $key => $label ) {
			$people = (int) ( $counts['avail_roles'][ $key ] ?? 0 );
			$out[]  = array(
				'key'       => $key,
				'label'     => $label,
				'required'  => isset( $required[ $key ] ),
				'people'    => $people,
				'protected' => $people ? self::count( array( 'role' => $key, 'flxr_any_status' => true ) ) : 0,
			);
		}
		usort( $out, static fn( $a, $b ) => ( 'administrator' === $b['key'] ) <=> ( 'administrator' === $a['key'] ) );
		return $out;
	}

	/**
	 * How many people of a query have a method on.
	 *
	 * @param array{role?: string, role__in?: list<string>, flxr_any_status?: bool} $args WP_User_Query arguments.
	 */
	private static function count( array $args, bool $on = true ): int {
		$q = new WP_User_Query(
			$args + array(
				'fields'      => 'ID',
				'number'      => 1,
				'count_total' => true,
				'meta_query'  => $on ? array( array( 'key' => FLXR_2FA_META, 'compare' => 'EXISTS' ) ) : array(), // phpcs:ignore WordPress.DB.SlowDBQuery
			)
		);
		return (int) $q->get_total();
	}

	/**
	 * People who can sign in to the panel, and how many of them are protected.
	 *
	 * @return array{total: int, protected: int}
	 */
	public static function totals(): array {
		$roles = array_keys( self::staff_roles() );
		return array(
			'total'     => self::count( array( 'role__in' => $roles ), false ),
			'protected' => self::count( array( 'role__in' => $roles ) ),
		);
	}

	public static function customers_protected(): int {
		return max( 0, self::count( array( 'flxr_any_status' => true ) ) - self::count( array( 'role__in' => array_keys( self::staff_roles() ), 'flxr_any_status' => true ) ) );
	}

	/**
	 * People with panel access, unprotected first.
	 *
	 * @return list<FlxrTwoFactorPerson>
	 */
	public static function people(): array {
		$roles = self::staff_roles();
		$base  = array( 'role__in' => array_keys( $roles ), 'orderby' => 'display_name', 'number' => self::PEOPLE_MAX );
		$users = get_users( $base + array( 'meta_query' => array( array( 'key' => FLXR_2FA_META, 'compare' => 'NOT EXISTS' ) ) ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
		if ( count( $users ) < self::PEOPLE_MAX ) {
			$users = array_merge( $users, get_users( array( 'number' => self::PEOPLE_MAX - count( $users ) ) + $base + array( 'meta_query' => array( array( 'key' => FLXR_2FA_META, 'compare' => 'EXISTS' ) ) ) ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
		}
		$cat = flxr_2fa_catalog();
		$out = array();
		foreach ( $users as $u ) {
			if ( ! $u instanceof WP_User ) {
				continue;
			}
			$methods = array_keys( flxr_2fa_methods_of( $u->ID ) );
			$due     = flxr_2fa_due( $u );
			$names   = array_intersect_key( $roles, array_flip( (array) $u->roles ) );
			$out[]   = array(
				'databaseId' => (int) $u->ID,
				'name'       => (string) $u->display_name,
				'email'      => (string) $u->user_email,
				'roleLabel'  => implode( ', ', $names ),
				'methods'    => array_map( static fn( $k ) => $cat[ $k ]['label'] ?? (string) $k, $methods ),
				'required'   => $due > 0,
				'dueAt'      => $due && ! $methods ? gmdate( 'Y-m-d\TH:i:s\Z', $due ) : null,
				'isSelf'     => get_current_user_id() === (int) $u->ID,
				'canReset'   => '' === flxr_2fa_reset_blocker( $u ),
				'editUrl'    => get_edit_user_link( $u->ID ) . '#security',
			);
		}
		return $out;
	}

	private static function invalid( string $field, string $message ): WP_Error {
		return new WP_Error( 'flxr_2fa_input', $message, array( 'status' => 400, 'graphql_code' => 'INVALID_INPUT', 'field' => $field ) );
	}

	/**
	 * Saves the parts of the policy that are given. Nothing is written when one of them is invalid.
	 *
	 * @param array{enabled?: bool, customers?: bool, remind?: bool, grace_days?: int, trusted_days?: int, methods?: list<string>, required?: list<string>} $in
	 * @return true|WP_Error
	 */
	public static function save( array $in ) {
		$s = flxr_2fa_settings();
		foreach ( array( 'enabled', 'customers', 'remind' ) as $key ) {
			$s[ $key ] = $in[ $key ] ?? $s[ $key ];
		}
		if ( isset( $in['grace_days'] ) ) {
			if ( ! in_array( $in['grace_days'], self::GRACE_DAYS, true ) ) {
				return self::invalid( 'graceDays', __( 'Choose one of the offered periods.', 'flx-roles' ) );
			}
			$s['grace_days'] = $in['grace_days'];
		}
		if ( isset( $in['trusted_days'] ) ) {
			if ( ! in_array( $in['trusted_days'], self::TRUSTED_DAYS, true ) ) {
				return self::invalid( 'trustedDays', __( 'Choose one of the offered periods.', 'flx-roles' ) );
			}
			$s['trusted_days'] = $in['trusted_days'];
		}
		if ( isset( $in['methods'] ) ) {
			$known = array_values( array_intersect( array_keys( flxr_2fa_catalog() ), $in['methods'] ) );
			if ( count( array_unique( $in['methods'] ) ) !== count( $known ) ) {
				return self::invalid( 'methods', __( 'Unknown method.', 'flx-roles' ) );
			}
			$s['methods'] = $known;
		}
		if ( $s['enabled'] && ! array_filter( $s['methods'], 'flxr_2fa_available' ) ) {
			return self::invalid( 'methods', __( 'Keep at least one working method on.', 'flx-roles' ) );
		}
		if ( isset( $in['required'] ) ) {
			$roles = self::staff_roles();
			$new   = array();
			foreach ( $in['required'] as $key ) {
				if ( ! isset( $roles[ $key ] ) ) {
					return self::invalid( 'requiredRoles', __( 'Unknown role.', 'flx-roles' ) );
				}
				$new[ $key ] = $s['required'][ $key ] ?? time(); // The time to set it up starts when the role becomes required.
			}
			$s['required'] = $new;
		}
		update_option( FLXR_2FA_OPTION, $s, true );
		do_action( 'flx_2fa_settings_changed', $s );
		return true;
	}
}
