<?php
/**
 * Logos: partners, supporters, the press.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Logos', 'flx-blocks' ),
	'description' => __( 'Partners, supporters or the press. Each logo can link to its owner.', 'flx-blocks' ),
	'icon'        => 'handshake',
	'category'    => 'trust',
	'keywords'    => array( __( 'partners', 'flx-blocks' ), __( 'sponsors', 'flx-blocks' ), __( 'brands', 'flx-blocks' ) ),
	'looks'       => array(
		'grid'    => __( 'Grid', 'flx-blocks' ),
		'marquee' => __( 'Moving row', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'dark', 'primary', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items' => array(
			'type'   => 'list',
			'label'  => __( 'Logos', 'flx-blocks' ),
			'item'   => __( 'Logo', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 40,
			'fields' => array(
				'title' => array(
					'type'      => 'text',
					'label'     => __( 'Name', 'flx-blocks' ),
					'help'      => __( 'Read out for the logo; shown when there is no picture.', 'flx-blocks' ),
					'max'       => 80,
					'required'  => true,
					'translate' => false,
				),
				'image' => array(
					'type'  => 'image',
					'label' => __( 'Logo', 'flx-blocks' ),
				),
				'link'  => array(
					'type'  => 'link',
					'label' => __( 'Link', 'flx-blocks' ),
				),
			),
		),
		'plate' => array(
			'type'    => 'toggle',
			'label'   => __( 'White ground behind the logos', 'flx-blocks' ),
			'help'    => __( 'Keeps dark logos visible on coloured sections and in dark mode.', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'We work with', 'flx-blocks' ),
		'items'   => array(
			array( 'title' => __( 'City library', 'flx-blocks' ) ),
			array( 'title' => __( 'Harbour bakery', 'flx-blocks' ) ),
			array( 'title' => __( 'North clinic', 'flx-blocks' ) ),
			array( 'title' => __( 'Green transport', 'flx-blocks' ) ),
			array( 'title' => __( 'Open school', 'flx-blocks' ) ),
		),
	),
);
