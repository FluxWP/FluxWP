<?php
/**
 * Flux Admin kaldırılınca ayarlarını, menü düzenlerini, kişisel tercihleri (tema, sabitlemeler, modül filtreleri) ve önbelleklerini siler.
 * Yetkiler sekmesindeki değişiklikler WordPress rollerinde kalır; yedeği (flxa_caps_backup) de durur ki gerekirse elle dönülebilsin.
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

foreach ( array( 'flxa_settings', 'flxa_menus', 'flxa_menu_catalog', 'flxr_2fa', 'flxr_2fa_rewrite' ) as $flxa_opt ) {
	delete_option( $flxa_opt );
}
foreach ( array( 'flxa_mode', 'flxa_pins', 'flxa_away', 'flxa_sub_away', 'flxa_sub_keep', 'flxa_wprefs', 'flxa_task_list', 'flxa_list_pp', 'flx_2fa', 'flx_2fa_step', 'flx_2fa_fail', 'flx_2fa_code', 'flx_2fa_sent', 'flx_2fa_devices', 'flx_2fa_remind', 'flx_2fa_since' ) as $flxa_meta ) {
	delete_metadata( 'user', 0, $flxa_meta, '', true );
}

global $wpdb;
$wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE '\\_transient\\_flxa\\_%' OR option_name LIKE '\\_transient\\_timeout\\_flxa\\_%'" ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
