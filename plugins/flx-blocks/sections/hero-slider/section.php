<?php
/**
 * Several openings that take turns: campaigns, seasons, news.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Opening slides', 'flx-blocks' ),
	'description' => __( 'Up to six large pictures with text; visitors move them on, or they change by themselves.', 'flx-blocks' ),
	'icon'        => 'layers',
	'category'    => 'intro',
	'keywords'    => array( __( 'slider', 'flx-blocks' ), __( 'carousel', 'flx-blocks' ), __( 'banner', 'flx-blocks' ) ),
	'looks'       => array(
		'image' => __( 'Text on the picture', 'flx-blocks' ),
		'split' => __( 'Picture beside the text', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'fill'        => true,
	'wrap'        => false,
	'fields'      => array(
		'items' => array(
			'type'   => 'list',
			'label'  => __( 'Slides', 'flx-blocks' ),
			'item'   => _x( 'Slide', 'picture of a slider', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 6,
			'fields' => array(
				'image'   => array(
					'type'  => 'image',
					'label' => __( 'Picture', 'flx-blocks' ),
				),
				'eyebrow' => array(
					'type'  => 'text',
					'label' => __( 'Small label', 'flx-blocks' ),
					'max'   => 60,
				),
				'title'   => array(
					'type'     => 'text',
					'label'    => __( 'Title', 'flx-blocks' ),
					'max'      => 90,
					'required' => true,
				),
				'text'    => array(
					'type'  => 'rich',
					'label' => __( 'Text', 'flx-blocks' ),
					'max'   => 240,
				),
				'link'    => array(
					'type'  => 'link',
					'label' => __( 'First button', 'flx-blocks' ),
				),
				'link2'   => array(
					'type'  => 'link',
					'label' => __( 'Second button', 'flx-blocks' ),
				),
			),
		),
		'auto'  => array(
			'type'    => 'toggle',
			'label'   => __( 'Change by itself', 'flx-blocks' ),
			'help'    => __( 'Every seven seconds, with a pause button. Stops when somebody touches it, and never starts for people who asked for less motion.', 'flx-blocks' ),
			'default' => false,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'items' => array(
			array(
				'eyebrow' => __( 'Winter campaign', 'flx-blocks' ),
				'title'   => __( 'A warm room for forty families', 'flx-blocks' ),
				'text'    => __( 'We pay the heating of families with small children until the end of March.', 'flx-blocks' ),
				'link'    => array(
					'url'   => '#',
					'label' => __( 'Give heating support', 'flx-blocks' ),
				),
				'link2'   => array(
					'url'   => '#',
					'label' => __( 'How families are chosen', 'flx-blocks' ),
				),
			),
			array(
				'eyebrow' => __( 'Volunteers', 'flx-blocks' ),
				'title'   => __( 'Two hours a week change a week', 'flx-blocks' ),
				'text'    => __( 'Cook, drive, read aloud or keep the books. We find the place that suits you.', 'flx-blocks' ),
				'link'    => array(
					'url'   => '#',
					'label' => __( 'Become a volunteer', 'flx-blocks' ),
				),
			),
			array(
				'eyebrow' => __( 'Yearly report', 'flx-blocks' ),
				'title'   => __( 'Where every gift went last year', 'flx-blocks' ),
				'text'    => __( 'Income, spending and the auditor\'s letter, on twenty-four pages.', 'flx-blocks' ),
				'link'    => array(
					'url'   => '#',
					'label' => __( 'Read the report', 'flx-blocks' ),
				),
			),
		),
	),
);
