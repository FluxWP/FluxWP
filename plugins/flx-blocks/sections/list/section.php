<?php
/**
 * A list with ticks, numbers or icons.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'List', 'flx-blocks' ),
	'description' => __( 'Reasons, conditions or promises as a list that is quick to read.', 'flx-blocks' ),
	'icon'        => 'list-checks',
	'category'    => 'content',
	'keywords'    => array( __( 'reasons', 'flx-blocks' ), __( 'features', 'flx-blocks' ), __( 'checklist', 'flx-blocks' ) ),
	'looks'       => array(
		'check'  => __( 'Ticks', 'flx-blocks' ),
		'number' => __( 'Numbers', 'flx-blocks' ),
		'icon'   => __( 'Icons', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items'   => array(
			'type'   => 'list',
			'label'  => __( 'Lines', 'flx-blocks' ),
			'item'   => _x( 'Line', 'line of a list', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 24,
			'fields' => array(
				'icon'  => array(
					'type'  => 'icon',
					'label' => __( 'Icon', 'flx-blocks' ),
					'when'  => array( 'look' => 'icon' ),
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
		'columns' => array(
			'type'    => 'choice',
			'label'   => __( 'Columns', 'flx-blocks' ),
			'choices' => array(
				'auto' => __( 'Automatic', 'flx-blocks' ),
				'1'    => '1',
				'2'    => '2',
				'3'    => '3',
			),
			'default' => 'auto',
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'What we promise', 'flx-blocks' ),
		'items'   => array(
			array(
				'icon'  => 'receipt',
				'title' => __( 'A receipt for every gift', 'flx-blocks' ),
				'text'  => __( 'It arrives by e-mail within minutes, also for cash.', 'flx-blocks' ),
			),
			array(
				'icon'  => 'eye',
				'title' => __( 'Open accounts', 'flx-blocks' ),
				'text'  => __( 'Income and spending are published every three months.', 'flx-blocks' ),
			),
			array(
				'icon'  => 'shield-check',
				'title' => __( 'Safe details', 'flx-blocks' ),
				'text'  => __( 'We never share a name or a number, and never publish a face without consent.', 'flx-blocks' ),
			),
			array(
				'icon'  => 'target',
				'title' => __( 'Your gift goes where you said', 'flx-blocks' ),
				'text'  => __( 'When a goal is reached we ask before we move the rest.', 'flx-blocks' ),
			),
		),
	),
);
