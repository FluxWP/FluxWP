<?php
/**
 * Flux POS → Flux Payment geçişi.
 *
 * Flux POS (flx-pos) bu paketin parçası oldu. Sınıf, ayar ve tablo adları aynı kaldığı için kurulu sitede veri
 * taşınmaz: eski eklenti etkinse yalnız kapatılır (silinmez, kaldırma kodu çalışmaz). Eski eklentinin
 * kaldırma kodu (uninstall.php) POS hesaplarını ve ayarlarını siler; biri Eklentiler ekranından eski eklentiyi
 * silerse diye ikisinin yedeği tutulur ve silinmiş bulunursa geri yazılır.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

const FLXPAY_LEGACY_POS = 'flx-pos/flx-pos.php';
const FLXPAY_POS_BACKUP = 'flxpay_pos_backup';

/** Eski Flux POS etkin eklentiler listesinde mi. */
function flxpay_legacy_listed() {
	$active = (array) get_option( 'active_plugins', array() );
	if ( is_multisite() ) {
		$active = array_merge( $active, array_keys( (array) get_site_option( 'active_sitewide_plugins', array() ) ) );
	}
	return in_array( FLXPAY_LEGACY_POS, $active, true );
}

/** Eski eklentiyi kapatır (silmez). */
function flxpay_deactivate_legacy( $network_wide = false ) {
	if ( ! function_exists( 'deactivate_plugins' ) ) {
		require_once ABSPATH . 'wp-admin/includes/plugin.php';
	}
	if ( is_plugin_active( FLXPAY_LEGACY_POS ) || is_plugin_active_for_network( FLXPAY_LEGACY_POS ) ) {
		deactivate_plugins( FLXPAY_LEGACY_POS, true, $network_wide || is_plugin_active_for_network( FLXPAY_LEGACY_POS ) );
		return true;
	}
	return false;
}

/** Etkinleşince: eski POS kapanır, ayarların yedeği alınır. */
function flxpay_on_activate( $network_wide = false ) {
	flxpay_deactivate_legacy( $network_wide );
	flxpay_pos_backup();
}

/** POS hesapları ve ayarlarının yedeği (şifreli anahtarlar olduğu gibi). */
function flxpay_pos_backup() {
	$acc = get_option( 'flxpos_accounts', false );
	$set = get_option( 'flxpos_settings', false );
	if ( false === $acc && false === $set ) {
		return;
	}
	update_option(
		FLXPAY_POS_BACKUP,
		array(
			'accounts' => $acc,
			'settings' => $set,
			'at'       => time(),
		),
		false
	);
}

/** Eski eklentinin kaldırma kodu sildiyse yedekten geri yaz. */
function flxpay_pos_restore() {
	if ( false !== get_option( 'flxpos_accounts', false ) || false !== get_option( 'flxpos_settings', false ) ) {
		return false;
	}
	$b = get_option( FLXPAY_POS_BACKUP, array() );
	if ( ! is_array( $b ) || ( empty( $b['accounts'] ) && empty( $b['settings'] ) ) ) {
		return false;
	}
	if ( false !== $b['accounts'] ) {
		update_option( 'flxpos_accounts', $b['accounts'], false );
	}
	if ( false !== $b['settings'] ) {
		update_option( 'flxpos_settings', $b['settings'] );
	}
	return true;
}

foreach ( array( 'flxpos_accounts', 'flxpos_settings' ) as $flxpay_opt ) {
	add_action( 'update_option_' . $flxpay_opt, 'flxpay_pos_backup' );
	add_action( 'add_option_' . $flxpay_opt, 'flxpay_pos_backup' );
}
/* Eski eklenti silinirken kaldırma kodu ayarları siler; bittiğinde geri yazılır. */
add_action( 'deleted_plugin', static function ( $file ) {
	if ( FLXPAY_LEGACY_POS === $file ) {
		flxpay_pos_restore();
	}
} );
add_action(
	'admin_init',
	static function () {
		if ( flxpay_pos_restore() ) {
			set_transient( 'flxpay_notice', __( 'POS hesapları ve ayarları yedekten geri yüklendi.', 'flx-payment' ), 120 );
		}
		if ( ! flxpay_legacy_listed() || ! current_user_can( 'activate_plugins' ) ) {
			return;
		}
		flxpay_pos_backup();
		flxpay_deactivate_legacy();
		set_transient( 'flxpay_notice', __( 'Flux POS artık Flux Payment\'ın parçası; eski eklenti kapatıldı, POS hesapları, ayarları ve işlemleri korundu. Eski eklentiyi Eklentiler ekranından silebilirsiniz.', 'flx-payment' ), 120 );
	},
	1
);
add_action(
	'admin_notices',
	static function () {
		$n = get_transient( 'flxpay_notice' );
		if ( ! $n || ! current_user_can( 'activate_plugins' ) ) {
			return;
		}
		delete_transient( 'flxpay_notice' );
		echo '<div class="notice notice-success is-dismissible"><p>' . esc_html( (string) $n ) . '</p></div>';
	}
);
