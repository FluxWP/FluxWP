<?php
/**
 * Donation: a form, cards of the donation types or a quick start.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Donate', 'flx-blocks' ),
	'description' => __( 'Donation form, cards of your donation types, or a quick choice of purpose and amount.', 'flx-blocks' ),
	'icon'        => 'hand-heart',
	'category'    => 'action',
	'keywords'    => array( __( 'donation', 'flx-blocks' ), __( 'gift', 'flx-blocks' ), __( 'campaign', 'flx-blocks' ) ),
	'looks'       => array(
		'cards' => __( 'Donation types', 'flx-blocks' ),
		'form'  => __( 'Form', 'flx-blocks' ),
		'quick' => __( 'Quick start', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => array( 'align' => false ),
	'requires'    => function_exists( 'flxb_get_types' ) ? '' : __( 'This section needs Flux Donate.', 'flx-blocks' ),
	'fields'      => array(
		'types'    => array(
			'type'   => 'list',
			'label'  => __( 'Donation types', 'flx-blocks' ),
			'item'   => __( 'Type', 'flx-blocks' ),
			'max'    => 24,
			'help'   => __( 'None chosen: every type that is open now.', 'flx-blocks' ),
			'fields' => array(
				'type' => array(
					'type'      => 'text',
					'label'     => __( 'Donation type', 'flx-blocks' ),
					'max'       => 80,
					'required'  => true,
					'translate' => false,
					'control'   => 'donation-type',
				),
			),
		),
		'page'     => array(
			'type'  => 'link',
			'label' => __( 'Donation page', 'flx-blocks' ),
			'help'  => __( 'Where the cards lead. Empty: the page set in Flux Donate.', 'flx-blocks' ),
			'when'  => array( 'look' => array( 'cards', 'quick' ) ),
		),
		'form'     => array(
			'type'  => 'form',
			'label' => __( 'Form', 'flx-blocks' ),
			'help'  => __( 'Empty: the donation options of the shop, or the form linked to the donation type.', 'flx-blocks' ),
			'when'  => array( 'look' => 'form' ),
		),
		'points'   => array(
			'type'   => 'list',
			'label'  => __( 'Reasons to trust', 'flx-blocks' ),
			'item'   => __( 'Reason', 'flx-blocks' ),
			'max'    => 6,
			'when'   => array( 'look' => array( 'form', 'quick' ) ),
			'fields' => array(
				'icon' => array(
					'type'  => 'icon',
					'label' => __( 'Icon', 'flx-blocks' ),
				),
				'text' => array(
					'type'     => 'text',
					'label'    => __( 'Text', 'flx-blocks' ),
					'max'      => 140,
					'required' => true,
				),
			),
		),
		'progress' => array(
			'type'    => 'toggle',
			'label'   => __( 'Show how much was raised', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
			'when'    => array( 'look' => 'cards' ),
		),
	),
	'example'     => array(
		'heading' => __( 'Choose what you want to support', 'flx-blocks' ),
		'intro'   => __( 'Your gift is used for the purpose you choose.', 'flx-blocks' ),
		'points'  => array(
			array(
				'icon' => 'receipt',
				'text' => __( 'Your receipt arrives by e-mail straight away', 'flx-blocks' ),
			),
			array(
				'icon' => 'lock',
				'text' => __( 'Payment on the bank\'s own secure page', 'flx-blocks' ),
			),
			array(
				'icon' => 'rocket',
				'text' => __( 'Used within thirty days', 'flx-blocks' ),
			),
		),
	),
);
