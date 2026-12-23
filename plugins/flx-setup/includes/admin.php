<?php
/**
 * Presets in wp-admin: the menu item (Appearance › Presets, themes.php?page=flx-presets), the notices of the other
 * pages and the export download. The screen itself is React (packages/modules/src/setup/PresetsScreen.tsx) on
 * FLXK_Presets_Service; a theme that hosts it as a tab of its own settings screen says so with
 * add_theme_support( 'flx-setup-panel' ), see flxk_panel_in_theme().
 *
 * @flx-lazy admin_menu, admin_notices, admin_post_flxk_export
 * @flx-lazy-order 21
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	function () {
		$hook = add_theme_page( __( 'Presets', 'flx-setup' ), __( 'Presets', 'flx-setup' ), flxk_cap(), 'flx-presets', 'flxk_render_page' );
		if ( flxk_panel_in_theme() ) {
			// Tema kendi ayar ekranında sekme olarak gösteriyor: ayrı menü öğesi yok, eski adres oraya yönlenir.
			remove_submenu_page( 'themes.php', 'flx-presets' );
			add_action(
				'load-' . $hook,
				function () {
					// phpcs:ignore WordPress.Security.NonceVerification.Recommended
					$args = array_map( 'sanitize_text_field', wp_unslash( array_diff_key( $_GET, array( 'page' => 1 ) ) ) );
					wp_safe_redirect( flxk_admin_url( $args ) );
					exit;
				}
			);
		}
	},
	20
);

add_action(
	'admin_notices',
	function () {
		if ( ! current_user_can( flxk_cap() ) ) {
			return;
		}
		$n = get_transient( 'flxk_notice' );
		if ( $n ) {
			delete_transient( 'flxk_notice' );
			printf( '<div class="notice notice-%1$s is-dismissible"><p>%2$s</p></div>', 'ok' === $n[0] ? 'success' : 'error', wp_kses_post( $n[1] ) );
		}
		$screen = get_current_screen();
		if ( ( $screen && false !== strpos( (string) $screen->id, 'flx-presets' ) ) || flxk_is_panel_screen() ) {
			return;
		}
		$wait = array();
		foreach ( (array) get_option( 'flxk_install_queue', array() ) as $id ) {
			$p = flxk_get_preset( $id );
			if ( $p ) {
				$wait[] = $p['name'];
			}
		}
		$mig = 0;
		foreach ( array_keys( flxk_state() ) as $id ) {
			$mig += count( flxk_pending_migrations( $id ) );
		}
		$pat = count( flxk_pending_patches() );
		if ( $wait ) {
			/* translators: %s: ön ayar adları */
			$msg = sprintf( __( '%s preset is ready. It was not applied automatically because the site has content: preview and apply it.', 'flx-setup' ), implode( ', ', $wait ) );
		} elseif ( $mig || $pat ) {
			/* translators: 1: migration sayısı, 2: yama sayısı */
			$msg = sprintf( __( 'Presets: %1$d pending updates, %2$d patches awaiting approval.', 'flx-setup' ), $mig, $pat );
		} else {
			return;
		}
		printf( '<div class="notice notice-info"><p>%1$s <a href="%2$s">%3$s</a></p></div>', esc_html( $msg ), esc_url( flxk_admin_url() ), esc_html__( 'Presets', 'flx-setup' ) );
	}
);

/** The Presets page: the React screen, or why it cannot open. */
function flxk_render_page__lazy() {
	if ( flxk_flux_render( 'flxk-presets', 'flx-presets' ) ) {
		return;
	}
	echo '<div class="wrap"><h1>' . esc_html__( 'Presets', 'flx-setup' ) . '</h1>';
	flxk_flux_classic_notice( 'flx-presets' );
	echo '</div>';
}

/** Export this site as a preset: JSON download. The Presets screen builds the signed address (FLXK_Presets_Service::export_url). */
add_action( 'admin_post_flxk_export', 'flxk_handle_export' );
function flxk_handle_export() {
	if ( ! current_user_can( flxk_cap() ) ) {
		wp_die( esc_html__( 'You are not allowed to do this.', 'flx-setup' ), 403 );
	}
	check_admin_referer( 'flxk_export' );
	$sections = array_map( 'sanitize_key', (array) wp_unslash( $_REQUEST['sections'] ?? array() ) );
	$data     = flxk_export(
		array(
			'sections' => $sections ? $sections : array_keys( FLXK_Presets_Service::export_sections() ),
			'pages'    => ! empty( $_REQUEST['pages'] ),
		)
	);
	nocache_headers();
	header( 'Content-Type: application/json; charset=utf-8' );
	header( 'Content-Disposition: attachment; filename="' . $data['id'] . '-preset.json"' );
	echo wp_json_encode( $data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ); // phpcs:ignore WordPress.Security.EscapeOutput
	exit;
}
