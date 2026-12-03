<?php
/**
 * App access (0.11.0): a tab of the user's own profile (profile.php#app), not a page of its own. It shows the same
 * React screen as the FluxWP app (@fluxwp/modules `flxapp-access`, startPage "profile": no page title, the profile
 * card is the frame): own devices, app sessions, API keys and the desktop app download.
 *
 * Flux Admin's profile groups the section into the "App access" tab (flxa_profile_tabs); without Flux Admin it is a
 * plain section at the end of the profile. Other users' sessions are under Application › All access (administrators).
 *
 * @package flx-app
 */

defined( 'ABSPATH' ) || exit;

/** Address of the App access tab (old links to users.php?page=flx-app come here too). */
function flxapp_access_url(): string {
	return admin_url( 'profile.php#app' );
}

add_filter(
	'flxa_profile_tabs',
	static function ( $tabs, $user ) {
		$tabs = is_array( $tabs ) ? $tabs : array();
		if ( $user instanceof WP_User && get_current_user_id() === (int) $user->ID && function_exists( 'flxapp_flux_available' ) && flxapp_flux_available() ) {
			$tabs[] = array(
				'id'    => 'app',
				'label' => __( 'App access', 'flx-app' ),
				'icon'  => 'lock',
				'order' => 35,
				'match' => array( '#flxapp-app' ),
			);
		}
		return $tabs;
	},
	10,
	2
);

add_action(
	'show_user_profile',
	static function ( $user ) {
		if ( ! $user instanceof WP_User || ! function_exists( 'flxapp_flux_available' ) || ! flxapp_flux_available() ) {
			return;
		}
		echo '<h2 id="app" data-flxa-tab="app">' . esc_html__( 'App access', 'flx-app' ) . '</h2>';
		echo '<div class="flxapp-pf"><style>#flxapp-app.flux-root{height:auto;background:transparent;font-family:inherit}.flxapp-pf .flx-page{padding:0;max-width:none}</style>';
		echo '<div id="flxapp-app"><noscript>' . esc_html__( 'JavaScript is required for this screen.', 'flx-app' ) . '</noscript></div>';
		if ( function_exists( 'flx_admin_screen_failsafe' ) ) {
			flx_admin_screen_failsafe( 'flxapp-app' );
		}
		echo '</div>';
	},
	30
);

add_action(
	'admin_enqueue_scripts',
	static function ( $hook ) {
		if ( 'profile.php' === $hook && function_exists( 'flxapp_flux_available' ) && flxapp_flux_available() ) {
			flxapp_flux_assets( 'flx-app' );
		}
	}
);
