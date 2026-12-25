<?php
/**
 * Kaynak metinler Türkçe. Paketi olmayan her dil İngilizceye düşer (Türkçeye değil).
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'load_textdomain_mofile',
	static function ( $file, $domain ) {
		if ( 'flx-login' !== $domain || is_readable( $file ) || is_readable( str_replace( '.mo', '.l10n.php', $file ) ) ) {
			return $file;
		}
		if ( 0 === strpos( basename( $file ), 'flx-login-tr' ) ) {
			return $file;
		}
		return __DIR__ . '/flx-login-en_US.mo';
	},
	20,
	2
);
