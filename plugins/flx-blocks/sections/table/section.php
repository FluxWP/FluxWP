<?php
/**
 * Table: facts in rows and columns.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Table', 'flx-blocks' ),
	'description' => __( 'Rows and columns: opening hours, dates, technical data, a comparison. On phones it scrolls sideways and the first column stays.', 'flx-blocks' ),
	'icon'        => 'list',
	'category'    => 'content',
	'keywords'    => array( __( 'rows', 'flx-blocks' ), __( 'comparison', 'flx-blocks' ), __( 'hours', 'flx-blocks' ) ),
	'looks'       => array(
		'plain'   => __( 'Plain', 'flx-blocks' ),
		'compare' => __( 'Comparison with one column pointed out', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'dark', 'primary', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'head'    => array(
			'type'   => 'list',
			'label'  => __( 'Column titles', 'flx-blocks' ),
			'item'   => __( 'Column', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 6,
			'fields' => array(
				'title' => array(
					'type'  => 'text',
					'label' => __( 'Title', 'flx-blocks' ),
					'max'   => 60,
				),
			),
		),
		'items'   => array(
			'type'   => 'list',
			'label'  => __( 'Rows', 'flx-blocks' ),
			'item'   => __( 'Row', 'flx-blocks' ),
			'help'   => __( 'Write + for yes and - for no. Columns without a title are not shown.', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 60,
			'fields' => array(
				'c1' => array(
					'type'  => 'text',
					'label' => __( 'Column 1', 'flx-blocks' ),
					'max'   => 200,
				),
				'c2' => array(
					'type'  => 'text',
					'label' => __( 'Column 2', 'flx-blocks' ),
					'max'   => 200,
				),
				'c3' => array(
					'type'  => 'text',
					'label' => __( 'Column 3', 'flx-blocks' ),
					'max'   => 200,
				),
				'c4' => array(
					'type'  => 'text',
					'label' => __( 'Column 4', 'flx-blocks' ),
					'max'   => 200,
				),
				'c5' => array(
					'type'  => 'text',
					'label' => __( 'Column 5', 'flx-blocks' ),
					'max'   => 200,
				),
				'c6' => array(
					'type'  => 'text',
					'label' => __( 'Column 6', 'flx-blocks' ),
					'max'   => 200,
				),
			),
		),
		'best'    => array(
			'type'    => 'number',
			'label'   => __( 'Column to point out', 'flx-blocks' ),
			'default' => 2,
			'min'     => 0,
			'max'     => 6,
			'when'    => array( 'look' => array( 'compare' ) ),
			'group'   => 'look',
		),
		'note'    => array(
			'type'  => 'rich',
			'label' => __( 'Below the table', 'flx-blocks' ),
			'max'   => 300,
		),
	),
	'example'     => array(
		'heading' => __( 'When you can reach us', 'flx-blocks' ),
		'head'    => array(
			array( 'title' => __( 'Day', 'flx-blocks' ) ),
			array( 'title' => __( 'Office', 'flx-blocks' ) ),
			array( 'title' => __( 'Kitchen', 'flx-blocks' ) ),
		),
		'items'   => array(
			array(
				'c1' => __( 'Monday to Thursday', 'flx-blocks' ),
				'c2' => '09:00–17:30',
				'c3' => '11:30–14:00',
			),
			array(
				'c1' => __( 'Friday', 'flx-blocks' ),
				'c2' => '09:00–16:00',
				'c3' => '11:30–14:00',
			),
			array(
				'c1' => __( 'Saturday', 'flx-blocks' ),
				'c2' => '-',
				'c3' => '12:00–15:00',
			),
		),
	),
);
