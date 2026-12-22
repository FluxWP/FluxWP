<?php
/**
 * Video: loaded only after a click.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Video', 'flx-blocks' ),
	'description' => __( 'Your own file, YouTube or Vimeo. The player loads only after a click, so visitors are not followed before.', 'flx-blocks' ),
	'icon'        => 'video',
	'category'    => 'content',
	'keywords'    => array( 'YouTube', 'Vimeo', __( 'film', 'flx-blocks' ) ),
	'looks'       => array(
		'single' => __( 'One large', 'flx-blocks' ),
		'grid'   => __( 'Side by side', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'dark', 'primary', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items' => array(
			'type'   => 'list',
			'label'  => __( 'Videos', 'flx-blocks' ),
			'item'   => __( 'Video', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 12,
			'fields' => array(
				'video' => array(
					'type'     => 'video',
					'label'    => __( 'Video', 'flx-blocks' ),
					'required' => true,
				),
				'image' => array(
					'type'  => 'image',
					'label' => __( 'Picture before it plays', 'flx-blocks' ),
				),
				'title' => array(
					'type'  => 'text',
					'label' => __( 'Title', 'flx-blocks' ),
					'max'   => 120,
				),
				'text'  => array(
					'type'  => 'textarea',
					'label' => __( 'Text', 'flx-blocks' ),
					'max'   => 240,
				),
			),
		),
	),
	'example'     => array(
		'heading' => __( 'A day in the kitchen', 'flx-blocks' ),
	),
);
