<?php
/**
 * Flux Admin Roles module GraphQL contract tests (the former Flux Roles plugin). The documents are the persisted
 * operations the Roles and Users screens send (plugins/flx-admin/graphql/operations/roles, Admin's manifest). The classic page handlers and
 * GraphQL share FLXR_Roles_Service, so the classic behaviour is checked through the service too.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-admin-roles/contract-test.php
 */

require dirname( __DIR__ ) . '/lib.php';

echo "Flux Admin Roles GraphQL\n";

// The Roles module's operations ship in Flux Admin's manifest (plugins/flx-admin/graphql/operations/roles).
$flxr_names = array_map( static fn( $f ) => basename( (string) $f, '.graphql' ), glob( FLXA_DIR . 'graphql/operations/roles/Flx*.graphql' ) ?: array() );
$GLOBALS['flxr_ops'] = array();
foreach ( (array) json_decode( (string) file_get_contents( FLXA_DIR . 'graphql/persisted-queries.json' ), true ) as $doc ) {
	if ( preg_match( '/^(?:query|mutation) (Flx\w+)/', $doc, $m ) && in_array( $m[1], $flxr_names, true ) ) {
		$GLOBALS['flxr_ops'][ $m[1] ] = $doc;
	}
}
flxt_same( 20, count( $GLOBALS['flxr_ops'] ), 'The Roles module ships 20 persisted operations' );

function flxr_t_op( string $name, array $vars = array(), int $user = 0 ): array {
	return flxt_gql( $GLOBALS['flxr_ops'][ $name ], $vars, $user );
}

/** Role row by key from a list. */
function flxr_t_role( array $roles, string $key ): array {
	foreach ( $roles as $r ) {
		if ( ( $r['key'] ?? '' ) === $key ) {
			return $r;
		}
	}
	return array();
}

$admin = 1;
$sub   = (int) wp_insert_user( array( 'user_login' => 'flxr_sub_' . wp_rand(), 'user_email' => 'flxr_sub_' . wp_rand() . '@example.com', 'user_pass' => wp_generate_password(), 'role' => 'subscriber', 'display_name' => 'Ayşe Test' ) );
$sub2  = (int) wp_insert_user( array( 'user_login' => 'flxr_sub2_' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'subscriber', 'display_name' => 'Zeynep Test' ) );
$boss  = (int) wp_insert_user( array( 'user_login' => 'flxr_boss_' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'subscriber' ) );
( new WP_User( $boss ) )->add_cap( 'manage_options' ); // Manages options but cannot promote users.

// Permissions.
$r = flxr_t_op( 'FlxRolesScreen' );
flxt_same( 'UNAUTHENTICATED', flxt_code( $r ), 'screen: visitor → UNAUTHENTICATED' );
$r = flxr_t_op( 'FlxRolesScreen', array(), $sub );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'screen: subscriber → FORBIDDEN' );

