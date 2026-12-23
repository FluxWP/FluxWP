<?php
/**
 * GraphQL (Flux GraphQL) and the shared React screens of the theme.
 *
 * - The schema loads only inside a GraphQL request (lazy).
 * - Theme Settings and System Check open the same React screens as the FluxWP app (assets/flux/,
 *   tools/fluxapp/embed-sync.sh fluxwp). There are no classic pages: without Flux GraphQL (0.2.0+) or the
 *   bundle the page says it cannot open.
 * - The presets of FluxWP Panel (1.10.0+) are tabs of Theme Settings; without it only the settings are there.
 *
 * @package fluxwp
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once get_theme_file_path( 'inc/services/class-flx-theme-dto.php' );
require_once get_theme_file_path( 'inc/services/class-flx-theme-service.php' );

add_action(
	'flx_gql_register',
	static function () {
		if ( ! function_exists( 'flx_gql_all_caps' ) ) {
			return;
		}
		require_once get_theme_file_path( 'inc/graphql/schema.php' );
	}
);

add_filter(
	'flx_gql_persisted_manifests',
	static function ( $m ) {
		$m           = is_array( $m ) ? $m : array();
		$m['fluxwp'] = get_theme_file_path( 'graphql/persisted-queries.json' );
		return $m;
	}
);

/* Cached reads (global styles, settings) are dropped when the Site Editor styles or the theme change. */
add_action( 'save_post_wp_global_styles', array( 'FLX_Theme_Service', 'purge' ) );
add_action( 'switch_theme', array( 'FLX_Theme_Service', 'purge' ) );

/* FluxWP app: both screens are native there (same React code, data over GraphQL). */
add_filter(
	'flxapp_modules',
	static function ( $m ) {
		$m                       = is_array( $m ) ? $m : array();
		$m['flxt-theme-settings'] = array(
			'title'   => __( 'Theme Settings', 'fluxwp' ),
			'cap'     => 'manage_options',
			'menu'    => 'flx-ayarlar',
			'url'     => admin_url( 'themes.php?page=flx-ayarlar' ),
			'api'     => home_url( '/graphql' ),
			'icon'    => 'settings',
			'version' => FLX_VERSION,
			'order'   => 70,
		);
		$m['flxt-theme-system']   = array(
			'title'   => __( 'System Check', 'fluxwp' ),
			'cap'     => 'manage_options',
			'menu'    => 'flx-sistem',
			'url'     => flx_sk_url(),
			'api'     => home_url( '/graphql' ),
			'icon'    => 'shield',
			'version' => FLX_VERSION,
			'order'   => 71,
		);
		return $m;
	}
);

/* ---------- wp-admin: the shared React screens ---------- */

/** The bundle is in the theme and Flux GraphQL (0.2.0+) is ready. */
function flx_flux_available() {
	return file_exists( get_theme_file_path( 'assets/flux/flux-modules.js' ) ) && function_exists( 'flx_gql_ready' ) && function_exists( 'flx_gql_all_caps' ) && flx_gql_ready();
}

/** The chunked bundle loads as an ES module. */
function flx_flux_module_tag( $tag, $handle ) {
	if ( 'flx-flux' !== $handle ) {
		return $tag;
	}
	return (string) preg_replace_callback(
		'/<script\b[^>]*\ssrc=[^>]*>/',
		static function ( $m ) {
			$open = (string) preg_replace( '/\stype=("|\')[^"\']*\1/', '', $m[0] );
			return (string) preg_replace( '/^<script\b/', '<script type="module"', $open );
		},
		$tag,
		1
	);
}

/**
 * Mount options of a screen besides what the shell adds (rest, nonce, locale…).
 *
 * @param string $page Admin page slug (flx-ayarlar | flx-sistem).
 */
function flx_flux_options( $page = '' ) { // phpcs:ignore Generic.CodeAnalysis.UnusedFunctionParameter.Found -- the shell passes the page.
	$accent = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
	return array(
		'colors' => array(
			'primary'         => $accent,
			'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
		),
	);
}

/** FluxWP Panel has the presets as a React panel (1.10.0+): Theme Settings shows it in its own tabs. */
function flx_presets_in_settings(): bool {
	return class_exists( 'FLXK_Presets_Service' );
}

/*
 * FluxWP Panel gives up its own Presets page only for a theme that shows them. 'screen' is the module of the tab;
 * an older FluxWP Panel has no panel for it and keeps its page.
 */
add_action(
	'after_setup_theme',
	static function () {
		if ( flx_presets_in_settings() ) {
			add_theme_support( 'flx-setup-panel', array( 'page' => 'flx-ayarlar', 'arg' => 'bolum', 'value' => 'onayarlar', 'screen' => 'flxt-theme-settings' ) );
		}
	},
	20
);

/**
 * First queries of Theme Settings: the settings, and the preset list when that tab is opened.
 *
 * @return list<array{0:string}>
 */
