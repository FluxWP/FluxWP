<?php
/**
 * Text beside a picture or a video.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Text and picture', 'flx-blocks' ),
	'description' => __( 'A story, a programme or a promise beside a picture or a video.', 'flx-blocks' ),
	'icon'        => 'image',
	'category'    => 'content',
	'keywords'    => array( __( 'picture', 'flx-blocks' ), __( 'video', 'flx-blocks' ), __( 'about', 'flx-blocks' ) ),
	'looks'       => array(
		'image' => __( 'Picture', 'flx-blocks' ),
		'video' => __( 'Video', 'flx-blocks' ),
		'boxed' => __( 'In a box', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => array(
		'align' => false,
		'intro' => false,
	),
	'fields'      => array(
		'body'    => array(
			'type'  => 'rich',
			'label' => __( 'Text', 'flx-blocks' ),
			'max'   => 1600,
			'help'  => __( 'Leave an empty line to start a new paragraph.', 'flx-blocks' ),
		),
		'points'  => array(
			'type'   => 'list',
			'label'  => __( 'Points', 'flx-blocks' ),
			'item'   => __( 'Point', 'flx-blocks' ),
			'max'    => 8,
			'fields' => array(
				'text' => array(
					'type'     => 'text',
					'label'    => __( 'Text', 'flx-blocks' ),
					'max'      => 140,
					'required' => true,
				),
			),
		),
		'link'    => array(
			'type'  => 'link',
			'label' => __( 'First button', 'flx-blocks' ),
		),
		'link2'   => array(
			'type'  => 'link',
			'label' => __( 'Second button', 'flx-blocks' ),
		),
		'video'   => array(
			'type'  => 'video',
			'label' => __( 'Video', 'flx-blocks' ),
			'when'  => array( 'look' => 'video' ),
		),
		'image'   => array(
			'type'  => 'image',
			'label' => __( 'Picture', 'flx-blocks' ),
			'help'  => __( 'With a video: the picture shown before it plays.', 'flx-blocks' ),
		),
		'caption' => array(
			'type'  => 'text',
			'label' => __( 'Caption', 'flx-blocks' ),
			'max'   => 140,
			'help'  => __( 'Who or what is in the picture, and where.', 'flx-blocks' ),
		),
		'side'    => array(
			'type'    => 'choice',
			'label'   => __( 'Side of the picture', 'flx-blocks' ),
			'choices' => array(
				'end'   => __( 'After the text', 'flx-blocks' ),
				'start' => __( 'Before the text', 'flx-blocks' ),
			),
			'default' => 'end',
			'group'   => 'look',
		),
	),
	'example'     => array(
		'eyebrow' => __( 'Community kitchen', 'flx-blocks' ),
		'heading' => __( 'A table that has not been cleared since 2009', 'flx-blocks' ),
		'body'    => __( 'Every weekday at six in the morning four volunteers light the stoves. By noon the pots are empty: 320 portions, half of them carried to the doors of people who cannot come.', 'flx-blocks' ),
		'points'  => array(
			array( 'text' => __( 'The menu is written by a dietitian', 'flx-blocks' ) ),
			array( 'text' => __( 'Nobody is asked why they came', 'flx-blocks' ) ),
			array( 'text' => __( 'The kitchen is open to visitors on Fridays', 'flx-blocks' ) ),
		),
		'link'    => array(
			'url'   => '#',
			'label' => __( 'Support the kitchen', 'flx-blocks' ),
		),
		'link2'   => array(
			'url'   => '#',
			'label' => __( 'Cook with us', 'flx-blocks' ),
		),
	),
);
