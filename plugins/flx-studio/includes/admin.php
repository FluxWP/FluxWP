<?php
/** Yönetim: tam ekran Stüdyo uygulaması (ortak React ekranı; klasik ekran yoktur). */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	function () {
		$cap = current_user_can( FLXST_CAP_USE ) ? FLXST_CAP_USE : FLXST_CAP_MANAGE;
		add_menu_page( __( 'Studio', 'flx-studio' ), __( 'Studio', 'flx-studio' ), $cap, 'flx-studio', 'flxst_render_app', 'none', 11 );
	}
);

function flxst_is_app_screen() {
	return is_admin() && isset( $_GET['page'] ) && 'flx-studio' === $_GET['page']; // phpcs:ignore WordPress.Security.NonceVerification
}

add_action(
	'admin_init',
	function () {
		if ( flxst_is_app_screen() ) {
			remove_action( 'admin_print_scripts', 'print_emoji_detection_script' );
			remove_action( 'admin_print_styles', 'print_emoji_styles' );
			remove_action( 'admin_enqueue_scripts', 'wp_enqueue_emoji_styles' );
		}
	}
);

/*
 * The page opens the same React screen as the FluxWP app (assets/flux/, tools/fluxapp/embed-sync.sh
 * flx-studio). Without Flux GraphQL or the bundle the page says it cannot open.
 */
function flxst_flux_available() {
	return file_exists( FLXST_DIR . 'assets/flux/flux-modules.js' ) && function_exists( 'flx_gql_ready' ) && flx_gql_ready();
}

/** Mount options of the screen besides what the Flux GraphQL shell adds (rest, nonce, locale…). */
function flxst_flux_options() {
	$accent = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
	return array(
		'appIcon'    => FLXST_URL . 'assets/icon.svg',
		'colors'     => array(
			'primary'         => $accent,
			'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
		),
	);
}

// Flux GraphQL screen shell: first data printed by PHP, in-place navigation from the menu.
add_action(
	'admin_menu',
	function () {
		if ( ! function_exists( 'flx_admin_screen' ) || ! flxst_flux_available() ) {
			return;
		}
		flx_admin_screen(
			'flx-studio',
			array(
				'module'       => 'studio',
				'assets_dir'   => FLXST_DIR . 'assets/flux/',
				'assets_url'   => FLXST_URL . 'assets/flux/',
				'version'      => FLXST_VERSION,
				'options'      => 'flxst_flux_options',
				'container_id' => 'flxst-app',
				'preload'      => array( array( 'FlxStudioWorkspace' ) ),
				'layout'       => 'full',
				'body_class'   => 'flxst-page',
			)
		);
	},
	20
);

/** The menu callback: the Flux GraphQL shell prints the screen (full layout, next to Flux Admin's rail in app mode). */
function flxst_render_app() {
	if ( function_exists( 'flx_admin_screen_page' ) ) {
		flx_admin_screen_page();
		return;
	}
	echo '<div class="wrap"><h1>' . esc_html__( 'Studio', 'flx-studio' ) . '</h1></div>';
}

add_action(
	'admin_head',
	function () {
		echo '<style>#toplevel_page_flx-studio .wp-menu-image{background:url(' . esc_url( FLXST_URL . 'assets/icon.svg?v=' . FLXST_VERSION ) . ') center/20px 20px no-repeat}#toplevel_page_flx-studio .wp-menu-image::before{content:none}</style>' . "\n";
		if ( flxst_is_app_screen() ) {
			echo '<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">' . "\n";
			echo '<meta name="theme-color" content="#0f1115" media="(prefers-color-scheme: dark)">' . "\n";
			// Flux GraphQL before 0.10 knows nothing of Flux Admin's app mode.
			echo '<style>html.flx-screen-full.wp-toolbar{padding-top:0!important}@media screen and (min-width:783px){body.flxa-appmode #flxst-app{top:var(--wp-admin--admin-bar--height,32px);left:var(--flxa-app-w,0px)}}@media screen and (max-width:782px){html:not(.flxa-kb) body.flxa-appmode.flxa-has-bottom #flxst-app{bottom:calc(67px + env(safe-area-inset-bottom))}}</style>' . "\n";
		}
	}
);

add_filter(
	'admin_viewport_meta',
	function ( $v ) {
		return flxst_is_app_screen() ? 'width=device-width,initial-scale=1.0,viewport-fit=cover' : $v;
	}
);

add_filter(
	'plugin_action_links_' . plugin_basename( FLXST_FILE ),
	function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=flx-studio' ) ) . '">' . esc_html__( 'Studio', 'flx-studio' ) . '</a>' );
		return $links;
	}
);
