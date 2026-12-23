<?php
/**
 * Ways to reach the organisation, with an optional form or map.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Contact', 'flx-blocks' ),
	'description' => __( 'Address, phone and e-mail from the organisation profile, with a form or a map.', 'flx-blocks' ),
	'icon'        => 'phone',
	'category'    => 'action',
	'keywords'    => array( __( 'address', 'flx-blocks' ), __( 'phone', 'flx-blocks' ), __( 'map', 'flx-blocks' ) ),
	'looks'       => array(
		'split' => __( 'Details and form', 'flx-blocks' ),
		'cards' => __( 'Cards', 'flx-blocks' ),
		'map'   => __( 'Details and map', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => array( 'align' => false ),
	'fields'      => array(
		'fields'    => array(
			'type'    => 'profile',
			'label'   => __( 'Details to show', 'flx-blocks' ),
			'help'    => __( 'Filled in once under Flux Setup › Organisation. Empty ones are not shown.', 'flx-blocks' ),
			'choices' => array(
				'address'  => __( 'Address', 'flx-blocks' ),
				'phone'    => __( 'Phone', 'flx-blocks' ),
				'whatsapp' => __( 'WhatsApp', 'flx-blocks' ),
				'email'    => __( 'Email', 'flx-blocks' ),
			),
			'default' => array( 'address', 'phone', 'whatsapp', 'email' ),
		),
		'items'     => array(
			'type'   => 'list',
			'label'  => __( 'More details', 'flx-blocks' ),
			'item'   => __( 'Detail', 'flx-blocks' ),
			'max'    => 6,
			'fields' => array(
				'icon'  => array(
					'type'  => 'icon',
					'label' => __( 'Icon', 'flx-blocks' ),
				),
				'title' => array(
					'type'     => 'text',
					'label'    => __( 'Title', 'flx-blocks' ),
					'max'      => 60,
					'required' => true,
				),
				'text'  => array(
					'type'  => 'textarea',
					'label' => __( 'Text', 'flx-blocks' ),
					'max'   => 200,
				),
				'link'  => array(
					'type'  => 'link',
					'label' => __( 'Link', 'flx-blocks' ),
				),
			),
		),
		'form'      => array(
			'type'  => 'form',
			'label' => __( 'Form', 'flx-blocks' ),
			'when'  => array( 'look' => 'split' ),
		),
		'formTitle' => array(
			'type'  => 'text',
			'label' => __( 'Heading of the form', 'flx-blocks' ),
			'max'   => 80,
			'when'  => array( 'look' => 'split' ),
		),
		'place'     => array(
			'type'  => 'text',
			'label' => __( 'Place on the map', 'flx-blocks' ),
			'max'   => 200,
			'help'  => __( 'An address or the name of the place. Empty: the address of the organisation. The map loads after a click.', 'flx-blocks' ),
			'when'  => array( 'look' => 'map' ),
		),
	),
	'example'     => array(
		'heading' => __( 'Come by, call or write', 'flx-blocks' ),
		'intro'   => __( 'The door is open on weekdays. The coffee is always on.', 'flx-blocks' ),
		'items'   => array(
			array(
				'icon'  => 'clock',
				'title' => __( 'Opening hours', 'flx-blocks' ),
				'text'  => __( 'Monday to Friday 09:00 – 18:00
Saturday 10:00 – 14:00', 'flx-blocks' ),
			),
			array(
				'icon'  => 'map-pin',
				'title' => __( 'How to get here', 'flx-blocks' ),
				'text'  => __( 'Two minutes on foot from the central station, step-free entrance on the left.', 'flx-blocks' ),
			),
		),
	),
);
