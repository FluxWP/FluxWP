<?php
/**
 * The old "Flux Roles" plugin (flx-roles) → the Roles module of Flux Admin (1.20.0).
 *
 * Nothing is transferred: the module uses the old plugin's option, user meta, role and capability names.
 * What happens here:
 *   1. admin_init: the old plugin is deactivated (when it is active) and its folder is removed straight from
 *      the disk where WordPress can write there without asking for FTP details. That path does not run its
 *      uninstall.php, which would delete the FluxWP roles, the custom roles, phones and referral codes.
 *   2. Where the folder stays (no direct disk access), "Delete" on the Plugins screen is still safe: before its
 *      uninstall.php runs, the roles and that data are copied, and they are written back right after it.
 */

defined( 'ABSPATH' ) || exit;

const FLXA_LEGACY_ROLES = 'flx-roles/flx-roles.php';

/** Is the old plugin's main file on the disk? */
function flxa_legacy_roles_present(): bool {
	return file_exists( WP_PLUGIN_DIR . '/' . FLXA_LEGACY_ROLES );
}

add_action( 'admin_init', 'flxa_legacy_roles_retire', 1 );

/** Switches the old plugin off and removes its folder where that is safe. */
function flxa_legacy_roles_retire(): void {
	if ( ! flxa_legacy_roles_present() || ! current_user_can( 'activate_plugins' ) ) {
		return;
	}
	if ( ! function_exists( 'deactivate_plugins' ) ) {
		require_once ABSPATH . 'wp-admin/includes/plugin.php';
	}
	$was_active = is_plugin_active( FLXA_LEGACY_ROLES ) || is_plugin_active_for_network( FLXA_LEGACY_ROLES );
	if ( $was_active ) {
		deactivate_plugins( FLXA_LEGACY_ROLES, true, is_plugin_active_for_network( FLXA_LEGACY_ROLES ) );
	}
	$removed = current_user_can( 'delete_plugins' ) && flxa_legacy_roles_remove_folder();
	if ( $was_active || $removed ) {
		set_transient(
			'flxa_legacy_roles_notice',
			$removed
				? __( 'Flux Roles is now part of Flux Admin (Users › Roles). The old plugin was removed; roles, permissions, phones and referral links were kept.', 'flx-roles' )
				: __( 'Flux Roles is now part of Flux Admin (Users › Roles). The old plugin was deactivated; roles, permissions, phones and referral links were kept. You can delete it from the Plugins screen.', 'flx-roles' ),
			120
		);
	}
}

/**
 * Removes wp-content/plugins/flx-roles without WordPress's delete flow (so its uninstall.php never runs).
 * Only with direct disk access: no FTP details are asked for here.
 */
function flxa_legacy_roles_remove_folder(): bool {
	$dir = WP_PLUGIN_DIR . '/flx-roles';
	if ( ! is_dir( $dir ) || is_link( $dir ) ) {
		return false;
	}
	$main = (string) @file_get_contents( $dir . '/flx-roles.php', false, null, 0, 2048 ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents, WordPress.PHP.NoSilencedErrors.Discouraged
	if ( false === strpos( $main, 'Plugin Name:       Flux Roles' ) && false === strpos( $main, 'Plugin Name: Flux Roles' ) ) {
		return false; // Not our plugin: leave it.
	}
	if ( ! function_exists( 'get_filesystem_method' ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
	}
	if ( 'direct' !== get_filesystem_method( array(), WP_PLUGIN_DIR ) || ! WP_Filesystem() ) {
		return false;
	}
	global $wp_filesystem;
	$ok = $wp_filesystem->delete( $dir, true );
	if ( $ok ) {
		wp_clean_plugins_cache( false );
	}
	return (bool) $ok;
}

add_action(
	'admin_notices',
	static function () {
		$msg = get_transient( 'flxa_legacy_roles_notice' );
		if ( ! $msg || ! current_user_can( 'activate_plugins' ) ) {
			return;
		}
		delete_transient( 'flxa_legacy_roles_notice' );
		echo '<div class="notice notice-success is-dismissible"><p>' . esc_html( (string) $msg ) . '</p></div>';
	}
);

/*
 * Deleting the old plugin from the Plugins screen: its uninstall.php removes the FluxWP roles (people move to
 * the default role), the custom roles, flx_referans, flxr_* options, the user meta of the module (phones, referral
 * codes, account status, access, sign-in times) and drops the activity table. Copy all of that before it runs
 * ('pre_uninstall_plugin'; the table rows go to a copy) and write it back once it has run ('delete_plugin',
 * same request). If the request dies in between, the next admin request puts the rows back.
 */
add_action(
	'pre_uninstall_plugin',
	static function ( $plugin ) {
		if ( FLXA_LEGACY_ROLES === $plugin ) {
			$GLOBALS['flxa_legacy_roles_snapshot'] = flxa_legacy_roles_snapshot();
			flxa_legacy_roles_table_park();
		}
	}
);
add_action(
	'delete_plugin',
	static function ( $plugin ) {
		if ( FLXA_LEGACY_ROLES === $plugin && ! empty( $GLOBALS['flxa_legacy_roles_snapshot'] ) ) {
			flxa_legacy_roles_restore( $GLOBALS['flxa_legacy_roles_snapshot'] );
			unset( $GLOBALS['flxa_legacy_roles_snapshot'] );
		}
		if ( FLXA_LEGACY_ROLES === $plugin ) {
			flxa_legacy_roles_table_unpark();
		}
	}
);
add_action(
	'admin_init',
	static function () {
		if ( get_option( 'flxa_legacy_roles_parked' ) ) {
			flxa_legacy_roles_table_unpark();
		}
	},
	0
);

/** The user meta the old uninstall.php deletes. */
const FLXA_LEGACY_ROLES_META = array( 'flx_phone', 'flx_phone_key', 'flxr_ref_code', 'flx_inactive', 'flx_inactive_by', 'flx_last_login', 'flx_last_seen', 'flx_panel_access', 'flx_app_access', 'flx_pw_change' );

/** Is there a table with this exact name? */
function flxa_legacy_roles_table_exists( string $table ): bool {
	global $wpdb;
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery
	return $table === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) );
}