// Screen data.
$r = flxr_t_op( 'FlxRolesScreen', array(), $admin );
flxt_same( null, $r['errors'] ?? null, 'screen: no errors for the administrator' );
$d     = $r['data'] ?? array();
$keys  = array_column( $d['flxRoles'] ?? array(), 'key' );
flxt_same( array( 'flx_yonetici', 'flx_idareci', 'flx_mesul' ), array_slice( $keys, 0, 3 ), 'screen: built-in roles, broadest first' );
$staff = flxr_t_role( $d['flxRoles'] ?? array(), 'flx_personel' );
flxt_same( array( 'Staff', false, 'auto' ), array( $staff['label'] ?? null, $staff['custom'] ?? null, $staff['home'] ?? null ), 'screen: staff label, built-in, home auto' );
flxt_ok( in_array( 'read', $staff['capabilities'] ?? array(), true ) && in_array( 'flx_referans', $staff['capabilities'] ?? array(), true ), 'screen: staff defaults (read, flx_referans)' );
$want = array();
foreach ( flxr_catalog() as $g ) {
	foreach ( array_keys( $g['caps'] ) as $cap ) {
		if ( flxr_role_has( 'flx_personel', $cap ) ) {
			$want[] = $cap;
		}
	}
}
flxt_same( $want, $staff['capabilities'] ?? null, 'screen: role capabilities match flxr_role_has (classic table)' );
$groups = $d['flxRoleCapabilityGroups'] ?? array();
flxt_same( array_keys( flxr_catalog() ), array_column( $groups, 'key' ), 'screen: groups in catalog order' );
flxt_same( array( 'key' => 'read', 'locked' => true ), array_intersect_key( $groups[0]['capabilities'][0] ?? array(), array( 'key' => 1, 'locked' => 1 ) ), 'screen: "can sign in" is locked' );
flxt_ok( array_key_exists( 'plugin', $groups[0] ?? array() ) && null === $groups[0]['plugin'], 'screen: General has no plugin' );
$tasks = array_values( array_filter( $groups, static fn( $g ) => 'gorev' === $g['key'] ) )[0] ?? array();
flxt_same( array( 'Flux Tasks', true ), array( $tasks['plugin'] ?? null, $tasks['active'] ?? null ), 'screen: Tasks group is active (Flux Tasks installed)' );
$manage = array_values( array_filter( $tasks['capabilities'] ?? array(), static fn( $c ) => 'flxg_manage' === $c['key'] ) )[0] ?? array();
flxt_same( true, $manage['broad'] ?? null, 'screen: broad access flag' );
$cfg = $d['flxRolesConfig'] ?? array();
flxt_same( 30, $cfg['referralDays'] ?? null, 'screen: referral days default 30' );
flxt_same( array_keys( flxr_home_choices() ), array_column( $cfg['homeChoices'] ?? array(), 'key' ), 'screen: home choices' );
flxt_ok( str_ends_with( (string) ( $cfg['newUserUrl'] ?? '' ), 'user-new.php' ), 'screen: new user link' );

// Save: table + settings in one go, atomic.
$staff_caps = array( 'flx_referans', 'flxg_use', 'flxb_view_own' );
$r          = flxr_t_op( 'FlxRolesSave', array( 'input' => array( 'roles' => array( array( 'key' => 'flx_personel', 'capabilities' => $staff_caps, 'home' => 'profile' ) ), 'referralDays' => 45 ) ), $admin );
$p          = $r['data']['flxRolesSave'] ?? array();
flxt_same( array(), $p['errors'] ?? null, 'save: no errors' );
$staff = flxr_t_role( $p['roles'] ?? array(), 'flx_personel' );
flxt_same( array( 'read', 'flx_referans', 'flxg_use', 'flxb_view_own' ), $staff['capabilities'] ?? null, 'save: only the listed permissions are on (read stays, locked)' );
flxt_same( array( 'profile', 45 ), array( $staff['home'] ?? null, $p['config']['referralDays'] ?? null ), 'save: home and referral days' );
flxt_same( false, get_role( 'flx_personel' )->has_cap( 'flxs_use' ), 'save: turned-off permission is removed from the WordPress role' );
flxt_same( flxr_t_role( $d['flxRoles'] ?? array(), 'flx_idareci' )['capabilities'] ?? 'x', flxr_t_role( $p['roles'] ?? array(), 'flx_idareci' )['capabilities'] ?? 'y', 'save: roles not in the input stay as they are' );

