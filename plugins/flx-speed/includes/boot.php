<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-speed
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app.php ---------- */

/*
 * Shared app manifest (app/manifest.json): the mobile app draws these screens natively over GraphQL.
 * The desktop panel keeps the React screen above, so the manifest is for mobile only.
 */
add_action(
	'plugins_loaded',
	static function () {
		if ( ! function_exists( 'flxapp_manifest_file' ) ) {
			return;
		}
		add_filter(
			'flxapp_manifest',
			static function ( $m ) {
				$m          = is_array( $m ) ? $m : array();
				$m['speed'] = flxapp_manifest_file(
					FLXP_DIR . 'app/manifest.json',
					'flx-speed',
					array(
						'version' => FLXP_VERSION,
						'caps'    => array( 'view' => 'flxp_view' ),
					)
				);
				return $m;
			}
		);
	},
	20
);

/* ---------- includes/lean-rest.php ---------- */

add_action( 'rest_api_init', 'flxp_lean_rest_init', PHP_INT_MIN );

/* ---------- includes/server.php ---------- */

/** Cron gerçekten çalışıyor mu: her cron isteğinde zamanı yazar (en fazla dakikada bir). */
add_action(
	'wp_loaded',
	function () {
		if ( wp_doing_cron() && (int) get_option( 'flxp_cron_seen', 0 ) < time() - 60 ) {
			update_option( 'flxp_cron_seen', time(), false );
		}
	}
);

/* ---------- includes/system-checks.php ---------- */

if ( is_admin() ) {
	add_action( 'init', 'flx_system_checks_boot' );
}
