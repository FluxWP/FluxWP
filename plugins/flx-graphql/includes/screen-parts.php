<?php
/**
 * What only one page of wp-admin loads (media library, block editor, phone field, Flux AI's chat), for a screen that
 * opens in place on another page.
 *
 * A screen names these globals with 'needs' / 'wants' (includes/screens.php). When the open document does not have
 * one, the navigator (assets/js/screens.js) asks for the screen's own page with the header `X-Flux-Screen-Parts: 1`.
 * WordPress builds that page the usual way, so dependencies, localized values, templates and capabilities are the ones
 * a page load would have; the screen itself, its data and the routes are left out here. The navigator then adds the
 * scripts, styles and templates the open document does not have yet, in the page's order.
 *
 * It needs to know which handles a document has: a normal page prints them for itself (FlxScreensConfig.done), the
 * parts page as JSON (#flx-screen-parts) with the user it was made for.
 *
 * @package FLX_GraphQL
 */

defined( 'ABSPATH' ) || exit;

/**
 * Whether the navigator asks for the parts of a page instead of the page.
 */
function flx_admin_screen_parts_request(): bool {
	return is_admin() && '1' === ( $_SERVER['HTTP_X_FLUX_SCREEN_PARTS'] ?? '' ) && 'GET' === ( $_SERVER['REQUEST_METHOD'] ?? '' );
}

add_action(
	'admin_init',
	static function () {
		if ( ! flx_admin_screen_parts_request() ) {
			return;
		}
		// One tag per script and style, with its handle in the id (load-scripts.php would join them).
		$GLOBALS['concatenate_scripts'] = false; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
		header( 'X-Flux-Screen-Parts: 1' );
	},
	0
);

/*
 * WordPress prints the editor for scripts (wp.editor.initialize: settings, TinyMCE, the link dialog) as one block
 * without handles, at priority 45. The wrapper lets the navigator take it as a whole.
 */
add_action(
	'admin_print_footer_scripts',
	static function () {
		if ( flx_admin_screen_parts_request() ) {
			echo '<div id="flx-parts-editor" hidden>';
		}
	},
	44
);
add_action(
	'admin_print_footer_scripts',
	static function () {
		if ( flx_admin_screen_parts_request() ) {
			echo '</div>';
		}
	},
	46
);

add_action(
	'admin_print_footer_scripts',
	static function () {
		$page = flx_admin_screen_current();
		if ( '' === $page && ! flx_admin_screen_host() ) {
			return;
		}
		$done = array(
			's' => array_values( array_unique( flx_admin_screen_strings( wp_scripts()->done ) ) ),
			'c' => array_values( array_unique( flx_admin_screen_strings( wp_styles()->done ) ) ),
		);
		if ( '' !== $page && flx_admin_screen_parts_request() ) {
			$done['page'] = $page;
			$done['user'] = get_current_user_id();
			echo '<script type="application/json" id="flx-screen-parts">' . wp_json_encode( $done, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES ) . '</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON, < and & hex-escaped.
			return;
		}
		echo '<script>window.FlxScreensConfig&&(FlxScreensConfig.done=' . wp_json_encode( $done, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES ) . ');</script>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON, < and & hex-escaped.
	},
	PHP_INT_MAX
);