$r = flxr_t_op( 'FlxRolesSave', array( 'input' => array( 'roles' => array( array( 'key' => 'nope' ) ) ) ), $admin );
flxt_same( array( array( 'code' => 'INVALID_INPUT', 'field' => 'roles.0.key' ) ), array_map( static fn( $e ) => array( 'code' => $e['code'], 'field' => $e['field'] ), $r['data']['flxRolesSave']['errors'] ?? array() ), 'save: unknown role → INVALID_INPUT roles.0.key' );
$r = flxr_t_op( 'FlxRolesSave', array( 'input' => array( 'roles' => array( array( 'key' => 'flx_personel', 'capabilities' => array( 'flxs_use', 'not_a_cap' ) ) ), 'referralDays' => 60 ) ), $admin );
flxt_same( 'roles.0.capabilities', $r['data']['flxRolesSave']['errors'][0]['field'] ?? null, 'save: unknown permission → INVALID_INPUT' );
flxt_same( array( false, 45 ), array( get_role( 'flx_personel' )->has_cap( 'flxs_use' ), FLXR_Roles_Service::referral_days() ), 'save: nothing is written when a part is invalid' );
$r = flxr_t_op( 'FlxRolesSave', array( 'input' => array( 'referralDays' => 0 ) ), $admin );
flxt_same( 'referralDays', $r['data']['flxRolesSave']['errors'][0]['field'] ?? null, 'save: referral days 0 → INVALID_INPUT' );
$r = flxr_t_op( 'FlxRolesSave', array( 'input' => array( 'roles' => array( array( 'key' => 'flx_personel', 'home' => 'mars' ) ) ) ), $admin );
flxt_same( 'roles.0.home', $r['data']['flxRolesSave']['errors'][0]['field'] ?? null, 'save: unknown home screen → INVALID_INPUT' );
$r = flxr_t_op( 'FlxRolesSave', array( 'input' => array( 'referralDays' => 10 ) ), $sub );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'save: subscriber → FORBIDDEN' );

// Reset.
$r = flxr_t_op( 'FlxRoleReset', array( 'input' => array( 'key' => 'flx_personel' ) ), $admin );
$staff = $r['data']['flxRoleReset']['role'] ?? array();
$want  = array_values( array_filter( flxr_default_caps( 'flx_personel' ), static fn( $c ) => flxr_role_has( 'flx_personel', $c ) ) );
flxt_same( true, ! array_diff( $want, $staff['capabilities'] ?? array() ) && in_array( 'flxs_use', $staff['capabilities'] ?? array(), true ), 'reset: defaults are back' );
$r = flxr_t_op( 'FlxRoleReset', array( 'input' => array( 'key' => 'nope' ) ), $admin );
flxt_same( 'key', $r['data']['flxRoleReset']['errors'][0]['field'] ?? null, 'reset: unknown role → INVALID_INPUT' );

// Custom roles.
$r = flxr_t_op( 'FlxRoleCreate', array( 'input' => array( 'name' => 'Gönüllü' ) ), $admin );
$c = $r['data']['flxRoleCreate']['role'] ?? array();
flxt_same( array( 'flx_gonullu', 'Gönüllü', true, array( 'read', 'flx_app_access' ), 0 ), array( $c['key'] ?? null, $c['label'] ?? null, $c['custom'] ?? null, $c['capabilities'] ?? null, $c['memberCount'] ?? null ), 'create: key, name, custom, sign-in and app access only' );
$r = flxr_t_op( 'FlxRoleCreate', array( 'input' => array( 'name' => '   ' ) ), $admin );
flxt_same( array( 'INVALID_INPUT', 'name' ), array( $r['data']['flxRoleCreate']['errors'][0]['code'] ?? null, $r['data']['flxRoleCreate']['errors'][0]['field'] ?? null ), 'create: empty name → INVALID_INPUT name' );
$r = flxr_t_op( 'FlxRoleDelete', array( 'input' => array( 'key' => 'flx_personel' ) ), $admin );
flxt_same( 'key', $r['data']['flxRoleDelete']['errors'][0]['field'] ?? null, 'delete: a built-in role cannot be deleted' );
flxt_ok( (bool) get_role( 'flx_personel' ), 'delete: built-in role still exists' );

