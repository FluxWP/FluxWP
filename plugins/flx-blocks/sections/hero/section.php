<?php
/**
 * Opening of a page: what this place is and what to do next.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Opening', 'flx-blocks' ),
	'description' => __( 'The first thing visitors see: a strong sentence, one or two buttons and a picture.', 'flx-blocks' ),
	'icon'        => 'sparkles',
	'category'    => 'intro',
	'keywords'    => array( __( 'hero', 'flx-blocks' ), __( 'banner', 'flx-blocks' ), __( 'welcome', 'flx-blocks' ) ),
	'looks'       => array(
		'split'   => __( 'Picture beside the text', 'flx-blocks' ),
		'image'   => __( 'Text on the picture', 'flx-blocks' ),
		'center'  => __( 'Centred', 'flx-blocks' ),
		'compact' => __( 'Low', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'fill'        => array( 'split', 'image' ),
	'wrap'        => false,
	'head'        => array(
		'heading' => array(
			'required' => true,
			'max'      => 110,
		),
		'align'   => false,
	),
	'fields'      => array(
		'link'  => array(
			'type'  => 'link',
			'label' => __( 'First button', 'flx-blocks' ),
		),
		'link2' => array(
			'type'  => 'link',
			'label' => __( 'Second button', 'flx-blocks' ),
		),
		'note'  => array(
			'type'  => 'text',
			'label' => __( 'Note under the buttons', 'flx-blocks' ),
			'max'   => 120,
		),
		'image' => array(
			'type'  => 'image',
			'label' => __( 'Picture', 'flx-blocks' ),
			'when'  => array( 'look' => array( 'split', 'image', 'center' ) ),
		),
		'facts' => array(
			'type'   => 'list',
			'label'  => __( 'Facts', 'flx-blocks' ),
			'item'   => __( 'Fact', 'flx-blocks' ),
			'max'    => 4,
			'help'   => __( 'Short numbers that build trust, in one row.', 'flx-blocks' ),
			'when'   => array( 'look' => array( 'split', 'image', 'center' ) ),
			'fields' => array(
				'value' => array(
					'type'      => 'text',
					'label'     => __( 'Number', 'flx-blocks' ),
					'max'       => 16,
					'required'  => true,
					'translate' => false,
				),
				'label' => array(
					'type'     => 'text',
					'label'    => __( 'What it is', 'flx-blocks' ),
					'max'      => 60,
					'required' => true,
				),
			),
		),
		'side'  => array(
			'type'    => 'choice',
			'label'   => __( 'Side of the picture', 'flx-blocks' ),
			'choices' => array(
				'end'   => __( 'After the text', 'flx-blocks' ),
				'start' => __( 'Before the text', 'flx-blocks' ),
			),
			'default' => 'end',
			'group'   => 'look',
			'when'    => array( 'look' => 'split' ),
		),
	),
	'example'     => array(
		'eyebrow' => __( 'Neighbourhood solidarity association', 'flx-blocks' ),
		'heading' => __( 'Nobody in this city should eat alone', 'flx-blocks' ),
		'intro'   => __( 'We cook, carry and sit down together. Your gift becomes a hot meal, a school year or a doctor at the door.', 'flx-blocks' ),
		'link'    => array(
			'url'   => '#',
			'label' => __( 'Donate', 'flx-blocks' ),
		),
		'link2'   => array(
			'url'   => '#',
			'label' => __( 'See our work', 'flx-blocks' ),
		),
		'facts'   => array(
			array(
				'value' => '320',
				'label' => __( 'hot meals every weekday', 'flx-blocks' ),
			),
			array(
				'value' => '146',
				'label' => __( 'students with a scholarship', 'flx-blocks' ),
			),
			array(
				'value' => '11',
				'label' => __( 'villages on the clinic route', 'flx-blocks' ),
			),
		),
	),
);
