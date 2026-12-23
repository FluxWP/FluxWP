<?php
/**
 * Quotes: what people say about the work.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Quotes', 'flx-blocks' ),
	'description' => __( 'What members, customers or volunteers say, with their name and role.', 'flx-blocks' ),
	'icon'        => 'quote',
	'category'    => 'trust',
	'keywords'    => array( __( 'testimonials', 'flx-blocks' ), __( 'reviews', 'flx-blocks' ), __( 'opinions', 'flx-blocks' ) ),
	'looks'       => array(
		'cards'  => __( 'Cards', 'flx-blocks' ),
		'slider' => __( 'One at a time', 'flx-blocks' ),
	),
	'tones'       => array( 'soft', 'base', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items' => array(
			'type'   => 'list',
			'label'  => __( 'Quotes', 'flx-blocks' ),
			'item'   => __( 'Quote', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 12,
			'fields' => array(
				'text'  => array(
					'type'     => 'textarea',
					'label'    => __( 'What was said', 'flx-blocks' ),
					'help'     => __( 'Without quotation marks; they are added.', 'flx-blocks' ),
					'max'      => 420,
					'required' => true,
				),
				'name'  => array(
					'type'  => 'text',
					'label' => __( 'Name', 'flx-blocks' ),
					'max'   => 80,
				),
				'role'  => array(
					'type'  => 'text',
					'label' => __( 'Who they are', 'flx-blocks' ),
					'max'   => 100,
				),
				'image' => array(
					'type'  => 'image',
					'label' => __( 'Portrait', 'flx-blocks' ),
				),
			),
		),
	),
	'example'     => array(
		'heading' => __( 'In their own words', 'flx-blocks' ),
		'items'   => array(
			array(
				'text' => __( 'I came for the soup and stayed for the people. Now I cook on Thursdays.', 'flx-blocks' ),
				'name' => __( 'Elif, 41', 'flx-blocks' ),
				'role' => __( 'Volunteer since 2019', 'flx-blocks' ),
			),
			array(
				'text' => __( 'The scholarship paid for my books. The mentor kept me at university when I wanted to give up.', 'flx-blocks' ),
				'name' => __( 'Mert, 23', 'flx-blocks' ),
				'role' => __( 'Engineer, former scholar', 'flx-blocks' ),
			),
			array(
				'text' => __( 'They send a short report every spring. I know exactly what my gift did.', 'flx-blocks' ),
				'name' => __( 'Anna, 58', 'flx-blocks' ),
				'role' => __( 'Monthly donor', 'flx-blocks' ),
			),
		),
	),
);