// People.
$r = flxr_t_op( 'FlxRoleMemberAdd', array( 'input' => array( 'role' => 'flx_personel', 'login' => 'nobody_' . wp_rand() ) ), $admin );
flxt_same( array( 'INVALID_INPUT', 'login' ), array( $r['data']['flxRoleMemberAdd']['errors'][0]['code'] ?? null, $r['data']['flxRoleMemberAdd']['errors'][0]['field'] ?? null ), 'member add: unknown user → INVALID_INPUT login' );
$r = flxr_t_op( 'FlxRoleMemberAdd', array( 'input' => array( 'role' => 'flx_personel', 'login' => 'admin' ) ), $admin );
flxt_same( 'login', $r['data']['flxRoleMemberAdd']['errors'][0]['field'] ?? null, 'member add: an administrator cannot get the role' );
$r = flxr_t_op( 'FlxRoleMemberAdd', array( 'input' => array( 'role' => 'flx_personel', 'login' => get_userdata( $sub )->user_login ) ), $boss );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'member add: manage_options without promote_users → FORBIDDEN (all caps)' );
$r = flxr_t_op( 'FlxRoleMemberAdd', array( 'input' => array( 'role' => 'flx_personel', 'login' => get_userdata( $sub )->user_email ) ), $admin );
$m = $r['data']['flxRoleMemberAdd'] ?? array();
flxt_same( array( $sub, 'Ayşe Test' ), array( $m['member']['databaseId'] ?? null, $m['member']['name'] ?? null ), 'member add: by email' );
flxt_same( array( 'flx_personel' ), array_values( get_userdata( $sub )->roles ), 'member add: subscriber role replaced' );
flxt_ok( str_contains( (string) ( $m['member']['referralLink'] ?? '' ), '?ref=' ), 'member add: staff gets a referral link' );
flxt_same( 1, flxr_t_role( $m['roles'] ?? array(), 'flx_personel' )['memberCount'] ?? null, 'member add: role count in the payload' );
flxr_set_user_phone( $sub, '05301234567' );
flxr_t_op( 'FlxRoleMemberAdd', array( 'input' => array( 'role' => 'flx_personel', 'login' => get_userdata( $sub2 )->user_login ) ), $admin );
$r = flxr_t_op( 'FlxRoleMembers', array( 'key' => 'flx_personel', 'first' => 1 ), $admin );
$page = $r['data']['flxRole']['members'] ?? array();
flxt_same( array( array( 'Ayşe Test' ), true, 2 ), array( array_column( $page['nodes'] ?? array(), 'name' ), $page['pageInfo']['hasNextPage'] ?? null, $page['totalCount'] ?? null ), 'members: first page by name, more follow, total' );
flxt_same( '+905301234567', $page['nodes'][0]['phone']['e164'] ?? null, 'members: WhatsApp number as FlxPhone' );
$r = flxr_t_op( 'FlxRoleMembers', array( 'key' => 'flx_personel', 'first' => 1, 'after' => $page['pageInfo']['endCursor'] ?? '' ), $admin );
flxt_same( array( 'Zeynep Test' ), array_column( $r['data']['flxRole']['members']['nodes'] ?? array(), 'name' ), 'members: next page' );
$r = flxt_gql( '{ flxRole(key:"nope") { key } }', array(), $admin );
flxt_ok( array_key_exists( 'flxRole', $r['data'] ?? array() ) && null === $r['data']['flxRole'] && empty( $r['errors'] ), 'flxRole: unknown key → null' );

// Moving to a custom role removes the other FluxWP role.
flxr_t_op( 'FlxRoleMemberAdd', array( 'input' => array( 'role' => 'flx_gonullu', 'login' => get_userdata( $sub2 )->user_login ) ), $admin );
flxt_same( array( 'flx_gonullu' ), array_values( get_userdata( $sub2 )->roles ), 'member add: one FluxWP role at a time' );

// A REST bearer token is checked before WordPress has a current user. Translating the
// catalogue here would ask for the user's locale and recursively restart authentication.
$role_strings = 0;
$count_strings = static function ( $translated ) use ( &$role_strings ) {
	++$role_strings;
	return $translated;
};
add_filter( 'gettext_flx-roles', $count_strings );
flxt_same( 'flx_gonullu', flxr_user_role( get_userdata( $sub2 ) ), 'app sign-in resolves the custom role' );
flxt_ok( flxr_app_allowed( $sub2 ), 'app sign-in keeps custom role access' );
flxt_ok( flxr_app_allowed( $admin ), 'app sign-in keeps administrator access' );
flxt_same( 0, $role_strings, 'app sign-in checks access without translating role labels' );
flxr_roles();
flxt_ok( $role_strings > 0, 'the role screen still translates its catalogue' );
remove_filter( 'gettext_flx-roles', $count_strings );

