<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-commerce
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app-manifest.php ---------- */

add_action(
	'plugins_loaded',
	function () {
		if ( ! defined( 'FLXAPP_VERSION' ) ) {
			return;
		}
		add_filter( 'flxapp_manifest', 'flxcm_app_manifest', 10, 2 );
	},
	20
);

/**
 * @param array   $m
 * @param WP_User $user
 */
function flxcm_app_manifest( $m, $user ) {
	unset( $user );
	if ( ! class_exists( 'WooCommerce' ) ) {
		return $m;
	}
	$m['flxcm'] = flxcm_app_manifest_def();
	return $m;
}
