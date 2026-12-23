<?php
/**
 * One call to action.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Call to action', 'flx-blocks' ),
	'description' => __( 'One sentence and one or two buttons, before visitors leave the page.', 'flx-blocks' ),
	'icon'        => 'megaphone',
	'category'    => 'action',
	'keywords'    => array( __( 'button', 'flx-blocks' ), __( 'banner', 'flx-blocks' ), __( 'donate', 'flx-blocks' ) ),
	'looks'       => array(
		'band'  => __( 'Band', 'flx-blocks' ),
		'box'   => __( 'Box', 'flx-blocks' ),
		'image' => __( 'On a picture', 'flx-blocks' ),
	),
	'tones'       => array( 'primary', 'soft', 'dark', 'accent', 'base' ),
	'fill'        => true,
	'wrap'        => false,
	'head'        => array(
		'heading' => array( 'required' => true ),
		'align'   => false,
	),
	'fields'      => array(
		'link'  => array(
			'type'     => 'link',
			'label'    => __( 'First button', 'flx-blocks' ),
			'required' => true,
		),
		'link2' => array(
			'type'  => 'link',
			'label' => __( 'Second button', 'flx-blocks' ),
		),
		'image' => array(
			'type'  => 'image',
			'label' => __( 'Picture', 'flx-blocks' ),
			'when'  => array( 'look' => 'image' ),
		),
	),
	'example'     => array(
		'heading' => __( 'One meal costs less than a coffee', 'flx-blocks' ),
		'intro'   => __( 'Join 1,240 people who give every month.', 'flx-blocks' ),
		'link'    => array(
			'url'   => '#',
			'label' => __( 'Give monthly', 'flx-blocks' ),
		),
		'link2'   => array(
			'url'   => '#',
			'label' => __( 'Give once', 'flx-blocks' ),
		),
	),
);