$r = flxr_t_op( 'FlxRoleDelete', array( 'input' => array( 'key' => 'flx_gonullu' ) ), $admin );
flxt_same( 'flx_gonullu', $r['data']['flxRoleDelete']['deletedKey'] ?? null, 'delete: custom role deleted' );
flxt_same( array( get_option( 'default_role', 'subscriber' ) ), array_values( get_userdata( $sub2 )->roles ), 'delete: its people move to the default role' );

// A cached Users bundle posts the default Flux role even for contact-only edits.
$dual = (int) wp_insert_user( array( 'user_login' => 'flxr_dual_' . wp_rand(), 'user_pass' => wp_generate_password(), 'role' => 'administrator', 'first_name' => 'Original' ) );
( new WP_User( $dual ) )->add_role( 'flx_personel' );
$original_roles = get_userdata( $dual )->roles;
$input = array( 'id' => $dual, 'firstName' => 'Updated', 'role' => 'flx_personel' );
$r = flxr_t_op( 'FlxRolePersonSave', array( 'input' => $input ), $admin );
flxt_same( array(), $r['data']['flxRolePersonSave']['errors'] ?? null, 'profile: old bundle can update contact information' );
flxt_same( $original_roles, get_userdata( $dual )->roles, 'profile: implicit Flux role preserves both roles' );
flxt_same( 'Updated', get_userdata( $dual )->first_name, 'profile: name was saved' );

$r = flxr_t_op( 'FlxRolePersonSave', array( 'input' => array( 'id' => $dual, 'firstName' => 'Profile only' ) ), $admin );
flxt_same( array(), $r['data']['flxRolePersonSave']['errors'] ?? null, 'profile: current bundle can omit the role' );
flxt_same( $original_roles, get_userdata( $dual )->roles, 'profile: omitting role preserves both roles' );

( new WP_User( $dual ) )->add_cap( 'manage_options' );
$r = flxr_t_op( 'FlxRolePersonSave', array( 'input' => array_merge( $input, array( 'firstName' => 'Must not save', 'changeRole' => true ) ) ), $admin );
flxt_same( 'role', $r['data']['flxRolePersonSave']['errors'][0]['field'] ?? null, 'profile: demotion denied when another capability still grants admin' );
flxt_same( 'Profile only', get_userdata( $dual )->first_name, 'profile: denied demotion saves no name change' );
flxt_same( $original_roles, get_userdata( $dual )->roles, 'profile: denied demotion did not change stored roles' );
( new WP_User( $dual ) )->remove_cap( 'manage_options' );

$r = flxr_t_op( 'FlxRolePersonSave', array( 'input' => array_merge( $input, array( 'changeRole' => true ) ) ), $admin );
flxt_same( array(), $r['data']['flxRolePersonSave']['errors'] ?? null, 'profile: explicit demotion is allowed when another admin exists' );
flxt_same( array( 'flx_personel' ), array_values( get_userdata( $dual )->roles ), 'profile: explicit demotion retains Staff only' );
flxt_ok( user_can( $admin, 'manage_options' ), 'profile: the acting administrator remains an administrator' );
( new WP_User( $dual ) )->remove_role( 'flx_personel' ); // Keep the shared suite's Staff counts unchanged.