function flx_flux_settings_preload(): array {
	$tab = isset( $_GET['bolum'] ) ? sanitize_key( wp_unslash( $_GET['bolum'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$out = array( array( 'FlxThemeSettings' ), array( 'FlxThemeMigrationSources' ) );
	if ( 'onayarlar' === $tab && flx_presets_in_settings() ) {
		$out[] = array( 'FlxSetupPresets' );
	}
	return $out;
}

// Flux GraphQL screen shell: first data printed by PHP, in-place navigation from the menu.
add_action(
	'admin_menu',
	static function () {
		if ( ! function_exists( 'flx_admin_screen' ) || ! flx_flux_available() ) {
			return;
		}
		$base = array(
			'assets_dir' => get_theme_file_path( 'assets/flux/' ),
			'assets_url' => get_theme_file_uri( 'assets/flux/' ),
			'version'    => FLX_VERSION,
			'options'    => 'flx_flux_options',
			'wrap_class' => 'flx-flux-wrap',
		);
		flx_admin_screen(
			'flx-ayarlar',
			$base + array(
				'module'       => 'flxt-theme-settings',
				'container_id' => 'flx-theme-settings-app',
				'start_param'  => 'bolum',
				'preload'      => 'flx_flux_settings_preload',
				'enqueue'      => static fn () => wp_enqueue_media(), // Payment logos and the logo of the organisation profile.
				'needs'        => array( 'wp.media' ),
				'late'         => true, // In place the screen opens first, then the shell brings the media library.
			)
		);
		flx_admin_screen(
			'flx-sistem',
			$base + array(
				'module'       => 'flxt-theme-system',
				'container_id' => 'flx-theme-system-app',
			)
		);
	},
	20
);

/**
 * Loads the bundle for one screen.
 *
 * @param string $module  flxt-theme-settings | flxt-theme-system.
 * @param string $page    Admin page slug.
 * @param string $root_id Mount element ID.
 */
function flx_flux_assets( $module, $page, $root_id ) {
	if ( function_exists( 'flx_admin_screen_current' ) && '' !== flx_admin_screen_current() ) {
		return; // The screen shell loads it.
	}
	$ver  = FLX_VERSION . '-' . (int) filemtime( get_theme_file_path( 'assets/flux/flux-modules.js' ) );
	$opts = array_merge(
		array(
			'module'   => $module,
			'rest'     => rest_url(),
			'nonce'    => wp_create_nonce( 'wp_rest' ),
			'locale'   => get_user_locale(),
			'siteName' => get_bloginfo( 'name' ),
			'adminUrl' => admin_url(),
			'theme'    => 'light',
		),
		flx_flux_options( $page )
	);
	if ( 'flxt-theme-settings' === $module ) {
		wp_enqueue_media(); // Payment logos and the logo of the organisation profile.
	}
	wp_enqueue_style( 'flx-flux', get_theme_file_uri( 'assets/flux/flux-modules.css' ), array(), $ver );
	wp_enqueue_script( 'flx-flux', get_theme_file_uri( 'assets/flux/flux-modules.js' ), array(), $ver, true );
	add_filter( 'script_loader_tag', 'flx_flux_module_tag', 10, 2 );
	// Light / dark follows Flux Admin (html.flxa-dark), also when the user switches it on the page.
	wp_add_inline_script(
		'flx-flux',
		'(function(){var h=document.documentElement,id=' . wp_json_encode( $root_id ) . ',o=' . wp_json_encode( $opts ) . ';o.theme=h.classList.contains("flxa-dark")?"dark":"light";var slot=window.FluxModulesOptions||(window.FluxModulesOptions={});slot.id=id;slot.opts=o;function sync(){var el=document.getElementById(id);if(el)el.dataset.theme=h.classList.contains("flxa-dark")?"dark":"light";}new MutationObserver(sync).observe(h,{attributes:true,attributeFilter:["class"]});function go(){if(slot.done||!window.FluxModules)return;var el=document.getElementById(slot.id);if(!el)return;slot.done=true;try{window.FluxModules.mount(el,slot.opts);}catch(e){el.textContent=String(e&&e.message||e);}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);go();})();',
		'before'
	);
}

/** Prints the mount point of a React screen, or the "could not be loaded" box when it cannot open. */
function flx_flux_root( $root_id ) {
	if ( function_exists( 'flx_admin_screen_render' ) && flx_admin_screen_render() ) {
		return;
	}
	if ( ! flx_flux_available() ) {
		if ( function_exists( 'flx_admin_screen_unavailable' ) ) {
			flx_admin_screen_unavailable();
		} else {
			echo '<div class="wrap"><div class="notice notice-error"><p>' . esc_html__( 'Flux GraphQL is not active, so FluxWP screens cannot open.', 'fluxwp' ) . '</p></div></div>';
		}
		return;
	}
	echo '<style>#' . esc_attr( $root_id ) . '.flux-root{height:auto;background:transparent;font-family:inherit}</style>';
	echo '<div class="wrap flx-flux-wrap"><div id="' . esc_attr( $root_id ) . '"><noscript>' . esc_html__( 'JavaScript is required for this screen.', 'fluxwp' ) . '</noscript></div>';
	if ( function_exists( 'flx_admin_screen_failsafe' ) ) {
		flx_admin_screen_failsafe( $root_id );
	}
	echo '</div>';
}

/* Assets are enqueued for the two pages only. */
add_action(
	'admin_enqueue_scripts',
	static function ( $hook ) {
		if ( ! flx_flux_available() ) {
			return;
		}
		if ( 'appearance_page_flx-ayarlar' === $hook ) {
			flx_flux_assets( 'flxt-theme-settings', 'flx-ayarlar', 'flx-theme-settings-app' );
		} elseif ( 'appearance_page_flx-sistem' === $hook ) {
			flx_flux_assets( 'flxt-theme-system', 'flx-sistem', 'flx-theme-system-app' );
		}
	}
);
