<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-analytics
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/aggregator.php ---------- */

add_action( 'shutdown', array( 'FLXAN_Aggregator', 'pump' ), PHP_INT_MAX - 10 );

/* ---------- includes/app.php ---------- */

add_action(
	'plugins_loaded',
	function () {
		if ( ! function_exists( 'flxapp_manifest_file' ) ) {
			return;
		}
		add_filter(
			'flxapp_manifest',
			function ( $m ) {
				$loaded            = flxapp_manifest_file(
					FLXAN_DIR . 'app/manifest.json',
					'flx-analytics',
					array(
						'version' => FLXAN_VERSION,
						'caps'    => array(
							'view' => array( 'manage_options', 'flxan_view' ),
						),
					)
				);
				$m['analytics'] = flxan_app_texts( $loaded, 'flx-analytics' );
				return $m;
			}
		);
	},
	20
);