// Viewer (kit 0.2 + Flux Roles fields).
$r = flxt_gql( '{ flxViewer { roleKey roleLabel referralLink capabilities } }', array(), $sub );
$v = $r['data']['flxViewer'] ?? array();
flxt_same( array( 'flx_personel', 'Staff' ), array( $v['roleKey'] ?? null, $v['roleLabel'] ?? null ), 'viewer: own FluxWP role' );
flxt_ok( str_contains( (string) ( $v['referralLink'] ?? '' ), '?ref=' . flxr_ref_code( $sub ) ), 'viewer: own referral link' );
flxt_ok( in_array( 'flxg_use', $v['capabilities'] ?? array(), true ) && ! in_array( 'flxg_manage', $v['capabilities'] ?? array(), true ), 'viewer: catalog capabilities from Flux Roles (flxg_use yes, flxg_manage no)' );
$r = flxt_gql( '{ flxViewer { roleKey referralLink } }' );
flxt_same( array( 'roleKey' => null, 'referralLink' => null ), $r['data']['flxViewer'] ?? null, 'viewer: visitor has no role' );

$r = flxr_t_op( 'FlxRoleMemberRemove', array( 'input' => array( 'role' => 'flx_personel', 'userId' => $sub ) ), $admin );
flxt_same( array( $sub, 0 ), array( $r['data']['flxRoleMemberRemove']['removedUserId'] ?? null, flxr_t_role( $r['data']['flxRoleMemberRemove']['roles'] ?? array(), 'flx_personel' )['memberCount'] ?? null ), 'member remove: removed, count 0' );
flxt_same( array( get_option( 'default_role', 'subscriber' ) ), array_values( get_userdata( $sub )->roles ), 'member remove: default role' );
$r = flxr_t_op( 'FlxRoleMemberRemove', array( 'input' => array( 'role' => 'flx_personel', 'userId' => 999999 ) ), $admin );
flxt_same( 'NOT_FOUND', flxt_code( $r ), 'member remove: unknown user → NOT_FOUND' );

// Persisted: the screen's documents are allowed in strict mode.
wp_set_current_user( $admin );
$r = graphql( array( 'queryId' => hash( 'sha256', $GLOBALS['flxr_ops']['FlxRolesScreen'] ) ) );
flxt_ok( ! empty( $r['data']['flxRoles'] ), 'persisted queryId runs (strict mode)' );

// Default visibility (Ahmet 2026-12-04): Payments only for Accounting (and the Director); the Activity Lead also gets the Call Center.
$lead_caps = flxr_default_caps( FLXR_ROLE_LEAD );
flxt_ok( in_array( 'flxc_use', $lead_caps, true ) && in_array( 'flxb_view_own', $lead_caps, true ), 'defaults: Activity Lead sees the Call Center and Donations' );
foreach ( array( FLXR_ROLE_STAFF, FLXR_ROLE_MANAGER, FLXR_ROLE_PARTNER, FLXR_ROLE_ACCOUNT ) as $rk ) {
	flxt_ok( ! in_array( 'flxc_use', flxr_default_caps( $rk ), true ) && in_array( 'flxb_view_own', flxr_default_caps( $rk ), true ), "defaults: $rk sees Donations, not the Call Center" );
}
foreach ( array( FLXR_ROLE_STAFF, FLXR_ROLE_MANAGER, FLXR_ROLE_LEAD, FLXR_ROLE_PARTNER ) as $rk ) {
	flxt_ok( ! in_array( 'flx_ledger_view', flxr_default_caps( $rk ), true ), "defaults: $rk does not see Payments" );
}
$lead_role = get_role( FLXR_ROLE_LEAD );
$lead_role->remove_cap( 'flxc_use' );
update_option( 'flxr_db_version', 8, false );
flxa_roles_maybe_upgrade();
flxt_ok( get_role( FLXR_ROLE_LEAD )->has_cap( 'flxc_use' ), 'upgrade 9: existing Activity Lead role gets the Call Center once' );
get_role( FLXR_ROLE_LEAD )->remove_cap( 'flxc_use' );
flxa_roles_maybe_upgrade();
flxt_ok( ! get_role( FLXR_ROLE_LEAD )->has_cap( 'flxc_use' ), 'upgrade 9: a later panel change is kept' );
get_role( FLXR_ROLE_LEAD )->add_cap( 'flxc_use' );

