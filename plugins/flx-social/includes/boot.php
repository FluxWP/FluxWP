<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-social
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app.php ---------- */

add_action(
	'plugins_loaded',
	static function () {
		if ( ! function_exists( 'flxapp_manifest_file' ) ) {
			return;
		}
		add_filter(
			'flxapp_manifest',
			static function ( $m ) {
				$m           = is_array( $m ) ? $m : array();
				$m['social'] = flxsm_app_texts(
					flxapp_manifest_file(
						FLXSM_DIR . 'app/manifest.json',
						'flx-social',
						array(
							'version' => FLXSM_VERSION,
							'caps'    => array( 'view' => FLXSM_CAP_POST ),
						)
					),
					'flx-social'
				);
				return $m;
			}
		);
	},
	20
);

/* ---------- includes/install.php ---------- */

add_filter(
	'cron_schedules',
	function ( $s ) {
		$s['flxsm_minute'] = array(
			'interval' => 60,
			'display'  => 'Flux Social (1 min)',
		);
		return $s;
	}
);
