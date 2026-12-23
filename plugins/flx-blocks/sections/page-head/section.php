<?php
/**
 * Title of an inner page.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Page title', 'flx-blocks' ),
	'description' => __( 'Heading and introduction of an inner page, with the path to it.', 'flx-blocks' ),
	'icon'        => 'flag',
	'category'    => 'intro',
	'keywords'    => array( __( 'title', 'flx-blocks' ), __( 'breadcrumb', 'flx-blocks' ), __( 'header', 'flx-blocks' ) ),
	'looks'       => array(
		'plain' => __( 'Plain', 'flx-blocks' ),
		'band'  => __( 'Coloured band', 'flx-blocks' ),
		'image' => __( 'On a picture', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'fill'        => array( 'band', 'image' ),
	'wrap'        => false,
	'head'        => array(
		'heading' => array( 'required' => true ),
		'align'   => false,
	),
	'fields'      => array(
		'image'  => array(
			'type'  => 'image',
			'label' => __( 'Picture', 'flx-blocks' ),
			'when'  => array( 'look' => 'image' ),
		),
		'link'   => array(
			'type'  => 'link',
			'label' => __( 'Button', 'flx-blocks' ),
		),
		'crumbs' => array(
			'type'    => 'toggle',
			'label'   => __( 'Show the path to the page', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'About us', 'flx-blocks' ),
		'intro'   => __( 'Nine neighbours, one kitchen and sixteen years. This is who we are and how we decide.', 'flx-blocks' ),
	),
);