// Single permissions table (1.20.0): Admin's table carries the Roles catalog and writes through it.
wp_set_current_user( $admin );
$groups = FLXA_Caps_Service::groups();
flxt_ok( str_starts_with( (string) ( $groups[0]['key'] ?? '' ), 'flxr-' ), 'caps table: Roles catalog groups come first' );
$shown = FLXA_Caps_Service::shown();
flxt_same( count( $shown ), count( array_unique( $shown ) ), 'caps table: every permission once' );
flxt_ok( in_array( 'flxg_use', $shown, true ) && in_array( 'edit_posts', $shown, true ), 'caps table: catalog and WordPress permissions together' );
$ed_before = array_keys( array_filter( get_role( 'editor' )->capabilities ) );
$want      = array_values( array_diff( array_intersect( $ed_before, $shown ), array( 'read' ) ) );
$want[]    = 'flxg_use';
$r         = FLXA_Caps_Service::save( array( array( 'role' => 'editor', 'capabilities' => $want ) ) );
flxt_ok( ! is_wp_error( $r ) && get_role( 'editor' )->has_cap( 'flxg_use' ), 'caps save: catalog permission on for a WordPress role' );
flxt_ok( get_role( 'editor' )->has_cap( 'read' ), 'caps save: locked permission (read) stays on' );
$want = array_values( array_diff( $want, array( 'flxg_use' ) ) );
FLXA_Caps_Service::save( array( array( 'role' => 'editor', 'capabilities' => array_merge( $want, array( 'read' ) ) ) ) );
flxt_ok( ! get_role( 'editor' )->has_cap( 'flxg_use' ), 'caps save: catalog permission off again' );
flxt_same( true, ! is_wp_error( FLXA_Caps_Service::restore() ), 'caps restore: backup restored' );
delete_option( 'flxa_caps_backup' );

// Old separate plugin on the disk (Flux Admin 1.20.0 retires it; data stays).
$legacy_src = __DIR__ . '/legacy-plugin';
$legacy_dir = WP_PLUGIN_DIR . '/flx-roles';
$put_legacy = static function () use ( $legacy_src, $legacy_dir ) {
	if ( ! is_dir( $legacy_dir ) ) {
		mkdir( $legacy_dir );
	}
	copy( $legacy_src . '/flx-roles.php', $legacy_dir . '/flx-roles.php' );
	copy( $legacy_src . '/uninstall.php', $legacy_dir . '/uninstall.php' );
	wp_clean_plugins_cache( false );
};
require_once ABSPATH . 'wp-admin/includes/plugin.php';
require_once ABSPATH . 'wp-admin/includes/file.php';
$put_legacy();
update_option( 'active_plugins', array_merge( (array) get_option( 'active_plugins', array() ), array( FLXA_LEGACY_ROLES ) ) );
flxt_ok( is_plugin_active( FLXA_LEGACY_ROLES ), 'legacy: old plugin active before' );
// Loading the old main file next to the module must not redeclare anything (HTTP 500 on 1.20.0).
include $legacy_dir . '/flx-roles.php';
flxt_ok( true, 'legacy: old main file loads after the module without a fatal error' );
flxa_legacy_roles_retire();
flxt_ok( ! is_plugin_active( FLXA_LEGACY_ROLES ), 'legacy: admin_init deactivates the old plugin' );
flxt_ok( ! is_dir( $legacy_dir ), 'legacy: old folder removed straight from the disk (uninstall.php not run)' );
flxt_ok( null !== get_role( 'flx_personel' ) && false !== get_option( 'flxr_settings' ), 'legacy: roles and settings kept after removal' );
flxt_ok( str_contains( (string) get_transient( 'flxa_legacy_roles_notice' ), 'removed' ), 'legacy: notice says it was removed' );
delete_transient( 'flxa_legacy_roles_notice' );