/** Copies {prefix}flx_activity aside so the old uninstall.php's DROP TABLE does not lose it. */
function flxa_legacy_roles_table_park(): void {
	global $wpdb;
	$table = $wpdb->prefix . 'flx_activity';
	$keep  = $table . '_flxa_keep';
	if ( ! function_exists( 'flxr_activity_install' ) || ! flxa_legacy_roles_table_exists( $table ) ) {
		return;
	}
	flxr_activity_install( $keep );
	// phpcs:ignore WordPress.DB
	$wpdb->query( "DELETE FROM `{$keep}`" );
	// phpcs:ignore WordPress.DB
	$wpdb->query( "INSERT INTO `{$keep}` SELECT * FROM `{$table}`" );
	update_option( 'flxa_legacy_roles_parked', 1, false );
}

/** Puts the copied rows back when the activity table is gone or empty, then drops the copy. */
function flxa_legacy_roles_table_unpark(): void {
	global $wpdb;
	$table = $wpdb->prefix . 'flx_activity';
	$keep  = $table . '_flxa_keep';
	if ( function_exists( 'flxr_activity_install' ) && flxa_legacy_roles_table_exists( $keep ) ) {
		flxr_activity_install();
		// phpcs:disable WordPress.DB
		if ( ! (int) $wpdb->get_var( "SELECT COUNT(*) FROM `{$table}`" ) ) {
			$wpdb->query( "INSERT INTO `{$table}` SELECT * FROM `{$keep}`" );
		}
		$wpdb->query( "DROP TABLE IF EXISTS `{$keep}`" );
		// phpcs:enable WordPress.DB
	}
	delete_option( 'flxa_legacy_roles_parked' );
}

/** Everything the old uninstall.php deletes or changes. */
function flxa_legacy_roles_snapshot(): array {
	global $wpdb;
	$options = array();
	foreach ( array( 'flxr_settings', 'flxr_db_version', 'flxr_gorev_synced', 'flxr_custom_roles' ) as $name ) {
		$v = get_option( $name, null );
		if ( null !== $v ) {
			$options[ $name ] = $v;
		}
	}
	$keys = array_merge( FLXA_LEGACY_ROLES_META, array( $wpdb->get_blog_prefix() . 'capabilities', $wpdb->get_blog_prefix() . 'user_level' ) );
	$in   = implode( ',', array_fill( 0, count( $keys ), '%s' ) );
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQLPlaceholders.UnfinishedPrepare, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$meta = $wpdb->get_results( $wpdb->prepare( "SELECT user_id, meta_key, meta_value FROM {$wpdb->usermeta} WHERE meta_key IN ($in)", $keys ), ARRAY_A );
	return array(
		'roles'   => get_option( $wpdb->get_blog_prefix() . 'user_roles' ),
		'options' => $options,
		'meta'    => is_array( $meta ) ? $meta : array(),
	);
}

function flxa_legacy_roles_restore( array $snap ): void {
	global $wpdb;
	if ( is_array( $snap['roles'] ?? null ) ) {
		update_option( $wpdb->get_blog_prefix() . 'user_roles', $snap['roles'] );
		wp_roles()->for_site();
	}
	foreach ( (array) ( $snap['options'] ?? array() ) as $name => $v ) {
		update_option( $name, $v );
	}
	foreach ( (array) ( $snap['meta'] ?? array() ) as $row ) {
		update_user_meta( (int) $row['user_id'], (string) $row['meta_key'], maybe_unserialize( $row['meta_value'] ) );
		clean_user_cache( (int) $row['user_id'] );
	}
}
