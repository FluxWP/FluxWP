<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-admin
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/favicon.php ---------- */

/**
 * Ön yüz: favicon'u Flux SEO yazar (sitenin simgesi varsa yalnız onu). Flux SEO yoksa sitenin simgesini
 * tema yazar; bu yalnız ikisi de yazmadıysa ve sitenin simgesi yoksa FluxWP simgesini ekler.
 */
add_action(
	'wp_head',
	static function () {
		if ( defined( 'FLXSEO_VERSION' ) || did_action( 'flx_favicon_printed' ) || '' !== flxa_custom_favicon() ) {
			return;
		}
		flxa_favicon_head();
	},
	99
);

/* ---------- includes/notices.php ---------- */

/* Yakalama: core önce network_/user_/admin_notices, sonra all_admin_notices çalıştırır. */
foreach ( array( 'network_admin_notices', 'user_admin_notices', 'admin_notices', 'all_admin_notices' ) as $flxa_hook ) {
	add_action( $flxa_hook, 'flxa_notices_open', PHP_INT_MIN );
}

unset( $flxa_hook );

/* ---------- includes/pwa.php ---------- */

add_action( 'plugins_loaded', 'flxa_pwa_skip_start_preload', 1 );
/**
 * Açılış adresine (flxa-start=1) gelen navigation preload isteği boşa gider: service worker açılış ekranını
 * önbellekten verir. Paneli boşuna iki kez oluşturmamak için sunucu hemen boş cevap döner.
 */
function flxa_pwa_skip_start_preload() {
	if ( isset( $_GET['flxa-start'], $_SERVER['HTTP_SERVICE_WORKER_NAVIGATION_PRELOAD'] ) ) { // phpcs:ignore WordPress.Security
		status_header( 204 );
		nocache_headers();
		exit;
	}
}
