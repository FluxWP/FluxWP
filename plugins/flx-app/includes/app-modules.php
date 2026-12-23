<?php
/**
 * Flux App: "Application" settings and "App access" are native screens (the same React screens as wp-admin,
 * @fluxwp/modules `flxapp-settings` and `flxapp-access`, data over GraphQL). App versions without the screens open the
 * admin pages instead.
 *
 * @flx-lazy flxapp_modules
 * @package flx-app
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'flxapp_modules',
	static function ( $m ) {
		$m                   = is_array( $m ) ? $m : array();
		$m['flxapp-settings'] = array(
			'title'   => __( 'Application', 'flx-app' ),
			'cap'     => 'manage_options',
			'menu'    => 'flxapp-settings',
			'url'     => admin_url( 'admin.php?page=flxapp-settings' ),
			'api'     => home_url( '/graphql' ),
			'icon'    => 'smartphone',
			'version' => FLXAPP_VERSION,
			'order'   => 90,
		);
		$m['flxapp-access']   = array(
			'title'   => __( 'App access', 'flx-app' ),
			'cap'     => 'read',
			'menu'    => 'profile.php',
			'url'     => admin_url( 'profile.php#app' ), // 0.11.0: a profile tab in wp-admin; a screen of its own in the app.
			'api'     => home_url( '/graphql' ),
			'icon'    => 'key',
			'version' => FLXAPP_VERSION,
			'order'   => 91,
		);
		return $m;
	}
);
