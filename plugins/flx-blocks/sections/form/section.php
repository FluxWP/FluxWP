<?php
/**
 * Form: a form of Flux Forms.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Form', 'flx-blocks' ),
	'description' => __( 'A form made in Flux Forms, with a heading and a few words beside it.', 'flx-blocks' ),
	'icon'        => 'list-checks',
	'category'    => 'action',
	'keywords'    => array( __( 'application', 'flx-blocks' ), __( 'contact', 'flx-blocks' ), __( 'survey', 'flx-blocks' ) ),
	'looks'       => array(
		'plain' => __( 'Below the heading', 'flx-blocks' ),
		'boxed' => __( 'In a box beside the text', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => array(
		'align' => array( 'when' => array( 'look' => array( 'plain' ) ) ),
	),
	'requires'    => class_exists( 'FLXF_Admin_Service' ) ? '' : 'Flux Forms',
	'fields'      => array(
		'form'   => array(
			'type'  => 'form',
			'label' => __( 'Form', 'flx-blocks' ),
		),
		'points' => array(
			'type'   => 'list',
			'label'  => __( 'Good to know', 'flx-blocks' ),
			'item'   => __( 'Line', 'flx-blocks' ),
			'max'    => 5,
			'fields' => array(
				'text' => array(
					'type'     => 'text',
					'label'    => __( 'Text', 'flx-blocks' ),
					'max'      => 140,
					'required' => true,
				),
			),
			'when'   => array( 'look' => array( 'boxed' ) ),
		),
	),
	'example'     => array(
		'heading' => __( 'Apply for the scholarship', 'flx-blocks' ),
		'intro'   => __( 'It takes about ten minutes.', 'flx-blocks' ),
		'points'  => array(
			array( 'text' => __( 'Have your student certificate at hand.', 'flx-blocks' ) ),
			array( 'text' => __( 'We answer within two weeks.', 'flx-blocks' ) ),
		),
	),
);
