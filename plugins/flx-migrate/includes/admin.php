<?php
/**
 * Tools › Flux Migrate: the Transfers screen (React, Flux GraphQL). There is no classic page: without Flux GraphQL
 * or the bundle the page says it cannot open (WP-CLI: `wp flx-migrate scan | run` still works).
 *
 * @package FlxMigrate
 */

defined( 'ABSPATH' ) || exit;

final class FLXM_Admin {

	const SLUG = 'flx-migrate';
	const CAP  = 'manage_options';

	/** @var string */
	private static $hook = '';

	public static function init(): void {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_menu', array( __CLASS__, 'register_screen' ), 20 );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( FLX_MIGRATE_FILE ), array( __CLASS__, 'action_links' ) );
	}

	public static function url(): string {
		return admin_url( 'tools.php?page=' . self::SLUG );
	}

	public static function menu(): void {
		self::$hook = (string) add_management_page( 'Flux Migrate', 'Flux Migrate', self::CAP, self::SLUG, array( __CLASS__, 'render' ) );
	}

	/** @param array<int|string,string> $links Plugin row links. @return array<int|string,string> */
	public static function action_links( $links ): array {
		$links = is_array( $links ) ? $links : array();
		array_unshift( $links, '<a href="' . esc_url( self::url() ) . '">' . esc_html__( 'Transfers', 'flx-migrate' ) . '</a>' );
		return $links;
	}

	/** The React bundle and Flux GraphQL are there. */
	public static function flux_available(): bool {
		return file_exists( FLX_MIGRATE_DIR . '/assets/flux/flux-modules.js' ) && function_exists( 'flx_gql_ready' ) && function_exists( 'flx_gql_all_caps' ) && flx_gql_ready();
	}

	/** @return array<string,mixed> */
	public static function flux_options(): array {
		$accent = function_exists( 'flxa_accent' ) ? (string) flxa_accent() : '#2c7a64';
		return array(
			'colors'  => array(
				'primary'         => $accent,
				'primaryContrast' => function_exists( 'flxa_on_color' ) ? (string) flxa_on_color( $accent ) : '#ffffff',
			),
			'appIcon' => FLX_MIGRATE_URL . 'assets/icon.svg',
		);
	}

	/** Flux GraphQL screen shell: first data printed by PHP, no spinner on the first visit. */
	public static function register_screen(): void {
		if ( ! function_exists( 'flx_admin_screen' ) || ! self::flux_available() ) {
			return;
		}
		flx_admin_screen(
			self::SLUG,
			array(
				'module'       => 'flxm-migrate',
				'assets_dir'   => FLX_MIGRATE_DIR . '/assets/flux/',
				'assets_url'   => FLX_MIGRATE_URL . 'assets/flux/',
				'version'      => FLX_MIGRATE_VERSION,
				'options'      => array( __CLASS__, 'flux_options' ),
				'container_id' => 'flxm-app',
				'preload'      => array( array( 'FlxMigrateOverview' ) ),
				'wrap_class'   => 'flxm-react',
			)
		);
	}

	/** The chunked bundle loads as an ES module. */
	public static function flux_module_tag( $tag, $handle ) {
		if ( 'flxm-flux' !== $handle ) {
			return $tag;
		}
		return (string) preg_replace_callback(
			'/<script\b[^>]*\ssrc=[^>]*>/',
			static function ( $m ) {
				$open = (string) preg_replace( '/\stype=("|\')[^"\']*\1/', '', $m[0] );
				return (string) preg_replace( '/^<script\b/', '<script type="module"', $open );
			},
			(string) $tag,
			1
		);
	}

	/** Fallback loader when the Flux GraphQL screen shell is not the one opening the page. */
	public static function assets( $hook ): void {
		if ( $hook !== self::$hook || ! self::flux_available() ) {
			return;
		}
		if ( function_exists( 'flx_admin_screen_current' ) && '' !== flx_admin_screen_current() ) {
			return; // The shell loads the bundle.
		}
		$ver  = FLX_MIGRATE_VERSION . '-' . (int) filemtime( FLX_MIGRATE_DIR . '/assets/flux/flux-modules.js' );
		$opts = array_merge(
			array(
				'module'   => 'flxm-migrate',
				'rest'     => rest_url(),
				'nonce'    => wp_create_nonce( 'wp_rest' ),
				'locale'   => get_user_locale(),
				'siteName' => get_bloginfo( 'name' ),
				'adminUrl' => admin_url(),
				'theme'    => 'light',
			),
			self::flux_options()
		);
		wp_enqueue_style( 'flxm-flux', FLX_MIGRATE_URL . 'assets/flux/flux-modules.css', array(), $ver );
		wp_enqueue_script( 'flxm-flux', FLX_MIGRATE_URL . 'assets/flux/flux-modules.js', array(), $ver, true );
		add_filter( 'script_loader_tag', array( __CLASS__, 'flux_module_tag' ), 10, 2 );
		wp_add_inline_script(
			'flxm-flux',
			'(function(){var h=document.documentElement,o=' . wp_json_encode( $opts ) . ';o.theme=h.classList.contains("flxa-dark")?"dark":"light";var slot=window.FluxModulesOptions||(window.FluxModulesOptions={});slot.id="flxm-app";slot.opts=o;function go(){if(slot.done||!window.FluxModules)return;var el=document.getElementById(slot.id);if(!el)return;slot.done=true;try{window.FluxModules.mount(el,slot.opts);}catch(e){el.textContent=String(e&&e.message||e);}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);go();})();',
			'before'
		);
	}

	public static function render(): void {
		if ( ! current_user_can( self::CAP ) ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'flx-migrate' ), 403 );
		}
		if ( function_exists( 'flx_admin_screen_render' ) && flx_admin_screen_render() ) {
			return;
		}
		if ( ! self::flux_available() ) {
			if ( function_exists( 'flx_admin_screen_unavailable' ) ) {
				flx_admin_screen_unavailable();
			} else {
				echo '<div class="wrap"><h1>Flux Migrate</h1><p>' . esc_html__( 'This screen needs Flux GraphQL. Install and activate it, then reload. WP-CLI works without it: wp flx-migrate scan | run.', 'flx-migrate' ) . '</p></div>';
			}
			return;
		}
		echo '<style>#flxm-app.flux-root{height:auto;background:transparent;font-family:inherit}</style>';
		echo '<div class="wrap flxm-react"><div id="flxm-app"><noscript>' . esc_html__( 'JavaScript is required for this screen.', 'flx-migrate' ) . '</noscript></div>';
		if ( function_exists( 'flx_admin_screen_failsafe' ) ) {
			flx_admin_screen_failsafe( 'flxm-app' );
		}
		echo '</div>';
	}
}
