<?php
/**
 * Flux Roles GraphQL schema (Flux GraphQL kit). Loaded on flx_gql_register, i.e. only inside a
 * GraphQL request. Resolvers call FLXR_Roles_Service; the Roles and access screen (wp-admin and
 * FluxWP app) reads and writes only through these fields.
 *
 * Role and capability keys stay strings: roles are added from the panel and packages add
 * capabilities through the flxr_catalog filter, so neither is a fixed set.
 *
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/access.php';
require_once dirname( __DIR__ ) . '/activity.php';
require_once dirname( __DIR__ ) . '/people.php';
require_once dirname( __DIR__ ) . '/referral.php';
require_once dirname( __DIR__ ) . '/two-factor.php';
require_once dirname( __DIR__ ) . '/two-factor-account.php';

/**
 * Service result → value, or the WP_Error as a typed GraphQL error.
 *
 * @template T
 * @param T|WP_Error $r Result.
 * @return T
 * @throws FLXGQL_Error On WP_Error.
 */
function flxr_gql_ok( $r ) {
	if ( $r instanceof WP_Error ) {
		throw flx_gql_from_wp_error( $r );
	}
	return $r;
}

/**
 * Typed parent value of a field.
 *
 * @template T of object
 * @param mixed           $source Parent.
 * @param class-string<T> $class  Expected class.
 * @return T
 * @throws FLXGQL_Error When the parent has another type.
 */
function flxr_gql_src( $source, string $class ) {
	if ( ! $source instanceof $class ) {
		throw flx_gql_error( 'INTERNAL' );
	}
	return $source;
}

/**
 * The roles, read once per field and tagged for the cache.
 *
 * @return list<FLXR_Role>
 */
/**
 * A field of an activity row (flxr_activity_view()); null when missing or empty.
 *
 * @param mixed $r Row.
 */
function flxr_gql_row_field( $r, string $key ): mixed {
	$v = is_array( $r ) ? ( $r[ $key ] ?? null ) : null;
	return '' === $v ? null : $v;
}

/** Unix time → ISO 8601 UTC, null for 0. */
function flxr_gql_time( int $t ): ?string {
	return $t > 0 ? gmdate( 'Y-m-d\\TH:i:s\\Z', $t ) : null;
}

/**
 * @return list<FLXR_Role>
 */
function flxr_gql_roles(): array {
	flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
	return FLXR_Roles_Service::roles();
}

flx_gql_type(
	'FlxRoleCapability',
	array(
		'description' => __( 'One permission of the Roles and access table.', 'flx-roles' ),
		'fields'      => array(
			'key'     => array(
				'type'        => 'String!',
				'description' => __( 'Capability name, e.g. flxg_use.', 'flx-roles' ),
				'resolve'     => static fn( $c ): string => flxr_gql_src( $c, FLXR_Capability::class )->key,
			),
			'label'   => array(
				'type'        => 'String!',
				'description' => __( 'What the permission allows, in the user\'s language.', 'flx-roles' ),
				'resolve'     => static fn( $c ): string => flxr_gql_src( $c, FLXR_Capability::class )->label,
			),
			'locked'  => array(
				'type'        => 'Boolean!',
				'description' => __( 'Always on for every role (cannot be changed).', 'flx-roles' ),
				'resolve'     => static fn( $c ): bool => flxr_gql_src( $c, FLXR_Capability::class )->locked,
			),
			'broad'   => array(
				'type'        => 'Boolean!',
				'description' => __( 'Gives broad access; shown with a warning.', 'flx-roles' ),
				'resolve'     => static fn( $c ): bool => flxr_gql_src( $c, FLXR_Capability::class )->broad,
			),
			'pending' => array(
				'type'        => 'Boolean!',
				'description' => __( 'Saved, but the package enforces it only after an update.', 'flx-roles' ),
				'resolve'     => static fn( $c ): bool => flxr_gql_src( $c, FLXR_Capability::class )->pending,
			),
		),
	)
);

flx_gql_type(
	'FlxRoleCapabilityGroup',
	array(
		'description' => __( 'A package group of the Roles and access table.', 'flx-roles' ),
		'fields'      => array(
			'key'          => array(
				'type'        => 'String!',
				'description' => __( 'Group key.', 'flx-roles' ),
				'resolve'     => static fn( $g ): string => flxr_gql_src( $g, FLXR_Capability_Group::class )->key,
			),
			'label'        => array(
				'type'        => 'String!',
				'description' => __( 'Group name.', 'flx-roles' ),
				'resolve'     => static fn( $g ): string => flxr_gql_src( $g, FLXR_Capability_Group::class )->label,
			),
			'plugin'       => array(
				'type'        => 'String',
				'description' => __( 'Package that enforces the group; empty for General.', 'flx-roles' ),
				'resolve'     => static fn( $g ): ?string => flxr_gql_src( $g, FLXR_Capability_Group::class )->plugin,
			),
			'active'       => array(
				'type'        => 'Boolean!',
				'description' => __( 'Whether the package is installed.', 'flx-roles' ),
				'resolve'     => static fn( $g ): bool => flxr_gql_src( $g, FLXR_Capability_Group::class )->active,
			),
			'capabilities' => array(
				'type'        => '[FlxRoleCapability!]!',
				'description' => __( 'Permissions of the group.', 'flx-roles' ),
				'resolve'     => static fn( $g ): array => flxr_gql_src( $g, FLXR_Capability_Group::class )->capabilities,
			),
		),
	)
);