// A folder that is not ours is left alone.
mkdir( $legacy_dir );
file_put_contents( $legacy_dir . '/flx-roles.php', "<?php\n/**\n * Plugin Name: Someone Else\n */\n" );
flxt_ok( ! flxa_legacy_roles_remove_folder() && is_dir( $legacy_dir ), 'legacy: another plugin with the same folder name is not removed' );

// "Delete" on the Plugins screen runs the old uninstall.php: everything comes back.
$put_legacy();
$lu = wp_insert_user( array( 'user_login' => 'flxr_t_legacy', 'user_pass' => wp_generate_password(), 'user_email' => 'legacy@example.org', 'role' => 'flx_muhasebe' ) );
update_user_meta( $lu, 'flx_phone', '905301112233' );
update_user_meta( $lu, 'flx_app_access', 'on' );
$lcode = flxr_ref_code( $lu );
$lrole         = FLXR_Roles_Service::create_role( 'Legacy test' );
$lrole_key     = $lrole instanceof FLXR_Role ? $lrole->key : '';
$custom_before = get_option( 'flxr_custom_roles' );
do_action( 'flx_activity', 'test_legacy', array( 'user_id' => $lu, 'title' => 'legacy' ) );
global $wpdb;
$act_before = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->prefix}flx_activity" ); // phpcs:ignore WordPress.DB
$r = delete_plugins( array( FLXA_LEGACY_ROLES ) );
flxt_same( true, $r, 'legacy delete: Plugins screen delete ran' );
flxt_ok( ! is_dir( $legacy_dir ), 'legacy delete: folder gone' );
clean_user_cache( $lu );
wp_roles()->for_site();
flxt_same( array( 'flx_muhasebe' ), array_values( get_userdata( $lu )->roles ), 'legacy delete: user keeps the FluxWP role' );
flxt_same( array( '905301112233', 'on', $lcode ), array( get_user_meta( $lu, 'flx_phone', true ), get_user_meta( $lu, 'flx_app_access', true ), get_user_meta( $lu, 'flxr_ref_code', true ) ), 'legacy delete: phone, access and referral code kept' );
flxt_same( $custom_before, get_option( 'flxr_custom_roles' ), 'legacy delete: custom roles kept' );
flxt_ok( '' !== $lrole_key && null !== get_role( $lrole_key ) && null !== get_role( 'flx_personel' ), 'legacy delete: roles kept' );
flxt_same( $act_before, (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->prefix}flx_activity" ), 'legacy delete: activity table kept' ); // phpcs:ignore WordPress.DB
flxt_ok( ! get_option( 'flxa_legacy_roles_parked' ), 'legacy delete: nothing left parked' );
FLXR_Roles_Service::delete_role( $lrole_key );
wp_delete_user( $lu );

// Sign-in from the app returns to its consent page, not to the role's landing screen; two-step verification keeps the target.
$app_to = add_query_arg( array( 'action' => 'flxapp_authorize', 'client_id' => 'flx-mobil' ), wp_login_url() );
$staff  = new WP_User( (int) wp_insert_user( array( 'user_login' => 'flxr_app_' . wp_rand(), 'user_email' => 'flxr_app_' . wp_rand() . '@example.com', 'user_pass' => 'secret-pass', 'role' => 'flx_personel' ) ) );
flxt_same( $app_to, apply_filters( 'login_redirect', $app_to, $app_to, $staff ), 'app sign-in: staff reach the consent page' );
flxt_ok( $app_to !== apply_filters( 'login_redirect', admin_url(), wp_login_url() . '?x=action%3Dflxapp_authorize', $staff ), 'app sign-in: only the login page action counts' );
wp_delete_user( $staff->ID );

// Clean up.
FLXR_Roles_Service::save( array(), 30 );
FLXR_Roles_Service::reset_role( 'flx_personel' );
$s         = flxr_settings();
$s['home'] = array();
update_option( 'flxr_settings', $s, false );
delete_user_meta( $sub, 'flx_phone' );
foreach ( array( $sub, $sub2, $boss ) as $u ) {
	wp_delete_user( $u );
}
flxt_done();
