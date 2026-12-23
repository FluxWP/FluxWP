<?php
/**
 * Settings › Flux GraphQL: a Flux screen (packages/modules/src/graphql, data from includes/graphql/panel.php).
 *
 * The screen itself needs GraphQL, so this page is also the one that says why GraphQL does not run and how to
 * get it back (flx_gql_admin_unavailable()).
 *
 * @package FLX_GraphQL
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	static function () {
		add_options_page(
			__( 'Flux GraphQL', 'flx-graphql' ),
			__( 'Flux GraphQL', 'flx-graphql' ),
			'manage_options',
			'flx-graphql',
			'flx_gql_admin_render'
		);
		flx_admin_screen(
			'flx-graphql',
			array(
				'module'     => 'flxgql-settings',
				'assets_dir' => FLXGQL_DIR . 'assets/flux/',
				'assets_url' => FLXGQL_URL . 'assets/flux/',
				'version'    => FLXGQL_VERSION,
				'options'    => 'flx_gql_admin_options',
				'preload'    => array( array( 'FlxGraphqlScreen' ) ),
			)
		);
	}
);

add_filter(
	'plugin_action_links_' . plugin_basename( FLXGQL_FILE ),
	static function ( $links ) {
		$links = is_array( $links ) ? $links : array();
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'options-general.php?page=flx-graphql' ) ) . '">' . esc_html__( 'Settings', 'flx-graphql' ) . '</a>' );
		return $links;
	}
);

/**
 * Mount options of the screen: the plugin's logo and the panel's own colours.
 *
 * @return array{appIcon:string,colors:array{primary:string,primaryContrast:string}}
 */
function flx_gql_admin_options(): array {
	$accent = function_exists( 'flxa_accent' ) ? flx_gql_str( flxa_accent() ) : '#0369a1';
	return array(
		'appIcon' => FLXGQL_URL . 'assets/icon.svg',
		'colors'  => array(
			'primary'         => $accent,
			'primaryContrast' => function_exists( 'flxa_on_color' ) ? flx_gql_str( flxa_on_color( $accent ) ) : '#ffffff',
		),
	);
}

/**
 * Page callback.
 */
function flx_gql_admin_render(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	if ( flx_admin_screen_usable( 'flx-graphql' ) ) {
		flx_admin_screen_page();
		return;
	}
	flx_gql_admin_unavailable();
}

/**
 * The page while GraphQL does not run: the checks and the way back to the built-in copy.
 */
function flx_gql_admin_unavailable(): void {
	$types = array( 'ok' => 'success', 'warning' => 'warning', 'error' => 'error' );
	echo '<div class="wrap"><h1>' . esc_html__( 'Flux GraphQL', 'flx-graphql' ) . '</h1>';
	foreach ( flx_gql_check_rows() as $row ) {
		echo '<div class="notice inline notice-' . esc_attr( $types[ $row['status'] ] ?? 'info' ) . '"><p><strong>' . esc_html( $row['label'] ) . '</strong><br>' . esc_html( $row['message'] ) . '</p></div>';
	}
	if ( 'external' === flx_gql_state()['source'] && current_user_can( 'activate_plugins' ) ) {
		echo '<p><a class="button button-primary" href="' . esc_url( flx_gql_use_embedded_url() ) . '">' . esc_html__( 'Use the Flux GraphQL version', 'flx-graphql' ) . '</a></p>';
	} elseif ( flx_gql_ready() ) {
		echo '<p>' . esc_html( flx_admin_screen_unavailable_reason() ) . '</p>';
	}
	echo '</div>';
}
