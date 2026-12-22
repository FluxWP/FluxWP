<?php
/**
 * Steps in order: how something works.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Steps', 'flx-blocks' ),
	'description' => __( 'How something works, or a history, step by step.', 'flx-blocks' ),
	'icon'        => 'list',
	'category'    => 'content',
	'keywords'    => array( __( 'process', 'flx-blocks' ), __( 'how it works', 'flx-blocks' ), __( 'timeline', 'flx-blocks' ) ),
	'looks'       => array(
		'row'      => __( 'Side by side', 'flx-blocks' ),
		'timeline' => __( 'Timeline', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items' => array(
			'type'   => 'list',
			'label'  => __( 'Steps', 'flx-blocks' ),
			'item'   => __( 'Step', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 12,
			'fields' => array(
				'label' => array(
					'type'  => 'text',
					'label' => __( 'Label instead of the number', 'flx-blocks' ),
					'max'   => 30,
					'help'  => __( 'A year or a duration.', 'flx-blocks' ),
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
					'max'   => 300,
				),
			),
		),
		'link'  => array(
			'type'  => 'link',
			'label' => __( 'Button', 'flx-blocks' ),
		),
	),
	'example'     => array(
		'heading' => __( 'How your gift travels', 'flx-blocks' ),
		'items'   => array(
			array(
				'title' => __( 'You choose', 'flx-blocks' ),
				'text'  => __( 'A purpose and an amount, once or every month.', 'flx-blocks' ),
			),
			array(
				'title' => __( 'We confirm', 'flx-blocks' ),
				'text'  => __( 'Your receipt arrives by e-mail straight away.', 'flx-blocks' ),
			),
			array(
				'title' => __( 'It is used', 'flx-blocks' ),
				'text'  => __( 'Within thirty days, for the purpose you chose.', 'flx-blocks' ),
			),
			array(
				'title' => __( 'You hear back', 'flx-blocks' ),
				'text'  => __( 'With photos and the numbers, in the next report.', 'flx-blocks' ),
			),
		),
	),
);
