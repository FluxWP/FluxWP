<?php
/**
 * Flux Forms: Automations (Otomasyonlar) loader. Required from includes/flx/flx-fork.php.
 *
 * Flows ("when a form is submitted / a payment is completed → do these steps") stored as a
 * private custom post type. Certificate steps call the Flux Certificates plugin's public PHP API
 * (guarded with function_exists), so that plugin stays untouched.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'FLXF_Automations', false ) ) {
	add_action( 'init', array( 'FLXF_Automations', 'register_cpt' ) );
	add_action( 'wp_enqueue_scripts', array( 'FLXF_Automations', 'enqueue_front_style' ), 999 );
	add_action( 'wp_footer', array( 'FLXF_Automations', 'enqueue_front_style' ), 5 );
	/* Other plugins that show the card outside a form page (e.g. the WooCommerce order received page). */
	add_action( 'flxf_enqueue_certificate_card', array( 'FLXF_Automations', 'enqueue_card' ) );
	add_action( 'flxf_automations_cleanup', array( 'FLXF_Automations', 'cleanup_locks' ) );
	add_action(
		'admin_init',
		function () {
			if ( ! wp_next_scheduled( FLXF_Automations::CRON_HOOK ) ) {
				wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', FLXF_Automations::CRON_HOOK );
			}
			FLXF_Automations::upgrade_donation_form_steps();
		}
	);
	add_filter( 'flxf_submit_response', array( 'FLXF_Automations_Engine', 'on_response' ), 10, 2 );
	add_action( 'efb_after_form_integration', array( 'FLXF_Automations_Engine', 'on_integration' ), 20, 1 );
	add_action( 'shutdown', array( 'FLXF_Automations_Engine', 'on_shutdown' ), 1 );
	add_action( 'flxf_automations_resume', array( 'FLXF_Automations_Engine', 'resume' ), 10, 1 );
	add_action( 'flxf_external_payment', array( 'FLXF_Automations_Engine', 'on_external_payment' ), 10, 1 );
	// The builder's templates are read over GraphQL too (not only in wp-admin).
	add_filter( 'flxf_builder_templates', array( 'FLXF_Automations_Admin', 'builder_template' ) );
	if ( is_admin() ) {
		add_action( 'admin_menu', array( 'FLXF_Automations_Admin', 'menu' ), 99 );
	}
}

if ( ! function_exists( 'flxf_automations_form_issues_certificate' ) ) {
	/**
	 * 2.1.0: does an enabled flow make a certificate for this form (trigger on this form or on every
	 * form, with a "create certificate" step)? Flux Donate asks this so a form paid on the WooCommerce
	 * checkout does not get a second certificate from the order.
	 *
	 * @param int $form_id Form id.
	 * @return bool
	 */
	function flxf_automations_form_issues_certificate( $form_id ) {
		$form_id = (int) $form_id;
		foreach ( FLXF_Automations::get_flows( true ) as $flow ) {
			$fid = (int) ( $flow['trigger']['form_id'] ?? 0 );
			if ( $fid && $fid !== $form_id ) {
				continue;
			}
			foreach ( (array) $flow['actions'] as $a ) {
				if ( 'create_certificate' === ( $a['type'] ?? '' ) ) {
					return true;
				}
			}
		}
		return false;
	}
}

