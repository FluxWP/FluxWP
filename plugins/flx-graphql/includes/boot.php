<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-graphql
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/locale.php ---------- */

/*
 * Every FluxWP plugin ships its translations in its own languages/ folder and maps the WordPress language
 * folder path to it (languages/locale-loader.php, `load_textdomain_mofile`). The first load therefore succeeds
 * without WordPress learning the plugin's folder, and any later language switch (this request, an e-mail in
 * the donor's language, switch_to_user_locale()) looked only in wp-content/languages/plugins, found nothing and
 * left the plugin in English. The plugin's own folder is the answer for its text domain in every locale.
 */
add_filter(
	'lang_dir_for_domain',
	static function ( $path, $domain, $locale ) {
		if ( $path || ! is_string( $domain ) || ! preg_match( '/^flx-[a-z0-9-]+$/', $domain ) ) {
			return $path;
		}
		$dir = WP_PLUGIN_DIR . '/' . $domain . '/languages/';
		return is_dir( $dir ) ? $dir : $path;
	},
	10,
	3
);
