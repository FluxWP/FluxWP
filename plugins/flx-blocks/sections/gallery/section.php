<?php
/**
 * Gallery: pictures of the work, an event, a place.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Gallery', 'flx-blocks' ),
	'description' => __( 'Pictures side by side. A click shows one large; the arrow keys go to the next.', 'flx-blocks' ),
	'icon'        => 'image',
	'category'    => 'content',
	'keywords'    => array( __( 'photos', 'flx-blocks' ), __( 'pictures', 'flx-blocks' ), __( 'album', 'flx-blocks' ) ),
	'looks'       => array(
		'grid'   => __( 'Grid', 'flx-blocks' ),
		'mosaic' => __( 'Mosaic', 'flx-blocks' ),
		'strip'  => __( 'Strip that scrolls sideways', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'dark', 'primary', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items'   => array(
			'type'   => 'list',
			'label'  => __( 'Pictures', 'flx-blocks' ),
			'item'   => __( 'Picture', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 48,
			'fields' => array(
				'image' => array(
					'type'  => 'image',
					'label' => __( 'Picture', 'flx-blocks' ),
				),
				'title' => array(
					'type'  => 'text',
					'label' => __( 'Caption', 'flx-blocks' ),
					'max'   => 160,
				),
			),
		),
		'columns' => array(
			'type'    => 'choice',
			'label'   => __( 'Columns', 'flx-blocks' ),
			'choices' => array(
				'auto' => __( 'Automatic', 'flx-blocks' ),
				'2'    => '2',
				'3'    => '3',
				'4'    => '4',
			),
			'default' => 'auto',
			'group'   => 'look',
			'when'    => array( 'look' => array( 'grid' ) ),
		),
		'ratio'   => array(
			'type'    => 'choice',
			'label'   => __( 'Picture shape', 'flx-blocks' ),
			'choices' => array(
				'1/1' => __( 'Square', 'flx-blocks' ),
				'3/2' => __( 'Landscape', 'flx-blocks' ),
				'4/5' => __( 'Portrait', 'flx-blocks' ),
			),
			'default' => '3/2',
			'group'   => 'look',
			'when'    => array( 'look' => array( 'grid', 'strip' ) ),
		),
		'large'   => array(
			'type'    => 'toggle',
			'label'   => __( 'Show large on click', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'From the kitchen, the classroom and the road', 'flx-blocks' ),
		'intro'   => __( 'Taken by our volunteers, with the consent of everyone you see.', 'flx-blocks' ),
		'items'   => array(
			array( 'title' => __( 'The kitchen before noon', 'flx-blocks' ) ),
			array( 'title' => __( 'First lesson of the year', 'flx-blocks' ) ),
			array( 'title' => __( 'The clinic on the road', 'flx-blocks' ) ),
			array( 'title' => __( 'Packing the winter boxes', 'flx-blocks' ) ),
			array( 'title' => __( 'Volunteers on a Friday', 'flx-blocks' ) ),
			array( 'title' => __( 'The long table', 'flx-blocks' ) ),
		),
	),
);