flx_gql_type(
	'FlxRoleMember',
	array(
		'description' => __( 'A person in a role.', 'flx-roles' ),
		'fields'      => array(
			'databaseId'   => array(
				'type'        => 'Int!',
				'description' => __( 'User ID.', 'flx-roles' ),
				'resolve'     => static fn( $m ): int => flxr_gql_src( $m, FLXR_Member::class )->user_id,
			),
			'name'         => array(
				'type'        => 'String!',
				'description' => __( 'Display name.', 'flx-roles' ),
				'resolve'     => static fn( $m ): string => flxr_gql_src( $m, FLXR_Member::class )->name,
			),
			'email'        => array(
				'type'        => 'String!',
				'description' => __( 'E-mail address.', 'flx-roles' ),
				'resolve'     => static fn( $m ): string => flxr_gql_src( $m, FLXR_Member::class )->email,
			),
			'phone'        => array(
				'type'        => 'FlxPhone',
				'description' => __( 'WhatsApp number; empty when none is saved on the profile.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?array {
					$p = flxr_gql_src( $m, FLXR_Member::class )->phone;
					return '' === $p ? null : flx_gql_phone( '+' . $p );
				},
			),
			'editUrl'      => array(
				'type'        => 'String!',
				'description' => __( 'Profile edit page.', 'flx-roles' ),
				'resolve'     => static fn( $m ): string => flxr_gql_src( $m, FLXR_Member::class )->edit_url,
			),
			'referralLink' => array(
				'type'        => 'String',
				'description' => __( 'Personal referral link; empty when the person cannot be a referrer.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$l = flxr_gql_src( $m, FLXR_Member::class )->referral_link;
					return '' === $l ? null : $l;
				},
			),
			'firstName'    => array(
				'type'        => 'String!',
				'description' => __( 'First name.', 'flx-roles' ),
				'resolve'     => static fn( $m ): string => flxr_gql_src( $m, FLXR_Member::class )->first_name,
			),
			'lastName'     => array(
				'type'        => 'String!',
				'description' => __( 'Last name.', 'flx-roles' ),
				'resolve'     => static fn( $m ): string => flxr_gql_src( $m, FLXR_Member::class )->last_name,
			),
			'role'         => array(
				'type'        => 'String',
				'description' => __( 'FluxWP role key; empty without one.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$r = flxr_gql_src( $m, FLXR_Member::class )->role;
					return '' === $r ? null : $r;
				},
			),
			'roleLabel'    => array(
				'type'        => 'String',
				'description' => __( 'FluxWP role name; empty without one.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$r = flxr_gql_src( $m, FLXR_Member::class )->role_label;
					return '' === $r ? null : $r;
				},
			),
			'admin'        => array(
				'type'        => 'Boolean!',
				'description' => __( 'WordPress administrator; the role is not set here.', 'flx-roles' ),
				'resolve'     => static fn( $m ): bool => flxr_gql_src( $m, FLXR_Member::class )->admin,
			),
			'org'          => array(
				'type'        => 'FlxRoleOrg',
				'description' => __( 'Organization the person belongs to; empty without one.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?FLXR_Org {
					$p = flxr_gql_src( $m, FLXR_Member::class );
					return $p->org_id ? new FLXR_Org( $p->org_id, $p->org_name ) : null;
				},
			),
			'iban'         => array(
				'type'        => 'String',
				'description' => __( 'Own IBAN in groups of four; empty without one. Sent with the payment link of the donations the person opens.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$i = flxr_gql_src( $m, FLXR_Member::class )->iban;
					return '' === $i ? null : flxr_iban_display( $i );
				},
			),
			'ibanHolder'   => array(
				'type'        => 'String',
				'description' => __( 'Account holder of the own IBAN.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$h = flxr_gql_src( $m, FLXR_Member::class )->iban_holder;
					return '' === $h ? null : $h;
				},
			),
			'login'        => array(
				'type'        => 'String!',
				'description' => __( 'Username.', 'flx-roles' ),
				'resolve'     => static fn( $m ): string => flxr_gql_src( $m, FLXR_Member::class )->login,
			),
			'registered'   => array(
				'type'        => 'String',
				'description' => __( 'Registration time (ISO 8601, UTC).', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$r = flxr_gql_src( $m, FLXR_Member::class )->registered;
					return '' === $r || '0000-00-00 00:00:00' === $r ? null : str_replace( ' ', 'T', $r ) . 'Z';
				},
			),
			'wpRole'       => array(
				'type'        => 'String',
				'description' => __( 'Main WordPress role key: the FluxWP role, else the first role; empty without one.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$r = flxr_gql_src( $m, FLXR_Member::class )->wp_role;
					return '' === $r ? null : $r;
				},
			),
			'roleNames'    => array(
				'type'        => '[String!]!',
				'description' => __( 'Names of every WordPress role the user has.', 'flx-roles' ),
				'resolve'     => static fn( $m ): array => flxr_gql_src( $m, FLXR_Member::class )->role_names,
			),
			'deleteUrl'    => array(
				'type'        => 'String',
				'description' => __( 'WordPress page that deletes the user (asks what happens to their content); empty when not allowed.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$u = flxr_gql_src( $m, FLXR_Member::class )->delete_url;
					return '' === $u ? null : $u;
				},
			),
			'isSelf'       => array(
				'type'        => 'Boolean!',
				'description' => __( 'The signed-in user.', 'flx-roles' ),
				'resolve'     => static fn( $m ): bool => flxr_gql_src( $m, FLXR_Member::class )->is_self,
			),
			'active'        => array(
				'type'        => 'Boolean!',
				'description' => __( 'Account active; an inactive account keeps its data but has no access at all.', 'flx-roles' ),
				'resolve'     => static fn( $m ): bool => flxr_gql_src( $m, FLXR_Member::class )->active,
			),
			'inactiveSince' => array(
				'type'        => 'String',
				'description' => __( 'When the account was made inactive (ISO 8601, UTC); empty when active.', 'flx-roles' ),
				'resolve'     => static fn( $m ): ?string => flxr_gql_time( flxr_gql_src( $m, FLXR_Member::class )->inactive_since ),
			),
			'lastLogin'     => array(
				'type'        => 'String',
				'description' => __( 'Last sign-in (ISO 8601, UTC); empty when none was recorded.', 'flx-roles' ),
				'resolve'     => static fn( $m ): ?string => flxr_gql_time( flxr_gql_src( $m, FLXR_Member::class )->last_login ),
			),
			'lastSeen'      => array(
				'type'        => 'String',
				'description' => __( 'Last time the user used the site or the app (ISO 8601, UTC).', 'flx-roles' ),
				'resolve'     => static fn( $m ): ?string => flxr_gql_time( flxr_gql_src( $m, FLXR_Member::class )->last_seen ),
			),
			'statusBlock'   => array(
				'type'        => 'String',
				'description' => __( 'Why you can\'t change this account\'s status; empty when you can.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$b = flxr_gql_src( $m, FLXR_Member::class )->status_block;
					return '' === $b ? null : $b;
				},
			),
			'panelAccess'   => array(
				'type'        => 'FlxUserAccess!',
				'description' => __( 'WordPress panel (wp-admin) access.', 'flx-roles' ),
				'resolve'     => static fn( $m ): FLXR_Access => flxr_gql_src( flxr_gql_src( $m, FLXR_Member::class )->panel, FLXR_Access::class ),
			),
			'appAccess'     => array(
				'type'        => 'FlxUserAccess!',
				'description' => __( 'FluxWP app access.', 'flx-roles' ),
				'resolve'     => static fn( $m ): FLXR_Access => flxr_gql_src( flxr_gql_src( $m, FLXR_Member::class )->app, FLXR_Access::class ),
			),
			'mustChangePassword' => array(
				'type'        => 'Boolean!',
				'description' => __( 'A temporary password is set; the user chooses a new one at the next sign-in.', 'flx-roles' ),
				'resolve'     => static fn( $m ): bool => flxr_gql_src( $m, FLXR_Member::class )->must_change_password,
			),
			'accessBlock'   => array(
				'type'        => 'String',
				'description' => __( 'Why you can\'t change this account\'s access or password; empty when you can.', 'flx-roles' ),
				'resolve'     => static function ( $m ): ?string {
					$b = flxr_gql_src( $m, FLXR_Member::class )->access_block;
					return '' === $b ? null : $b;
				},
			),
		),
	)
);
flx_gql_connection( 'FlxRoleMember', __( 'A page of the people in a role.', 'flx-roles' ) );

flx_gql_type(
	'FlxRoleOrg',
	array(
		'description' => __( 'An organization a person can belong to (e.g. a Flux Donate source partner).', 'flx-roles' ),
		'fields'      => array(
			'id'   => array(
				'type'        => 'Int!',
				'description' => __( 'Organization ID.', 'flx-roles' ),
				'resolve'     => static fn( $o ): int => flxr_gql_src( $o, FLXR_Org::class )->id,
			),
			'name' => array(
				'type'        => 'String!',
				'description' => __( 'Organization name.', 'flx-roles' ),
				'resolve'     => static fn( $o ): string => flxr_gql_src( $o, FLXR_Org::class )->name,
			),
		),
	)
);

