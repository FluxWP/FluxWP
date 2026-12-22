<?php
/**
 * Test sitesi: kurum logosu yoksa ön yüzde FluxWP logosu (demo-logo klasöründeki dosyalar).
 */
add_filter(
	'flx_logo_files',
	static function ( $f ) {
		if ( ! empty( $f['light'] ) ) {
			return $f;
		}
		$u = content_url( 'mu-plugins/demo-logo/' );
		return array( 'light' => $u . 'logo.svg', 'dark' => $u . 'logo-beyaz.svg', 'icon' => $u . 'ikon.svg', 'alt' => 'FluxWP' ) + (array) $f;
	}
);
