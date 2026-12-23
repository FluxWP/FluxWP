<?php
/**
 * Flux App: POS ekranı uygulamada da aynı React ekranı (@fluxwp/modules `flxpos-pos`, veri GraphQL).
 * Gizli anahtarlar yalnız yazılır, geri okunmaz.
 *
 * @flx-lazy flxapp_modules
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'flxapp_modules',
	static function ( $m ) {
		$m               = is_array( $m ) ? $m : array();
		$m['flxpos-pos'] = array(
			'title'   => __( 'Ödemeler', 'flx-payment' ),
			'cap'     => FLXPAY_Ledger::CAP_VIEW,
			'menu'    => 'flx-payment',
			'url'     => admin_url( 'admin.php?page=flx-payment' ),
			'api'     => home_url( '/graphql' ),
			'icon'    => 'card',
			'version' => FLXPOS_VERSION,
			'order'   => 62,
		);
		return $m;
	}
);
