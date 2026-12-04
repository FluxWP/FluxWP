<?php
/**
 * Roles module of Flux Admin (until Flux Admin 1.20.0 the separate "Flux Roles" plugin, flx-roles).
 *
 * FluxWP roles (Staff, Manager, Director, Activity lead, Accounting, Partner and the ones added from the panel),
 * the role × permission table, Users › All users, user phone, personal referral link, account status and access.
 * Function, constant, option, user meta, GraphQL and page names are those of the old plugin, so nothing on a site
 * moves and the other packages keep calling flxr_* behind function_exists().
 *
 * The old plugin, when it is still installed, is switched off and removed by legacy.php (its uninstall.php
 * would delete the roles and phones, so it is never run).
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/legacy.php';

/*
 * The old Flux Roles plugin loaded first on this request (it is switched off on admin_init): keep its copy.
 * PHP declares a file's top-level functions before its first line runs, so a guard cannot hide them: no
 * function in this file may share a name with one in the old flx-roles.php (it declares flxr_maybe_upgrade).
 */
if ( defined( 'FLXR_VERSION' ) ) {
	return;
}

require_once __DIR__ . '/languages/locale-loader.php'; // Native locale fallback; no Flux Lang dependency.

define( 'FLXR_VERSION', FLXA_VERSION );
define( 'FLXR_DB_VERSION', 9 );
define( 'FLXR_FILE', __FILE__ );
define( 'FLXR_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXR_URL', plugin_dir_url( __FILE__ ) );

require_once FLXR_DIR . 'includes/caps.php';
require_once FLXR_DIR . 'includes/services/class-flxr-dto.php';
require_once FLXR_DIR . 'includes/services/class-flxr-roles-service.php';
require_once FLXR_DIR . 'includes/referral.php';
require_once FLXR_DIR . 'includes/access.php';
require_once FLXR_DIR . 'includes/phone.php';
require_once FLXR_DIR . 'includes/status.php';
require_once FLXR_DIR . 'includes/account.php';
require_once FLXR_DIR . 'includes/activity.php';
require_once FLXR_DIR . 'includes/people.php';
require_once FLXR_DIR . 'includes/import.php';
require_once FLXR_DIR . 'includes/system-checks.php';
require_once FLXR_DIR . 'includes/app.php';
if ( is_admin() ) {
	require_once FLXR_DIR . 'includes/admin.php';
}

/*
 * GraphQL (Flux GraphQL): schema only inside a GraphQL request; the persisted operations the Roles and
 * access screen sends. The operations are in Flux Admin's graphql/operations/roles (Admin's persisted manifest). Without Flux GraphQL (0.2.0+, capability model) the schema is left out and the
 * admin screen says it cannot open.
 */
add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_all_caps' ) ) {
			return;
		}
		require_once FLXR_DIR . 'includes/graphql/schema.php';
	}
);
/*
 * The whole Roles and access catalog is the shared capability catalog (flxViewer.capabilities). Runs after the
 * packages (priority 20): a capability a package declares itself keeps that package as its owner.
 */
add_filter(
	'flx_gql_capabilities',
	static function ( $caps ) {
		$caps = is_array( $caps ) ? $caps : array();
		foreach ( FLXR_Roles_Service::capability_labels() as $cap => $c ) {
			if ( 'read' !== $cap && ! isset( $caps[ $cap ] ) ) {
				$caps[ $cap ] = $c + array( 'package' => 'flx-admin' );
			}
		}
		return $caps;
	},
	20
);

/*
 * Çeviri: kaynak metinler Türkçe; site/kullanıcı dili İngilizce olduğunda languages/ içindeki çeviri kullanılır.
 * en_GB, en_AU gibi diğer İngilizce yerel ayarları en_US çevirisine düşer.
 */
add_action(
	'init',
	function () {
		load_plugin_textdomain( 'flx-roles', false, dirname( plugin_basename( FLXA_FILE ) ) . '/modules/roles/languages' );
	},
	1
);
add_filter(
	'load_textdomain_mofile',
	function ( $mofile, $domain ) {
		if ( 'flx-roles' === $domain && ! is_readable( $mofile ) && ! is_readable( str_replace( '.mo', '.l10n.php', $mofile ) ) && preg_match( '/-en_[A-Z]{2}\.mo$/', $mofile ) ) {
			return FLXR_DIR . 'languages/flx-roles-en_US.mo';
		}
		return $mofile;
	},
	10,
	2
);

// Roles are created on the first request after Flux Admin is installed or updated (no activation hook needed).
add_action( 'plugins_loaded', 'flxa_roles_maybe_upgrade', 5 );

function flxa_roles_maybe_upgrade() {
	if ( (int) get_option( 'flxr_db_version' ) < FLXR_DB_VERSION || ! get_role( FLXR_ROLE_STAFF ) || ! get_role( FLXR_ROLE_MANAGER ) || ! get_role( FLXR_ROLE_ADMIN ) ) {
		flxr_install();
	}
}
