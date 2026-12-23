<?php
/** Yönetim: tam ekran Sosyal Medya uygulaması (ortak React ekranı; klasik ekran yoktur). */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	function () {
		$cap   = current_user_can( FLXSM_CAP_POST ) ? FLXSM_CAP_POST : FLXSM_CAP_MANAGE;
		$title = __( 'Social Media', 'flx-social' );
		$n     = flxsm_can_publish() ? (int) ( flxsm_counts()['pending'] ?? 0 ) : 0;
		$menu  = $title . ( $n ? ' <span class="awaiting-mod count-' . $n . '"><span class="pending-count">' . number_format_i18n( $n ) . '</span></span>' : '' );
		add_menu_page( $title, $menu, $cap, 'flx-social', 'flxsm_render_app', 'none', 12 );
	}
);

function flxsm_is_app_screen() {
	return is_admin() && isset( $_GET['page'] ) && 'flx-social' === $_GET['page']; // phpcs:ignore WordPress.Security.NonceVerification
}

add_action(
	'admin_init',
	function () {
		if ( flxsm_is_app_screen() ) {
			remove_action( 'admin_print_scripts', 'print_emoji_detection_script' );
			remove_action( 'admin_print_styles', 'print_emoji_styles' );
			remove_action( 'admin_enqueue_scripts', 'wp_enqueue_emoji_styles' );
		}
	}
);

/*
 * The screen is the same React screen as the FluxWP app (assets/flux/, tools/fluxapp/embed-sync.sh
 * flx-social). Without Flux GraphQL or the bundle the page says it cannot open.
 */
function flxsm_flux_available() {
	return file_exists( FLXSM_DIR . 'assets/flux/flux-modules.js' ) && function_exists( 'flx_gql_ready' ) && function_exists( 'flx_gql_all_caps' ) && flx_gql_ready();
}

/** Mount options of the screen besides what the Flux GraphQL shell adds (rest, nonce, locale…). */
function flxsm_flux_options() {
	$accent = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
	return array(
		'appIcon'    => FLXSM_URL . 'assets/icon.svg',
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
		if ( ! function_exists( 'flx_admin_screen' ) || ! flxsm_flux_available() ) {
			return;
		}
		flx_admin_screen(
			'flx-social',
			array(
				'module'       => 'flxsm-social',
				'assets_dir'   => FLXSM_DIR . 'assets/flux/',
				'assets_url'   => FLXSM_URL . 'assets/flux/',
				'version'      => FLXSM_VERSION,
				'options'      => 'flxsm_flux_options',
				'container_id' => 'flxsm-app',
				'preload'      => array( array( 'FlxSocialBoot' ), array( 'FlxSocialCounts' ), array( 'FlxSocialStats', array( 'days' => 30 ) ) ),
				'layout'       => 'full',
				'body_class'   => 'flxsm-page',
			)
		);
	},
	20
);

/** The menu callback: the Flux GraphQL shell prints the screen (full layout, next to Flux Admin's rail in app mode). */
function flxsm_render_app() {
	if ( function_exists( 'flx_admin_screen_page' ) ) {
		flx_admin_screen_page();
		return;
	}
	echo '<div class="wrap"><h1>' . esc_html__( 'Social Media', 'flx-social' ) . '</h1></div>';
}

add_action(
	'admin_head',
	function () {
		echo '<style>#toplevel_page_flx-social .wp-menu-image{background:url(' . esc_url( FLXSM_URL . 'assets/icon.svg?v=' . FLXSM_VERSION ) . ') center/20px 20px no-repeat}#toplevel_page_flx-social .wp-menu-image::before{content:none}</style>' . "\n";
		if ( flxsm_is_app_screen() ) {
			echo '<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">' . "\n";
			echo '<meta name="theme-color" content="#0f1115" media="(prefers-color-scheme: dark)">' . "\n";
			// Flux GraphQL before 0.10 knows nothing of Flux Admin's app mode.
			echo '<style>html.flx-screen-full.wp-toolbar{padding-top:0!important}@media screen and (min-width:783px){body.flxa-appmode #flxsm-app{top:var(--wp-admin--admin-bar--height,32px);left:var(--flxa-app-w,0px)}}@media screen and (max-width:782px){html:not(.flxa-kb) body.flxa-appmode.flxa-has-bottom #flxsm-app{bottom:calc(67px + env(safe-area-inset-bottom))}}</style>' . "\n";
		}
	}
);

add_filter(
	'admin_viewport_meta',
	function ( $v ) {
		return flxsm_is_app_screen() ? 'width=device-width,initial-scale=1.0,viewport-fit=cover' : $v;
	}
);

add_filter(
	'plugin_action_links_' . plugin_basename( FLXSM_FILE ),
	function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=flx-social' ) ) . '">' . esc_html__( 'Social Media', 'flx-social' ) . '</a>' );
		return $links;
	}
);
