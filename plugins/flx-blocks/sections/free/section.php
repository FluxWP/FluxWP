<?php
/**
 * Any blocks, with the ground, width and space of a section.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Free content', 'flx-blocks' ),
	'description' => __( 'Any blocks you like, on the ground and with the space of a section.', 'flx-blocks' ),
	'icon'        => 'layers',
	'category'    => 'content',
	'keywords'    => array( __( 'blocks', 'flx-blocks' ), __( 'custom', 'flx-blocks' ), __( 'empty', 'flx-blocks' ) ),
	'looks'       => array( 'plain' => __( 'Plain', 'flx-blocks' ) ),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'inner'       => true,
	'fields'      => array(
		'width' => array(
			'type'    => 'choice',
			'label'   => __( 'Width', 'flx-blocks' ),
			'choices' => array(
				'narrow' => __( 'Reading width', 'flx-blocks' ),
				'wide'   => __( 'Full width', 'flx-blocks' ),
			),
			'default' => 'wide',
			'group'   => 'look',
		),
	),
	'example'     => array(),
);
