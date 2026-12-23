<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-chatbot
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app.php ---------- */

/*
 * Shared app manifests (app/*.json): the mobile app draws these screens natively over GraphQL.
 * The desktop panel keeps the React screens above, so the manifests are for mobile only. Site chats
 * are left out when Flux Chat shows them in its own inbox.
 */
add_action(
	'plugins_loaded',
	static function () {
		if ( ! function_exists( 'flxapp_manifest_file' ) ) {
			return;
		}
		add_filter(
			'flxapp_manifest',
			static function ( $m ) {
				$m            = is_array( $m ) ? $m : array();
				$m['chatbot'] = flxapp_manifest_file(
					FLXCB_DIR . 'app/manifest.json',
					'flx-chatbot',
					array(
						'version' => FLXCB_VERSION,
						'caps'    => array( 'view' => 'manage_options' ),
					)
				);
				if ( ! flxcb_fc_unified() ) {
					$m['chatbot-inbox'] = flxapp_manifest_file(
						FLXCB_DIR . 'app/inbox.json',
						'flx-chatbot',
						array(
							'version' => FLXCB_VERSION,
							'caps'    => array( 'view' => 'flxcb_reply' ),
						)
					);
				}
				return $m;
			}
		);
	},
	20
);

/* ---------- includes/front.php ---------- */

/** Bu sayfada sohbet penceresi görünür mü. */
function flxcb_should_show() {
	if ( is_admin() || wp_doing_ajax() || is_feed() || is_embed() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
		return false;
	}
	$preview = isset( $_GET['flxcb_preview'] ) && current_user_can( 'manage_options' ); // phpcs:ignore WordPress.Security.NonceVerification
	if ( ! flxcb_setting( 'enabled' ) && ! $preview ) {
		return false;
	}
	$aud = (string) flxcb_setting( 'audience' );
	if ( ( 'guests' === $aud && is_user_logged_in() ) || ( 'members' === $aud && ! is_user_logged_in() ) ) {
		return (bool) apply_filters( 'flxcb_show', $preview, 'audience' );
	}
	if ( ! $preview && ! flxcb_setting( 'show_on_' . flxcb_current_page_type() ) ) {
		return (bool) apply_filters( 'flxcb_show', false, 'page_type' );
	}
	$path = (string) wp_parse_url( isset( $_SERVER['REQUEST_URI'] ) ? esc_url_raw( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '/', PHP_URL_PATH );
	if ( ! $preview && flxcb_url_excluded( '' !== $path ? $path : '/' ) ) {
		return (bool) apply_filters( 'flxcb_show', false, 'url' );
	}
	return (bool) apply_filters( 'flxcb_show', true, '' );
}

add_action(
	'wp_enqueue_scripts',
	function () {
		if ( flxcb_should_show() ) {
			flxcb_enqueue_widget();
		}
	}
);

/*
 * [flx_chatbot] kısa kodu: sayfa içinde "Bize yazın" düğmesi (pencereyi açar).
 * Herhangi bir bağlantıya data-flxcb-open ya da #flxcb-open adresi vermek de pencereyi açar.
 */
add_shortcode(
	'flx_chatbot',
	function ( $atts ) {
		$a = shortcode_atts(
			array(
				'label'   => __( 'Message us', 'flx-chatbot' ),
				'message' => '',
			),
			$atts,
			'flx_chatbot'
		);
		if ( ! wp_script_is( 'flxcb-widget', 'enqueued' ) && flxcb_setting( 'enabled' ) ) {
			flxcb_enqueue_widget();
		}
		return '<button type="button" class="flxcb-open-btn wp-element-button" data-flxcb-open' . ( '' !== $a['message'] ? ' data-flxcb-message="' . esc_attr( $a['message'] ) . '"' : '' ) . '>' . esc_html( $a['label'] ) . '</button>';
	}
);
