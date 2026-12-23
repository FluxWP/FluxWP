<?php
/**
 * Products: a live list from the shop.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Products', 'flx-blocks' ),
	'description' => __( 'A live list from the shop: picture, name and price. Hidden and private products stay out.', 'flx-blocks' ),
	'icon'        => 'shopping-bag',
	'category'    => 'content',
	'keywords'    => array( __( 'shop', 'flx-blocks' ), __( 'store', 'flx-blocks' ), __( 'prices', 'flx-blocks' ) ),
	'looks'       => array(
		'grid' => __( 'Grid', 'flx-blocks' ),
		'row'  => __( 'Row that scrolls sideways', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'dark', 'primary', 'accent' ),
	'head'        => true,
	'requires'    => class_exists( 'WooCommerce' ) ? '' : 'WooCommerce',
	'fields'      => array(
		'query'   => array(
			'type'    => 'query',
			'label'   => __( 'Which products', 'flx-blocks' ),
			'default' => array(
				'type'  => 'product',
				'count' => 4,
				'order' => 'newest',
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
			'when'    => array( 'look' => array( 'grid' ) ),
		),
	),
	'example'     => array(
		'heading' => __( 'From our shop', 'flx-blocks' ),
		'intro'   => __( 'Every purchase pays for a meal.', 'flx-blocks' ),
	),
);
