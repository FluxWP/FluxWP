<?php
/**
 * Flux Forms: Dashboard loader (required from includes/flx/flx-fork.php).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( is_admin() ) {
	add_action( 'admin_menu', array( 'FLXF_Dashboard', 'menu' ), 99 );
	add_action( 'admin_enqueue_scripts', array( 'FLXF_Dashboard', 'assets' ) );
	add_action( 'admin_post_flxf_dash_csv', array( 'FLXF_Dashboard', 'csv' ) );
}
