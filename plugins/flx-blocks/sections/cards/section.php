<?php
/**
 * Cards: programmes, services, reasons, links to other pages.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Cards', 'flx-blocks' ),
	'description' => __( 'Programmes, services or pages side by side, with a picture or an icon.', 'flx-blocks' ),
	'icon'        => 'grid-2x2',
	'category'    => 'content',
	'keywords'    => array( __( 'services', 'flx-blocks' ), __( 'programmes', 'flx-blocks' ), __( 'features', 'flx-blocks' ) ),
	'looks'       => array(
		'image'   => __( 'Picture on top', 'flx-blocks' ),
		'icon'    => __( 'Icon', 'flx-blocks' ),
		'plain'   => __( 'Text only', 'flx-blocks' ),
		'list'    => __( 'Rows', 'flx-blocks' ),
		'overlay' => __( 'Text on the picture', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items'   => array(
			'type'   => 'list',
			'label'  => __( 'Cards', 'flx-blocks' ),
			'item'   => __( 'Card', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 24,
			'fields' => array(
				'image' => array(
					'type'  => 'image',
					'label' => __( 'Picture', 'flx-blocks' ),
					'when'  => array( 'look' => array( 'image', 'list', 'overlay' ) ),
				),
				'icon'  => array(
					'type'  => 'icon',
					'label' => __( 'Icon', 'flx-blocks' ),
					'when'  => array( 'look' => array( 'icon', 'list' ) ),
				),
				'label' => array(
					'type'  => 'text',
					'label' => __( 'Small label', 'flx-blocks' ),
					'max'   => 40,
				),
				'title' => array(
					'type'     => 'text',
					'label'    => __( 'Title', 'flx-blocks' ),
					'max'      => 90,
					'required' => true,
				),
				'text'  => array(
					'type'  => 'textarea',
					'label' => __( 'Text', 'flx-blocks' ),
					'max'   => 320,
				),
				'link'  => array(
					'type'  => 'link',
					'label' => __( 'Link', 'flx-blocks' ),
					'help'  => __( 'The whole card becomes clickable.', 'flx-blocks' ),
				),
			),
		),
		'link'    => array(
			'type'  => 'link',
			'label' => __( 'Link to all', 'flx-blocks' ),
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
		),
		'ratio'   => array(
			'type'    => 'choice',
			'label'   => __( 'Picture shape', 'flx-blocks' ),
			'choices' => array(
				'3/2' => __( 'Landscape', 'flx-blocks' ),
				'1/1' => __( 'Square', 'flx-blocks' ),
				'4/5' => __( 'Portrait', 'flx-blocks' ),
			),
			'default' => '3/2',
			'group'   => 'look',
			'when'    => array( 'look' => array( 'image', 'overlay' ) ),
		),
	),
	'example'     => array(
		'heading' => __( 'What your support does', 'flx-blocks' ),
		'intro'   => __( 'Four programmes, one address. Choose the one that is close to your heart.', 'flx-blocks' ),
		'items'   => array(
			array(
				'icon'  => 'soup',
				'title' => __( 'Community kitchen', 'flx-blocks' ),
				'text'  => __( 'A hot meal every weekday for 320 people, cooked and carried by volunteers.', 'flx-blocks' ),
				'link'  => array(
					'url'   => '#',
					'label' => __( 'About the kitchen', 'flx-blocks' ),
				),
			),
			array(
				'icon'  => 'graduation-cap',
				'title' => __( 'Scholarships', 'flx-blocks' ),
				'text'  => __( 'Monthly support and a mentor for students, from ninth grade to graduation.', 'flx-blocks' ),
				'link'  => array(
					'url'   => '#',
					'label' => __( 'About scholarships', 'flx-blocks' ),
				),
			),
			array(
				'icon'  => 'stethoscope',
				'title' => __( 'Mobile clinic', 'flx-blocks' ),
				'text'  => __( 'A doctor and a nurse visit eleven villages that have no health centre.', 'flx-blocks' ),
				'link'  => array(
					'url'   => '#',
					'label' => __( 'About the clinic', 'flx-blocks' ),
				),
			),
		),
	),
);
