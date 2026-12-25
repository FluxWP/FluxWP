<?php
/**
 * Kaldırma: ayarlar, gizli değerler, imza anahtarı önbelleği ve durum silinir. Hesap bağlantıları yalnız ayarda
 * "Eklenti silinince bağlantıları da sil" işaretliyse gider.
 *
 * @package FLX_Login
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

global $wpdb;

$flxlg_s = get_option( 'flxlg_settings', array() );
if ( is_array( $flxlg_s ) && ! empty( $flxlg_s['delete_data'] ) ) {
	$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}flxlg_identities" ); // phpcs:ignore WordPress.DB
	delete_metadata( 'user', 0, 'flxlg_no_password', '', true );
	delete_metadata( 'user', 0, 'flxlg_confirmed_email', '', true );
	delete_option( 'flxlg_db_version' );
}
foreach ( array( 'flxlg_settings', 'flxlg_secrets', 'flxlg_status', 'flxlg_jwks_google', 'flxlg_jwks_apple' ) as $flxlg_opt ) {
	delete_option( $flxlg_opt );
}
