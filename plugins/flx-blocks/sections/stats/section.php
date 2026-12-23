<?php
/**
 * Numbers: what was done, in figures.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Numbers', 'flx-blocks' ),
	'description' => __( 'Two to six figures with a few words each. The numbers are in the page itself, not counted up by a script.', 'flx-blocks' ),
	'icon'        => 'chart-column',
	'category'    => 'trust',
	'keywords'    => array( __( 'statistics', 'flx-blocks' ), __( 'figures', 'flx-blocks' ), __( 'impact', 'flx-blocks' ) ),
	'looks'       => array(
		'band'  => __( 'Side by side', 'flx-blocks' ),
		'cards' => __( 'Cards', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items' => array(
			'type'   => 'list',
			'label'  => __( 'Numbers', 'flx-blocks' ),
			'item'   => __( 'Number', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 6,
			'fields' => array(
				'value' => array(
					'type'     => 'text',
					'label'    => __( 'Number', 'flx-blocks' ),
					'help'     => __( 'As it should be read: 1,240 or 98%.', 'flx-blocks' ),
					'max'      => 14,
					'required' => true,
				),
				'title' => array(
					'type'     => 'text',
					'label'    => __( 'What it counts', 'flx-blocks' ),
					'max'      => 60,
					'required' => true,
				),
				'text'  => array(
					'type'  => 'textarea',
					'label' => __( 'Explanation', 'flx-blocks' ),
					'max'   => 160,
				),
			),
		),
		'note'  => array(
			'type'  => 'text',
			'label' => __( 'Source or date', 'flx-blocks' ),
			'help'  => __( 'Where the numbers come from, such as "Annual report 2025".', 'flx-blocks' ),
			'max'   => 120,
		),
	),
	'example'     => array(
		'heading' => __( 'A year in our neighbourhood', 'flx-blocks' ),
		'items'   => array(
			array(
				'value' => '81,400',
				'title' => __( 'meals served', 'flx-blocks' ),
				'text'  => __( 'Cooked on 254 weekdays.', 'flx-blocks' ),
			),
			array(
				'value' => '126',
				'title' => __( 'students supported', 'flx-blocks' ),
				'text'  => __( 'Nineteen of them graduated this summer.', 'flx-blocks' ),
			),
			array(
				'value' => '11',
				'title' => __( 'villages visited', 'flx-blocks' ),
				'text'  => __( 'By the mobile clinic, twice a month.', 'flx-blocks' ),
			),
			array(
				'value' => '94%',
				'title' => __( 'goes to the work', 'flx-blocks' ),
				'text'  => __( 'Six percent pays for the office.', 'flx-blocks' ),
			),
		),
		'note'    => __( 'Source: annual report, audited', 'flx-blocks' ),
	),
);