flx_gql_type(
	'FlxRole',
	array(
		'description' => __( 'A FluxWP role: a built-in one (Director, Manager, Activity Lead, Accounting, Staff, Business Partner) or a role added from the panel.', 'flx-roles' ),
		'fields'      => array(
			'key'          => array(
				'type'        => 'String!',
				'description' => __( 'Role key, e.g. flx_personel.', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flxr_gql_src( $r, FLXR_Role::class )->key,
			),
			'label'        => array(
				'type'        => 'String!',
				'description' => __( 'Role name in the user\'s language.', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flxr_gql_src( $r, FLXR_Role::class )->label,
			),
			'description'  => array(
				'type'        => 'String!',
				'description' => __( 'What the role is for.', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flxr_gql_src( $r, FLXR_Role::class )->description,
			),
			'custom'       => array(
				'type'        => 'Boolean!',
				'description' => __( 'Added from the panel; can be deleted.', 'flx-roles' ),
				'resolve'     => static fn( $r ): bool => flxr_gql_src( $r, FLXR_Role::class )->custom,
			),
			'memberCount'  => array(
				'type'        => 'Int!',
				'description' => __( 'Number of people with the role.', 'flx-roles' ),
				'resolve'     => static fn( $r ): int => flxr_gql_src( $r, FLXR_Role::class )->member_count,
			),
			'capabilities' => array(
				'type'        => '[String!]!',
				'description' => __( 'Table permissions that are on for the role.', 'flx-roles' ),
				'resolve'     => static fn( $r ): array => flxr_gql_src( $r, FLXR_Role::class )->capabilities,
			),
			'home'         => array(
				'type'        => 'String!',
				'description' => __( 'Screen after login (a key of flxRolesConfig.homeChoices).', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flxr_gql_src( $r, FLXR_Role::class )->home,
			),
			'members'      => array(
				'type'        => 'FlxRoleMemberConnection!',
				/* translators: %d: largest number of people listed */
				'description' => sprintf( __( 'People in the role by name (the first %d).', 'flx-roles' ), FLXR_Roles_Service::MEMBERS_MAX ),
				'args'        => flx_gql_connection_args(),
				'resolve'     => static function ( $r, array $args ): array {
					/** @var array<string,mixed> $args */
					$key = flxr_gql_src( $r, FLXR_Role::class )->key;
					return flx_gql_paginate( $args, static fn( int $offset, int $limit ): array => FLXR_Roles_Service::members( $key, $offset, $limit ) );
				},
			),
		),
	)
);

flx_gql_type(
	'FlxRoleHomeChoice',
	array(
		'description' => __( 'A screen a role can open after login.', 'flx-roles' ),
		'fields'      => array(
			'key'   => array(
				'type'        => 'String!',
				'description' => __( 'Choice key (auto, gorev, profile …).', 'flx-roles' ),
				'resolve'     => static fn( $c ): string => flxr_gql_src( $c, FLXR_Home_Choice::class )->key,
			),
			'label' => array(
				'type'        => 'String!',
				'description' => __( 'Screen name.', 'flx-roles' ),
				'resolve'     => static fn( $c ): string => flxr_gql_src( $c, FLXR_Home_Choice::class )->label,
			),
		),
	)
);

flx_gql_type(
	'FlxRolesConfig',
	array(
		'description' => __( 'Settings and links of the Roles and access page.', 'flx-roles' ),
		'fields'      => array(
			'referralDays'   => array(
				'type'        => 'Int!',
				'description' => __( 'Referral link lifetime in days (1–365).', 'flx-roles' ),
				'resolve'     => static fn( $c ): int => flxr_gql_src( $c, FLXR_Config::class )->referral_days,
			),
			'homeChoices'    => array(
				'type'        => '[FlxRoleHomeChoice!]!',
				'description' => __( 'Screens a role can open after login.', 'flx-roles' ),
				'resolve'     => static fn( $c ): array => flxr_gql_src( $c, FLXR_Config::class )->home_choices,
			),
			'newUserUrl'     => array(
				'type'        => 'String!',
				'description' => __( 'Page that creates a user.', 'flx-roles' ),
				'resolve'     => static fn( $c ): string => flxr_gql_src( $c, FLXR_Config::class )->new_user_url,
			),
			'permissionsUrl' => array(
				'type'        => 'String',
				'description' => __( 'Flux Admin permissions tab; empty without Flux Admin.', 'flx-roles' ),
				'resolve'     => static fn( $c ): ?string => flxr_gql_src( $c, FLXR_Config::class )->permissions_url,
			),
		),
	)
);

flx_gql_query(
	'flxRoles',
	array(
		'type'        => '[FlxRole!]!',
		'description' => __( 'Roles Flux Roles manages, broadest first.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'resolve'     => static fn(): array => flxr_gql_roles(),
	)
);

flx_gql_query(
	'flxRole',
	array(
		'type'        => 'FlxRole',
		'description' => __( 'One role; empty when the key is unknown.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'args'        => array(
			'key' => array(
				'type'        => 'String!',
				'description' => __( 'Role key.', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( $root, array $args ): ?FLXR_Role {
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			return FLXR_Roles_Service::role( flx_gql_str( $args['key'] ?? '' ) );
		},
	)
);

flx_gql_query(
	'flxRoleCapabilityGroups',
	array(
		'type'        => '[FlxRoleCapabilityGroup!]!',
		'description' => __( 'The Roles and access table: permissions by package.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'resolve'     => static function (): array {
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			return FLXR_Roles_Service::groups();
		},
	)
);

flx_gql_query(
	'flxRolesConfig',
	array(
		'type'        => 'FlxRolesConfig!',
		'description' => __( 'Settings and links of the Roles and access page.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'resolve'     => static function (): FLXR_Config {
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			return FLXR_Roles_Service::config();
		},
	)
);

flx_gql_query(
	'flxRolePeople',
	array(
		'type'        => 'FlxRoleMemberConnection!',
		'description' => __( 'Everyone with a FluxWP role, by name, with their organization and own bank account.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'args'        => flx_gql_connection_args(
			array(
				'search' => array(
					'type'        => 'String',
					'description' => __( 'Name, e-mail, username or part of the WhatsApp number.', 'flx-roles' ),
				),
				'org'    => array(
					'type'        => 'Int',
					'description' => __( 'Only this organization; -1 = people without one.', 'flx-roles' ),
				),
				'role'   => array(
					'type'        => 'String',
					'description' => __( 'Only this role.', 'flx-roles' ),
				),
			)
		),
		'resolve'     => static function ( $root, array $args ): array {
			/** @var array<string,mixed> $args */
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			$search = flx_gql_str( $args['search'] ?? '' );
			$org    = flx_gql_int( $args['org'] ?? 0 );
			$role   = flx_gql_str( $args['role'] ?? '' );
			return flx_gql_paginate( $args, static fn( int $offset, int $limit ): array => FLXR_Roles_Service::people( $search, $org, $role, $offset, $limit ) );
		},
	)
);

flx_gql_type(
	'FlxUserRole',
	array(
		'description' => __( 'A WordPress role in the Users screen.', 'flx-roles' ),
		'fields'      => array(
			'key'        => array(
				'type'        => 'String!',
				'description' => __( 'Role key.', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flxr_gql_src( $r, FLXR_User_Role::class )->key,
			),
			'label'      => array(
				'type'        => 'String!',
				'description' => __( 'Role name in the user\'s language.', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flxr_gql_src( $r, FLXR_User_Role::class )->label,
			),
			'count'      => array(
				'type'        => 'Int!',
				'description' => __( 'Number of users with the role.', 'flx-roles' ),
				'resolve'     => static fn( $r ): int => flxr_gql_src( $r, FLXR_User_Role::class )->count,
			),
			'flux'       => array(
				'type'        => 'Boolean!',
				'description' => __( 'A FluxWP role: organization and own IBAN apply.', 'flx-roles' ),
				'resolve'     => static fn( $r ): bool => flxr_gql_src( $r, FLXR_User_Role::class )->flux,
			),
			'assignable' => array(
				'type'        => 'Boolean!',
				'description' => __( 'The signed-in user may give this role.', 'flx-roles' ),
				'resolve'     => static fn( $r ): bool => flxr_gql_src( $r, FLXR_User_Role::class )->assignable,
			),
		),
	)
);

flx_gql_query(
	'flxUsers',
	array(
		'type'        => 'FlxRoleMemberConnection!',
		'description' => __( 'Every user of the site (Users screen): search, role, organization and order.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'list_users' ),
		'args'        => flx_gql_connection_args(
			array(
				'search'  => array(
					'type'        => 'String',
					'description' => __( 'Name, e-mail, username or part of the WhatsApp number.', 'flx-roles' ),
				),
				'org'     => array(
					'type'        => 'Int',
					'description' => __( 'Only this organization; -1 = people without one.', 'flx-roles' ),
				),
				'role'    => array(
					'type'        => 'String',
					'description' => __( 'Only this WordPress role.', 'flx-roles' ),
				),
				'orderby' => array(
					'type'        => 'String',
					'description' => __( 'name (default), email, login or registered.', 'flx-roles' ),
				),
				'order'   => array(
					'type'        => 'String',
					'description' => __( 'ASC (default) or DESC.', 'flx-roles' ),
				),
				'status'  => array(
					'type'        => 'String',
					'description' => __( 'active or inactive accounts only; empty = both.', 'flx-roles' ),
				),
			)
		),
		'resolve'     => static function ( $root, array $args ): array {
			/** @var array<string,mixed> $args */
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			$search  = flx_gql_str( $args['search'] ?? '' );
			$org     = flx_gql_int( $args['org'] ?? 0 );
			$role    = flx_gql_str( $args['role'] ?? '' );
			$orderby = flx_gql_str( $args['orderby'] ?? 'name' );
			$order   = flx_gql_str( $args['order'] ?? 'ASC' );
			$status  = flx_gql_str( $args['status'] ?? '' );
			return flx_gql_paginate( $args, static fn( int $offset, int $limit ): array => FLXR_Roles_Service::people( $search, $org, $role, $offset, $limit, true, $orderby, $order, $status ) );
		},
	)
);

flx_gql_query(
	'flxUserRoles',
	array(
		'type'        => '[FlxUserRole!]!',
		'description' => __( 'Every WordPress role with its user count; FluxWP roles first.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'list_users' ),
		'resolve'     => static function (): array {
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			return FLXR_Roles_Service::user_roles();
		},
	)
);

flx_gql_query(
	'flxUserCount',
	array(
		'type'        => 'Int!',
		'description' => __( 'Number of users on the site.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'list_users' ),
		'resolve'     => static function (): int {
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			return FLXR_Roles_Service::user_total();
		},
	)
);

flx_gql_query(
	'flxRoleOrgs',
	array(
		'type'        => '[FlxRoleOrg!]',
		'description' => __( 'Organizations a person can belong to; empty when no package gives organizations.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'resolve'     => static function (): ?array {
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			return flxr_orgs_on() ? FLXR_Roles_Service::orgs() : null;
		},
	)
);

/*
 * The viewer's own role and referral link (FluxWP app, staff screens). Visitors get null.
 */
flx_gql_field(
	'FlxViewer',
	'roleKey',
	array(
		'type'        => 'String',
		'description' => __( 'The viewer\'s FluxWP role key; empty without one.', 'flx-roles' ),
		'cap'         => 'public',
		'resolve'     => static function (): ?string {
			$r = is_user_logged_in() ? flxr_user_role() : '';
			return is_string( $r ) && '' !== $r ? $r : null;
		},
	)
);
flx_gql_field(
	'FlxViewer',
	'roleLabel',
	array(
		'type'        => 'String',
		'description' => __( 'Name of the viewer\'s FluxWP role; empty without one.', 'flx-roles' ),
		'cap'         => 'public',
		'resolve'     => static function (): ?string {
			$r    = is_user_logged_in() ? flxr_user_role() : '';
			$role = is_string( $r ) && '' !== $r ? FLXR_Roles_Service::role( $r ) : null;
			return $role ? $role->label : null;
		},
	)
);
flx_gql_field(
	'FlxViewer',
	'referralLink',
	array(
		'type'        => 'String',
		'description' => __( 'The viewer\'s personal referral link; empty when they cannot be a referrer.', 'flx-roles' ),
		'cap'         => 'public',
		'resolve'     => static function (): ?string {
			if ( ! is_user_logged_in() || ! current_user_can( FLXR_CAP_REF ) ) {
				return null;
			}
			$l = flxr_ref_link( get_current_user_id() );
			return is_string( $l ) && '' !== $l ? $l : null;
		},
	)
);

flx_gql_input(
	'FlxRolesSaveRoleInput',
	array(
		'description' => __( 'Changes to one role. Fields you leave out stay as they are.', 'flx-roles' ),
		'fields'      => array(
			'key'          => array(
				'type'        => 'String!',
				'description' => __( 'Role key.', 'flx-roles' ),
			),
			'capabilities' => array(
				'type'        => '[String!]',
				'description' => __( 'Every table permission that should be on; the others are turned off (locked ones stay).', 'flx-roles' ),
			),
			'home'         => array(
				'type'        => 'String',
				'description' => __( 'Screen after login (a key of flxRolesConfig.homeChoices).', 'flx-roles' ),
			),
		),
	)
);

/**
 * Typed role rows of flxRolesSave.
 *
 * @param mixed $raw Input list.
 * @return list<array{key: string, capabilities?: list<string>|null, home?: string|null}>
 */
function flxr_gql_save_roles( $raw ): array {
	$out = array();
	foreach ( is_array( $raw ) ? $raw : array() as $r ) {
		$r   = flx_gql_arr( $r );
		$row = array( 'key' => flx_gql_str( $r['key'] ?? '' ) );
		if ( isset( $r['capabilities'] ) && is_array( $r['capabilities'] ) ) {
			$row['capabilities'] = array_values( array_map( 'flx_gql_str', $r['capabilities'] ) );
		}
		if ( isset( $r['home'] ) ) {
			$row['home'] = flx_gql_str( $r['home'] );
		}
		$out[] = $row;
	}
	return $out;
}

flx_gql_mutation(
	'flxRolesSave',
	array(
		'description' => __( 'Saves the Roles and access table and settings in one go. Nothing is written when any part is invalid.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'roles'        => array(
				'type'        => '[FlxRolesSaveRoleInput!]',
				'description' => __( 'Roles to change; the others stay as they are.', 'flx-roles' ),
			),
			'referralDays' => array(
				'type'        => 'Int',
				'description' => __( 'Referral link lifetime in days (1–365).', 'flx-roles' ),
			),
		),
		'output'      => array(
			'roles'  => array(
				'type'        => '[FlxRole!]!',
				'description' => __( 'Every role after the change.', 'flx-roles' ),
				'resolve'     => static fn(): array => flxr_gql_roles(),
			),
			'config' => array(
				'type'        => 'FlxRolesConfig!',
				'description' => __( 'Page settings after the change.', 'flx-roles' ),
				'resolve'     => static fn(): FLXR_Config => FLXR_Roles_Service::config(),
			),
		),
		'resolve'     => static function ( array $input ) {
			$days = array_key_exists( 'referralDays', $input ) && null !== $input['referralDays'] ? flx_gql_int( $input['referralDays'] ) : null;
			$r    = FLXR_Roles_Service::save( flxr_gql_save_roles( $input['roles'] ?? array() ), $days );
			return $r instanceof WP_Error ? $r : array();
		},
	)
);

flx_gql_mutation(
	'flxRoleCreate',
	array(
		'description' => __( 'Adds a role from the panel; it starts with admin panel access only.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'name' => array(
				'type'        => 'String!',
				'description' => __( 'Role name (1–40 characters), e.g. Volunteer.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'role' => array(
				'type'        => 'FlxRole',
				'description' => __( 'The new role.', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXR_Roles_Service::create_role( flx_gql_str( $input['name'] ?? '' ) );
			return $r instanceof WP_Error ? $r : array( 'role' => $r );
		},
	)
);

flx_gql_mutation(
	'flxRoleDelete',
	array(
		'description' => __( 'Deletes a role added from the panel; its people move to the default role.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'key' => array(
				'type'        => 'String!',
				'description' => __( 'Role key.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'deletedKey' => array(
				'type'        => 'String',
				'description' => __( 'Key of the deleted role.', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$key = flx_gql_str( $input['key'] ?? '' );
			$r   = FLXR_Roles_Service::delete_role( $key );
			return $r instanceof WP_Error ? $r : array( 'deletedKey' => $key );
		},
	)
);

flx_gql_mutation(
	'flxRoleReset',
	array(
		'description' => __( 'Puts a role\'s table permissions back to the defaults.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'key' => array(
				'type'        => 'String!',
				'description' => __( 'Role key.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'role' => array(
				'type'        => 'FlxRole',
				'description' => __( 'The role after the reset.', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXR_Roles_Service::reset_role( flx_gql_str( $input['key'] ?? '' ) );
			return $r instanceof WP_Error ? $r : array( 'role' => $r );
		},
	)
);

flx_gql_mutation(
	'flxRoleMemberAdd',
	array(
		'description' => __( 'Gives a user the role. Their other FluxWP role and Subscriber/Customer are removed; other roles stay.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'input'       => array(
			'role'  => array(
				'type'        => 'String!',
				'description' => __( 'Role key.', 'flx-roles' ),
			),
			'login' => array(
				'type'        => 'String!',
				'description' => __( 'Username or email of an existing user.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'member' => array(
				'type'        => 'FlxRoleMember',
				'description' => __( 'The person added.', 'flx-roles' ),
			),
			'roles'  => array(
				'type'        => '[FlxRole!]!',
				'description' => __( 'Every role after the change (counts).', 'flx-roles' ),
				'resolve'     => static fn(): array => flxr_gql_roles(),
			),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXR_Roles_Service::add_member( flx_gql_str( $input['role'] ?? '' ), flx_gql_str( $input['login'] ?? '' ) );
			return $r instanceof WP_Error ? $r : array( 'member' => $r );
		},
	)
);

flx_gql_mutation(
	'flxRoleMemberRemove',
	array(
		'description' => __( 'Takes the role from a user; with no role left they get the default role.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'input'       => array(
			'role'   => array(
				'type'        => 'String!',
				'description' => __( 'Role key.', 'flx-roles' ),
			),
			'userId' => array(
				'type'        => 'Int!',
				'description' => __( 'User ID.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'removedUserId' => array(
				'type'        => 'Int',
				'description' => __( 'User the role was taken from.', 'flx-roles' ),
			),
			'roles'         => array(
				'type'        => '[FlxRole!]!',
				'description' => __( 'Every role after the change (counts).', 'flx-roles' ),
				'resolve'     => static fn(): array => flxr_gql_roles(),
			),
		),
		'resolve'     => static function ( array $input ) {
			$id = flx_gql_int( $input['userId'] ?? 0 );
			$r  = FLXR_Roles_Service::remove_member( flx_gql_str( $input['role'] ?? '' ), $id );
			return $r instanceof WP_Error ? $r : array( 'removedUserId' => $id );
		},
	)
);

flx_gql_mutation(
	'flxRolePersonSave',
	array(
		'description' => __( 'Adds or changes a person: name, e-mail, WhatsApp number, role, organization and own bank account. A new person becomes a site user without an e-mail being sent.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users', 'create_users' ),
		'input'       => array(
			'id'         => array(
				'type'        => 'Int',
				'description' => __( 'User ID; empty for a new person.', 'flx-roles' ),
			),
			'firstName'  => array(
				'type'        => 'String!',
				'description' => __( 'First name.', 'flx-roles' ),
			),
			'lastName'   => array(
				'type'        => 'String',
				'description' => __( 'Last name.', 'flx-roles' ),
			),
			'email'      => array(
				'type'        => 'String',
				'description' => __( 'E-mail address (optional when a WhatsApp number is given).', 'flx-roles' ),
			),
			'phone'      => array(
				'type'        => 'String',
				'description' => __( 'WhatsApp number; empty removes it.', 'flx-roles' ),
			),
			'role'       => array(
				'type'        => 'String',
				'description' => __( 'FluxWP role key (an administrator\'s role changes only when it differs).', 'flx-roles' ),
			),
			'changeRole' => array(
				'type'        => 'Boolean',
				'description' => 'Explicit request to change an existing administrator’s role.',
			),
			'org'        => array(
				'type'        => 'Int',
				'description' => __( 'Organization ID; 0 removes it.', 'flx-roles' ),
			),
			'iban'       => array(
				'type'        => 'String',
				'description' => __( 'Own IBAN; empty removes it.', 'flx-roles' ),
			),
			'ibanHolder' => array(
				'type'        => 'String',
				'description' => __( 'Account holder; empty = the person\'s name.', 'flx-roles' ),
			),
			'login'      => array(
				'type'        => 'String',
				'description' => __( 'Username of a new user; empty = made from the e-mail, number or name. Cannot be changed later.', 'flx-roles' ),
			),
			'notify'     => array(
				'type'        => 'Boolean',
				'description' => __( 'New user: send the WordPress e-mail with a link to set the password.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'person' => array(
				'type'        => 'FlxRoleMember',
				'description' => __( 'The person after saving.', 'flx-roles' ),
			),
			'roles'  => array(
				'type'        => '[FlxRole!]!',
				'description' => __( 'Every role after the change (counts).', 'flx-roles' ),
				'resolve'     => static fn(): array => flxr_gql_roles(),
			),
		),
		'resolve'     => static function ( array $input ) {
			/** @var array<string,mixed> $input */
			$r = FLXR_Roles_Service::save_person( $input );
			return $r instanceof WP_Error ? $r : array( 'person' => $r );
		},
	)
);

flx_gql_mutation(
	'flxRoleOrgCreate',
	array(
		'description' => __( 'Adds an organization people can belong to (kept by the package that gives organizations).', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'input'       => array(
			'name' => array(
				'type'        => 'String!',
				'description' => __( 'Organization name.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'org' => array(
				'type'        => 'FlxRoleOrg',
				'description' => __( 'The organization (the existing one when the name is already there).', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXR_Roles_Service::create_org( flx_gql_str( $input['name'] ?? '' ) );
			return $r instanceof WP_Error ? $r : array( 'org' => $r );
		},
	)
);

flx_gql_mutation(
	'flxUsersSetRole',
	array(
		'description' => __( 'Gives many users one role (Users screen). Yourself and the last active administrator are skipped.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'input'       => array(
			'ids'  => array(
				'type'        => '[Int!]!',
				'description' => __( 'User IDs (at most 500).', 'flx-roles' ),
			),
			'role' => array(
				'type'        => 'String!',
				'description' => __( 'WordPress role key.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'changed' => array(
				'type'        => 'Int!',
				'description' => __( 'Number of users changed.', 'flx-roles' ),
			),
			'skipped' => array(
				'type'        => '[String!]!',
				'description' => __( 'Names of the users left as they were.', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$ids = array_map( 'flx_gql_int', is_array( $input['ids'] ?? null ) ? $input['ids'] : array() );
			return FLXR_Roles_Service::set_users_role( array_values( $ids ), flx_gql_str( $input['role'] ?? '' ) );
		},
	)
);

flx_gql_query(
	'flxUserInactiveCount',
	array(
		'type'        => 'Int!',
		'description' => __( 'Number of inactive accounts on the site.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'list_users' ),
		'resolve'     => static function (): int {
			flx_gql_cache_tag( FLXR_Roles_Service::CACHE_TAG );
			return FLXR_Roles_Service::inactive_total();
		},
	)
);

flx_gql_type(
	'FlxUserAccess',
	array(
		'description' => __( 'Panel or app access of a user: what the role gives and the per-user setting.', 'flx-roles' ),
		'fields'      => array(
			'default'   => array(
				'type'        => 'Boolean!',
				'description' => __( 'What the user\'s role gives.', 'flx-roles' ),
				'resolve'     => static fn( $a ): bool => flxr_gql_src( $a, FLXR_Access::class )->default,
			),
			'override'  => array(
				'type'        => 'String!',
				'description' => __( 'Per-user setting: on, off, or empty (as the role).', 'flx-roles' ),
				'resolve'     => static fn( $a ): string => flxr_gql_src( $a, FLXR_Access::class )->override,
			),
			'effective' => array(
				'type'        => 'Boolean!',
				'description' => __( 'The result.', 'flx-roles' ),
				'resolve'     => static fn( $a ): bool => flxr_gql_src( $a, FLXR_Access::class )->effective,
			),
			'fixed'     => array(
				'type'        => 'Boolean!',
				'description' => __( 'Cannot be changed (an administrator always has the panel).', 'flx-roles' ),
				'resolve'     => static fn( $a ): bool => flxr_gql_src( $a, FLXR_Access::class )->fixed,
			),
		),
	)
);

flx_gql_type(
	'FlxUserActivity',
	array(
		'description' => __( 'One thing a user did (sign-in, content changed, user added …).', 'flx-roles' ),
		'fields'      => array(
			'id'         => array(
				'type'        => 'Int!',
				'description' => __( 'Row ID.', 'flx-roles' ),
				'resolve'     => static fn( $r ): int => flx_gql_int( flxr_gql_row_field( $r, 'id' ) ),
			),
			'at'         => array(
				'type'        => 'String!',
				'description' => __( 'When (ISO 8601, UTC).', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flx_gql_str( flxr_gql_row_field( $r, 'at' ) ),
			),
			'action'     => array(
				'type'        => 'String!',
				'description' => __( 'Action key (login, post_updated, user_deactivated …).', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flx_gql_str( flxr_gql_row_field( $r, 'action' ) ),
			),
			'label'      => array(
				'type'        => 'String!',
				'description' => __( 'What was done, in your language.', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flx_gql_str( flxr_gql_row_field( $r, 'label' ) ),
			),
			'title'      => array(
				'type'        => 'String',
				'description' => __( 'What it was done to (content title, user name, record number).', 'flx-roles' ),
				'resolve'     => static fn( $r ): ?string => null === flxr_gql_row_field( $r, 'title' ) ? null : flx_gql_str( flxr_gql_row_field( $r, 'title' ) ),
			),
			'objectType' => array(
				'type'        => 'String',
				'description' => __( 'Kind of record: post, user, donation, contact, event …', 'flx-roles' ),
				'resolve'     => static fn( $r ): ?string => null === flxr_gql_row_field( $r, 'objectType' ) ? null : flx_gql_str( flxr_gql_row_field( $r, 'objectType' ) ),
			),
			'objectId'   => array(
				'type'        => 'Int',
				'description' => __( 'Record ID.', 'flx-roles' ),
				'resolve'     => static fn( $r ): ?int => null === flxr_gql_row_field( $r, 'objectId' ) ? null : flx_gql_int( flxr_gql_row_field( $r, 'objectId' ) ),
			),
			'url'        => array(
				'type'        => 'String',
				'description' => __( 'Where the record opens; empty when it no longer exists.', 'flx-roles' ),
				'resolve'     => static function ( $r ): ?string {
					$u = flxr_gql_row_field( $r, 'url' );
					return null === $u ? null : flx_gql_str( $u );
				},
			),
			'source'     => array(
				'type'        => 'String!',
				'description' => __( 'Where it came from: web, app, api, whatsapp, cli, cron.', 'flx-roles' ),
				'resolve'     => static fn( $r ): string => flx_gql_str( flxr_gql_row_field( $r, 'source' ), 'web' ),
			),
			'ip'         => array(
				'type'        => 'String',
				'description' => __( 'IP address of the request.', 'flx-roles' ),
				'resolve'     => static fn( $r ): ?string => null === flxr_gql_row_field( $r, 'ip' ) ? null : flx_gql_str( flxr_gql_row_field( $r, 'ip' ) ),
			),
		),
	)
);
flx_gql_connection( 'FlxUserActivity', __( 'A page of a user\'s activity, newest first.', 'flx-roles' ) );

flx_gql_query(
	'flxUserActivity',
	array(
		'type'        => 'FlxUserActivityConnection!',
		'description' => __( 'What a user did, newest first (Users screen › Activity).', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'list_users' ),
		'args'        => flx_gql_connection_args(
			array(
				'userId' => array(
					'type'        => 'Int!',
					'description' => __( 'User ID.', 'flx-roles' ),
				),
			)
		),
		'resolve'     => static function ( $root, array $args ): array {
			/** @var array<string,mixed> $args */
			$uid = flx_gql_int( $args['userId'] ?? 0 );
			return flx_gql_paginate( $args, static fn( int $offset, int $limit ): array => flxr_activity_rows( $uid, $offset, $limit ) );
		},
	)
);

flx_gql_mutation(
	'flxUsersSetActive',
	array(
		'description' => __( 'Makes users active or inactive (Users screen). Inactive: every session ends and nothing can be used; data stays. Yourself and the last active administrator are skipped.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'input'       => array(
			'ids'    => array(
				'type'        => '[Int!]!',
				'description' => __( 'User IDs (at most 500).', 'flx-roles' ),
			),
			'active' => array(
				'type'        => 'Boolean!',
				'description' => __( 'true = active, false = inactive.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'changed' => array(
				'type'        => 'Int!',
				'description' => __( 'Number of users changed.', 'flx-roles' ),
			),
			'skipped' => array(
				'type'        => '[String!]!',
				'description' => __( 'Names of the users left as they were.', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$ids = array_map( 'flx_gql_int', is_array( $input['ids'] ?? null ) ? $input['ids'] : array() );
			return FLXR_Roles_Service::set_users_active( array_values( $ids ), (bool) ( $input['active'] ?? false ) );
		},
	)
);

flx_gql_mutation(
	'flxUsersSetAccess',
	array(
		'description' => __( 'Sets WordPress panel and app access of users (Users screen): on, off, or empty = as the role. Turning the app off ends app sessions.', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'input'       => array(
			'ids'   => array(
				'type'        => '[Int!]!',
				'description' => __( 'User IDs (at most 500).', 'flx-roles' ),
			),
			'panel' => array(
				'type'        => 'String',
				'description' => __( 'on, off or empty (as the role); null = unchanged.', 'flx-roles' ),
			),
			'app'   => array(
				'type'        => 'String',
				'description' => __( 'on, off or empty (as the role); null = unchanged.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'changed' => array(
				'type'        => 'Int!',
				'description' => __( 'Number of users changed.', 'flx-roles' ),
			),
			'skipped' => array(
				'type'        => '[String!]!',
				'description' => __( 'Names of the users left as they were.', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$ids   = array_map( 'flx_gql_int', is_array( $input['ids'] ?? null ) ? $input['ids'] : array() );
			$panel = array_key_exists( 'panel', $input ) && null !== $input['panel'] ? flx_gql_str( $input['panel'] ) : null;
			$app   = array_key_exists( 'app', $input ) && null !== $input['app'] ? flx_gql_str( $input['app'] ) : null;
			return FLXR_Roles_Service::set_users_access( array_values( $ids ), $panel, $app );
		},
	)
);

flx_gql_mutation(
	'flxUsersPassword',
	array(
		'description' => __( 'Password help (Users screen): sets a temporary password the user must change at the next sign-in and/or sends the sign-in details by WhatsApp or e-mail (with the temporary password, or a link to choose one).', 'flx-roles' ),
		'cap'         => flx_gql_all_caps( 'manage_options', 'promote_users' ),
		'input'       => array(
			'ids'      => array(
				'type'        => '[Int!]!',
				'description' => __( 'User IDs (at most 200).', 'flx-roles' ),
			),
			'password' => array(
				'type'        => 'String',
				'description' => __( 'Temporary password (at least 4 characters); empty = keep the password and send a link to choose one.', 'flx-roles' ),
			),
			'send'     => array(
				'type'        => 'String',
				'description' => __( 'whatsapp, email or empty (do not send).', 'flx-roles' ),
			),
		),
		'output'      => array(
			'changed' => array(
				'type'        => 'Int!',
				'description' => __( 'Number of users done.', 'flx-roles' ),
			),
			'skipped' => array(
				'type'        => '[String!]!',
				'description' => __( 'Users that could not be done, with the reason.', 'flx-roles' ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$ids  = array_map( 'flx_gql_int', is_array( $input['ids'] ?? null ) ? $input['ids'] : array() );
			$pass = flx_gql_str( $input['password'] ?? '' );
			$send = flx_gql_str( $input['send'] ?? '' );
			if ( '' === $pass && '' === $send ) {
				throw flx_gql_error( 'INVALID_INPUT', __( 'Enter a temporary password or choose how to send the sign-in details.', 'flx-roles' ) );
			}
			return FLXR_Roles_Service::users_password( array_values( $ids ), $pass, $send );
		},
	)
);

/* ---------------------------------------------------------------- two-step verification */

flx_gql_type(
	'FlxTwoFactorMethod',
	array(
		'description' => __( 'A way to get the code.', 'flx-roles' ),
		'fields'      => array(
			'key' => array(
				'type'        => 'String!',
				'description' => __( 'Method key: totp, email, sms or whatsapp.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['key'] ?? null,
			),
			'label' => array(
				'type'        => 'String!',
				'description' => __( 'Method name.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['label'] ?? null,
			),
			'description' => array(
				'type'        => 'String!',
				'description' => __( 'How it works.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['description'] ?? null,
			),
			'enabled' => array(
				'type'        => 'Boolean!',
				'description' => __( 'People may use it.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['enabled'] ?? null,
			),
			'available' => array(
				'type'        => 'Boolean!',
				'description' => __( 'It can be used now; SMS and WhatsApp need a connection.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['available'] ?? null,
			),
			'hint' => array(
				'type'        => 'String',
				'description' => __( 'Why it cannot be used; empty when it can.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['hint'] ?? null,
			),
			'setupUrl' => array(
				'type'        => 'String',
				'description' => __( 'Where the connection is made; empty when nothing is missing.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['setupUrl'] ?? null,
			),
		),
	)
);

flx_gql_type(
	'FlxTwoFactorRole',
	array(
		'description' => __( 'A role and whether it requires two-step verification.', 'flx-roles' ),
		'fields'      => array(
			'key' => array(
				'type'        => 'String!',
				'description' => __( 'Role key.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['key'] ?? null,
			),
			'label' => array(
				'type'        => 'String!',
				'description' => __( 'Role name.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['label'] ?? null,
			),
			'required' => array(
				'type'        => 'Boolean!',
				'description' => __( 'People in the role must use it.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['required'] ?? null,
			),
			'people' => array(
				'type'        => 'Int!',
				'description' => __( 'People with the role.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['people'] ?? null,
			),
			'protected' => array(
				'type'        => 'Int!',
				'description' => __( 'People with the role who have it on.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['protected'] ?? null,
			),
		),
	)
);

flx_gql_type(
	'FlxTwoFactorPerson',
	array(
		'description' => __( 'A person with panel access.', 'flx-roles' ),
		'fields'      => array(
			'databaseId' => array(
				'type'        => 'Int!',
				'description' => __( 'User ID.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['databaseId'] ?? null,
			),
			'name' => array(
				'type'        => 'String!',
				'description' => __( 'Display name.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['name'] ?? null,
			),
			'email' => array(
				'type'        => 'String!',
				'description' => __( 'E-mail address.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['email'] ?? null,
			),
			'roleLabel' => array(
				'type'        => 'String!',
				'description' => __( 'Role name.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['roleLabel'] ?? null,
			),
			'methods' => array(
				'type'        => '[String!]!',
				'description' => __( 'Names of the methods that are on; empty when not protected.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['methods'] ?? null,
			),
			'required' => array(
				'type'        => 'Boolean!',
				'description' => __( 'The role of the person requires it.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['required'] ?? null,
			),
			'dueAt' => array(
				'type'        => 'String',
				'description' => __( 'When it must be set up (ISO 8601, UTC); empty when not required or already on.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['dueAt'] ?? null,
			),
			'isSelf' => array(
				'type'        => 'Boolean!',
				'description' => __( 'The signed-in user.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['isSelf'] ?? null,
			),
			'canReset' => array(
				'type'        => 'Boolean!',
				'description' => __( 'You may reset the methods of this person.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['canReset'] ?? null,
			),
			'editUrl' => array(
				'type'        => 'String!',
				'description' => __( 'Profile edit page.', 'flx-roles' ),
				'resolve'     => static fn( $r ): mixed => flx_gql_arr( $r )['editUrl'] ?? null,
			),
		),
	)
);

flx_gql_type(
	'FlxTwoFactor',
	array(
		'description' => __( 'Two-step verification: the settings and who is protected.', 'flx-roles' ),
		'fields'      => array(
			'enabled' => array(
				'type'        => 'Boolean!',
				'description' => __( 'Two-step verification is on.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => flxr_2fa_settings()['enabled'],
			),
			'customers' => array(
				'type'        => 'Boolean!',
				'description' => __( 'Customers may turn it on in My account.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => flxr_2fa_settings()['customers'],
			),
			'remind' => array(
				'type'        => 'Boolean!',
				'description' => __( 'Weekly reminder in the panel for people without it.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => flxr_2fa_settings()['remind'],
			),
			'graceDays' => array(
				'type'        => 'Int!',
				'description' => __( 'Days a person in a required role has before setup is forced: 0, 1, 3, 7, 14 or 30.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => flxr_2fa_settings()['grace_days'],
			),
			'trustedDays' => array(
				'type'        => 'Int!',
				'description' => __( 'Days a trusted device is not asked again: 0 (off), 7, 30 or 90.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => flxr_2fa_settings()['trusted_days'],
			),
			'methods' => array(
				'type'        => '[FlxTwoFactorMethod!]!',
				'description' => __( 'Ways to get the code.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => FLXR_Two_Factor_Service::methods(),
			),
			'roles' => array(
				'type'        => '[FlxTwoFactorRole!]!',
				'description' => __( 'Roles with panel access.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => FLXR_Two_Factor_Service::roles(),
			),
			'people' => array(
				'type'        => '[FlxTwoFactorPerson!]!',
				'description' => __( 'People with panel access (at most 200), unprotected first.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => FLXR_Two_Factor_Service::people(),
			),
			'peopleTotal' => array(
				'type'        => 'Int!',
				'description' => __( 'People with panel access.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => FLXR_Two_Factor_Service::totals()['total'],
			),
			'peopleProtected' => array(
				'type'        => 'Int!',
				'description' => __( 'People with panel access who have it on.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => FLXR_Two_Factor_Service::totals()['protected'],
			),
			'customersProtected' => array(
				'type'        => 'Int!',
				'description' => __( 'Customers who turned it on.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => FLXR_Two_Factor_Service::customers_protected(),
			),
			'selfProtected' => array(
				'type'        => 'Boolean!',
				'description' => __( 'The signed-in user has it on.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => array() !== flxr_2fa_methods_of( get_current_user_id() ),
			),
			'selfUrl' => array(
				'type'        => 'String!',
				'description' => __( 'Where the signed-in user sets up their own.', 'flx-roles' ),
				'resolve'     => static fn(): mixed => flxr_2fa_self_url( wp_get_current_user() ),
			),
		),
	)
);

flx_gql_query(
	'flxTwoFactor',
	array(
		'type'        => 'FlxTwoFactor',
		'cap'         => 'manage_options',
		'description' => __( 'Two-step verification settings and who is protected.', 'flx-roles' ),
		'resolve'     => static fn(): array => array( 'site' => true ),
	)
);

flx_gql_mutation(
	'flxTwoFactorSave',
	array(
		'description' => __( 'Saves the two-step verification settings. Fields you leave out stay as they are.', 'flx-roles' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'enabled' => array(
				'type'        => 'Boolean',
				'description' => __( 'Turn two-step verification on or off.', 'flx-roles' ),
			),
			'customers' => array(
				'type'        => 'Boolean',
				'description' => __( 'Customers may turn it on in My account.', 'flx-roles' ),
			),
			'remind' => array(
				'type'        => 'Boolean',
				'description' => __( 'Weekly reminder in the panel for people without it.', 'flx-roles' ),
			),
			'graceDays' => array(
				'type'        => 'Int',
				'description' => __( 'Days before setup is forced: 0, 1, 3, 7, 14 or 30.', 'flx-roles' ),
			),
			'trustedDays' => array(
				'type'        => 'Int',
				'description' => __( 'Days a trusted device is not asked again: 0 (off), 7, 30 or 90.', 'flx-roles' ),
			),
			'methods' => array(
				'type'        => '[String!]',
				'description' => __( 'Keys of the methods people may use.', 'flx-roles' ),
			),
			'requiredRoles' => array(
				'type'        => '[String!]',
				'description' => __( 'Keys of the roles that must use it.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'settings' => array(
				'type'        => 'FlxTwoFactor',
				'description' => __( 'The settings after the change.', 'flx-roles' ),
				'resolve'     => static fn(): array => array( 'site' => true ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$in = array();
			foreach ( array( 'enabled', 'customers', 'remind' ) as $key ) {
				if ( isset( $input[ $key ] ) ) {
					$in[ $key ] = (bool) $input[ $key ];
				}
			}
			foreach ( array( 'graceDays' => 'grace_days', 'trustedDays' => 'trusted_days' ) as $from => $key ) {
				if ( isset( $input[ $from ] ) ) {
					$in[ $key ] = flx_gql_int( $input[ $from ] );
				}
			}
			foreach ( array( 'methods' => 'methods', 'requiredRoles' => 'required' ) as $from => $key ) {
				if ( isset( $input[ $from ] ) ) {
					$in[ $key ] = array_values( array_map( 'flx_gql_str', flx_gql_arr( $input[ $from ] ) ) );
				}
			}
			$r = FLXR_Two_Factor_Service::save( $in );
			return $r instanceof WP_Error ? $r : array();
		},
	)
);

flx_gql_mutation(
	'flxTwoFactorReset',
	array(
		'description' => __( 'Removes the methods, backup codes and trusted devices of a person (lost phone).', 'flx-roles' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'userId' => array(
				'type'        => 'Int!',
				'description' => __( 'User ID.', 'flx-roles' ),
			),
		),
		'output'      => array(
			'settings' => array(
				'type'        => 'FlxTwoFactor',
				'description' => __( 'The settings after the change.', 'flx-roles' ),
				'resolve'     => static fn(): array => array( 'site' => true ),
			),
		),
		'resolve'     => static function ( array $input ) {
			$r = flxr_2fa_reset( flx_gql_int( $input['userId'] ?? 0 ) );
			return $r instanceof WP_Error ? $r : array();
		},
	)
);
