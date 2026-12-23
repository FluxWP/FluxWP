<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-donate
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app-manifest.php ---------- */

add_action(
	'plugins_loaded',
	function () {
		if ( ! defined( 'FLXAPP_VERSION' ) ) {
			return;
		}
		add_filter( 'flxapp_manifest', 'flxb_app_manifests', 10, 2 );
	},
	20
);

/**
 * @param array   $m
 * @param WP_User $user
 */
function flxb_app_manifests( $m, $user ) {
	unset( $user );
	$m['flxb-donations'] = flxb_app_donor_manifest();
	$m['flxb']           = flxb_app_staff_manifest();
	return $m;
}

/* ---------- includes/helpers.php ---------- */

add_filter(
	'body_class',
	function ( $classes ) {
		$m = flxb_front_dark_mode();
		if ( 'class' !== $m ) {
			$classes[] = 'flxb-dark-' . $m;
		}
		return $classes;
	}
);
