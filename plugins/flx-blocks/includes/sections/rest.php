<?php
/**
 * REST routes of the sections, for the editor. A thin layer over FLXBK_Section_Service.
 *
 *   GET  flx-blocks/v1/sections/types              types with fields, looks and samples; icons; forms
 *   POST flx-blocks/v1/sections/render             { attributes, postId, level } → { html, known }
 *   GET  flx-blocks/v1/sections/pages/<id>         a page as sections
 *   POST flx-blocks/v1/sections/pages/<id>         { ops, base, dry } → what changed (dry by default)
 *   POST flx-blocks/v1/sections/pages/<id>/preview { ops } → { url }
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

( static function (): void {
	$editor  = static fn(): bool => current_user_can( 'edit_posts' );
	$post    = static fn( WP_REST_Request $r ): bool => current_user_can( 'edit_post', (int) $r['id'] );
	$page_id = array(
		'id' => array(
			'type'     => 'integer',
			'minimum'  => 1,
			'required' => true,
		),
	);
	$ops     = array(
		'ops' => array(
			'type'     => 'array',
			'items'    => array( 'type' => 'object' ),
			'maxItems' => FLXBK_Section_Service::MAX_OPS,
			'required' => true,
		),
	);

	register_rest_route(
		'flx-blocks/v1',
		'/sections/types',
		array(
			'methods'             => 'GET',
			'permission_callback' => $editor,
			'callback'            => static fn(): array => FLXBK_Section_Editor::data(),
		)
	);

	register_rest_route(
		'flx-blocks/v1',
		'/sections/render',
		array(
			'methods'             => 'POST',
			'permission_callback' => static function ( WP_REST_Request $r ): bool {
				$id = (int) $r['postId'];
				return current_user_can( 'edit_posts' ) && ( $id < 1 || current_user_can( 'edit_post', $id ) );
			},
			'args'                => array(
				'attributes' => array(
					'type'     => 'object',
					'required' => true,
				),
				'postId'     => array(
					'type'    => 'integer',
					'default' => 0,
				),
				'level'      => array(
					'type'    => 'integer',
					'default' => 2,
				),
			),
			'callback'            => static fn( WP_REST_Request $r ) => FLXBK_Section_Service::render( (array) $r['attributes'], (int) $r['postId'], (int) $r['level'] ),
		)
	);

	register_rest_route(
		'flx-blocks/v1',
		'/sections/pages/(?P<id>\d+)',
		array(
			array(
				'methods'             => 'GET',
				'permission_callback' => $post,
				'args'                => $page_id,
				'callback'            => static fn( WP_REST_Request $r ) => FLXBK_Section_Service::read( (int) $r['id'] ),
			),
			array(
				'methods'             => 'POST',
				'permission_callback' => $post,
				'args'                => $page_id + $ops + array(
					'base' => array(
						'type'    => 'string',
						'default' => '',
					),
					'dry'  => array(
						'type'    => 'boolean',
						'default' => true,
					),
				),
				'callback'            => static fn( WP_REST_Request $r ) => FLXBK_Section_Service::patch( (int) $r['id'], (array) $r['ops'], (bool) $r['dry'], (string) $r['base'] ),
			),
		)
	);

	register_rest_route(
		'flx-blocks/v1',
		'/sections/pages/(?P<id>\d+)/preview',
		array(
			'methods'             => 'POST',
			'permission_callback' => $post,
			'args'                => $page_id + $ops,
			'callback'            => static function ( WP_REST_Request $r ) {
				$url = FLXBK_Section_Service::preview_url( (int) $r['id'], (array) $r['ops'] );
				return $url instanceof WP_Error ? $url : array( 'url' => $url );
			},
		)
	);
} )();
