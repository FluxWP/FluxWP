<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-files
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/helpers.php ---------- */

/*
 * Yetki: `flxfm_manage`. Varsayılan yalnız yönetici (çoklu sitede ağ yöneticisi).
 * DISALLOW_FILE_MODS açıksa dosya yöneticisi salt okunur kalır.
 */
add_filter(
	'user_has_cap',
	static function ( $all, $caps, $args, $user ) {
		if ( ! in_array( 'flxfm_manage', (array) $caps, true ) ) {
			return $all;
		}
		$ok = is_multisite() ? is_super_admin( $user->ID ) : ! empty( $all['manage_options'] );
		$ok = (bool) apply_filters( 'flxfm_can_manage', $ok, $user );
		if ( $ok ) {
			$all['flxfm_manage'] = true;
		}
		return $all;
	},
	10,
	4
);

/* WP-Cron çalışmıyorsa yönetim sayfası açılınca da günde bir temizlik yapılır. */
add_action(
	'admin_init',
	static function () {
		$at = (int) get_option( 'flxfm_daily_at', 0 );
		if ( $at < time() - DAY_IN_SECONDS && current_user_can( 'flxfm_manage' ) ) {
			do_action( 'flxfm_daily' );
		}
		if ( ! wp_next_scheduled( 'flxfm_daily' ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'flxfm_daily' );
		}
	}
);

/* ---------- includes/library.php ---------- */

add_action(
	'init',
	static function () {
		add_shortcode( 'flx_files', 'flxfm_library_shortcode' );
		wp_register_style( 'flx-files-library', FLXFM_URL . 'assets/library.css', array(), FLXFM_VERSION );
	}
);
