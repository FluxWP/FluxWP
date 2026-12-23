<?php
/**
 * Hooks of the classes that load only when the hook fires.
 *
 * @package FLX_Blocks
 */

defined( 'ABSPATH' ) || exit;

/* The CSS the blocks collected for the page head. Without the class no block has added any. */
add_action(
	'wp_enqueue_scripts',
	static function () {
		if ( class_exists( 'Flx_Blocks_CSS', false ) ) {
			Flx_Blocks_CSS::get_instance()->frontend_block_css();
		}
	},
	180
);

/* Submissions of the form blocks. */
foreach ( array( 'wp_ajax_', 'wp_ajax_nopriv_' ) as $flxbk_prefix ) {
	add_action( $flxbk_prefix . 'fxb_process_ajax_submit', static fn() => FXB_Ajax_Form::get_instance()->process_ajax() );
	add_action( $flxbk_prefix . 'fxb_process_advanced_form_submit', static fn() => FXB_Ajax_Advanced_Form::get_instance()->process_ajax() );
}
unset( $flxbk_prefix );

add_action( 'rest_api_init', array( 'Flx_Blocks_Design_Library', 'routes' ) );
