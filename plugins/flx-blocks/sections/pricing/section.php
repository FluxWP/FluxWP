<?php
/**
 * Prices: packages side by side.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Prices', 'flx-blocks' ),
	'description' => __( 'Two to four packages with their price and what they include; as cards or as a comparison table.', 'flx-blocks' ),
	'icon'        => 'banknote',
	'category'    => 'action',
	'keywords'    => array( __( 'packages', 'flx-blocks' ), __( 'plans', 'flx-blocks' ), __( 'membership', 'flx-blocks' ) ),
	'looks'       => array(
		'cards' => __( 'Cards', 'flx-blocks' ),
		'table' => __( 'Comparison table', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'dark', 'primary', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items' => array(
			'type'   => 'list',
			'label'  => __( 'Packages', 'flx-blocks' ),
			'item'   => __( 'Package', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 4,
			'fields' => array(
				'title'    => array(
					'type'     => 'text',
					'label'    => __( 'Name', 'flx-blocks' ),
					'max'      => 50,
					'required' => true,
				),
				'text'     => array(
					'type'  => 'text',
					'label' => __( 'For whom', 'flx-blocks' ),
					'max'   => 140,
				),
				'price'    => array(
					'type'  => 'text',
					'label' => __( 'Price', 'flx-blocks' ),
					'help'  => __( 'With the currency, as it should be read.', 'flx-blocks' ),
					'max'   => 24,
				),
				'period'   => array(
					'type'  => 'text',
					'label' => __( 'Per', 'flx-blocks' ),
					'help'  => __( 'Such as "a month" or "once".', 'flx-blocks' ),
					'max'   => 40,
				),
				'features' => array(
					'type'  => 'textarea',
					'label' => __( 'What it includes', 'flx-blocks' ),
					'help'  => __( 'One per line. In the table, lines with the same words share a row.', 'flx-blocks' ),
					'max'   => 900,
				),
				'link'     => array(
					'type'  => 'link',
					'label' => __( 'Button', 'flx-blocks' ),
				),
				'best'     => array(
					'type'  => 'toggle',
					'label' => __( 'Point this one out', 'flx-blocks' ),
				),
				'label'    => array(
					'type'  => 'text',
					'label' => __( 'Small label', 'flx-blocks' ),
					'help'  => __( 'Such as "Most chosen".', 'flx-blocks' ),
					'max'   => 30,
				),
			),
		),
		'note'  => array(
			'type'  => 'rich',
			'label' => __( 'Small print', 'flx-blocks' ),
			'max'   => 300,
		),
	),
	'example'     => array(
		'heading' => __( 'Become a member', 'flx-blocks' ),
		'intro'   => __( 'Members decide at the general meeting and keep the kitchen open all year.', 'flx-blocks' ),
		'items'   => array(
			array(
				'title'    => __( 'Friend', 'flx-blocks' ),
				'price'    => '€5',
				'period'   => __( 'a month', 'flx-blocks' ),
				'features' => __( "Newsletter\nInvitation to the summer table", 'flx-blocks' ),
				'link'     => array(
					'url'   => '#',
					'label' => __( 'Become a friend', 'flx-blocks' ),
				),
			),
			array(
				'title'    => __( 'Member', 'flx-blocks' ),
				'price'    => '€12',
				'period'   => __( 'a month', 'flx-blocks' ),
				'features' => __( "Newsletter\nInvitation to the summer table\nVote at the general meeting", 'flx-blocks' ),
				'link'     => array(
					'url'   => '#',
					'label' => __( 'Become a member', 'flx-blocks' ),
				),
				'best'     => true,
				'label'    => __( 'Most chosen', 'flx-blocks' ),
			),
			array(
				'title'    => __( 'Supporter', 'flx-blocks' ),
				'price'    => '€40',
				'period'   => __( 'a month', 'flx-blocks' ),
				'features' => __( "Newsletter\nInvitation to the summer table\nVote at the general meeting\nYearly visit to the projects", 'flx-blocks' ),
				'link'     => array(
					'url'   => '#',
					'label' => __( 'Become a supporter', 'flx-blocks' ),
				),
			),
		),
	),
);
