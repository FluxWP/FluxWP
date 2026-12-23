<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-wiki
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/app.php ---------- */

add_action(
	'plugins_loaded',
	function () {
		if ( ! function_exists( 'flxapp_manifest_file' ) ) {
			return;
		}
		add_filter(
			'flxapp_manifest',
			function ( $m ) {
				$loaded     = flxapp_manifest_file(
					FLXWK_DIR . 'app/manifest.json',
					'flx-wiki',
					array(
						'version' => FLXWK_VERSION,
						'caps'    => array(
							'view' => 'edit_posts',
							'edit' => 'edit_posts',
						),
					)
				);
				$m['wiki'] = flxwk_app_texts( $loaded, 'flx-wiki' );
				return $m;
			}
		);
	},
	20
);

/* ---------- includes/llms.php ---------- */

add_action(
	'template_redirect',
	function () {
		$llms = get_query_var( 'flxwk_llms' );
		$raw  = get_query_var( 'flxwk_raw' );
		if ( $llms ) {
			flxwk_send_text( 'full' === $llms ? flxwk_full_markdown() : flxwk_index_markdown(), 'text/plain' );
		}
		if ( ! $raw ) {
			return;
		}
		if ( '__index' === $raw ) {
			flxwk_send_text( flxwk_index_markdown(), 'text/markdown' );
		}
		$post = get_page_by_path( (string) $raw, OBJECT, FLXWK_PT );
		if ( ! $post || ! flxwk_readable( $post ) ) {
			global $wp_query;
			$wp_query->set_404();
			status_header( 404 );
			return;
		}
		flxwk_send_text( flxwk_page_markdown( $post ), 'text/markdown' );
	},
	0
);
