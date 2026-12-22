<?php
/**
 * Details of the organisation from its profile, each easy to copy.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Organisation details', 'flx-blocks' ),
	'description' => __( 'Legal name, tax number, address: read from the organisation profile, so they are the same everywhere.', 'flx-blocks' ),
	'icon'        => 'building-2',
	'category'    => 'trust',
	'keywords'    => array( __( 'imprint', 'flx-blocks' ), __( 'tax number', 'flx-blocks' ), __( 'company', 'flx-blocks' ) ),
	'looks'       => array(
		'table' => __( 'Table', 'flx-blocks' ),
		'cards' => __( 'Cards', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'fields' => array(
			'type'    => 'profile',
			'label'   => __( 'Details to show', 'flx-blocks' ),
			'help'    => __( 'Filled in once under Flux Setup › Organisation. Empty ones are not shown.', 'flx-blocks' ),
			'default' => array( 'legal_name', 'founded', 'registration_no', 'tax_office', 'tax_no', 'address', 'phone', 'email' ),
		),
		'items'  => array(
			'type'   => 'list',
			'label'  => __( 'More lines', 'flx-blocks' ),
			'item'   => _x( 'Line', 'line of a list', 'flx-blocks' ),
			'max'    => 12,
			'fields' => array(
				'label' => array(
					'type'     => 'text',
					'label'    => __( 'Name', 'flx-blocks' ),
					'max'      => 60,
					'required' => true,
				),
				'text'  => array(
					'type'     => 'textarea',
					'label'    => __( 'Value', 'flx-blocks' ),
					'max'      => 200,
					'required' => true,
				),
			),
		),
		'copy'   => array(
			'type'    => 'toggle',
			'label'   => __( 'Copy buttons', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'Official details', 'flx-blocks' ),
		'intro'   => __( 'For invoices, agreements and applications.', 'flx-blocks' ),
		'items'   => array(
			array(
				'label' => __( 'Board', 'flx-blocks' ),
				'text'  => __( 'Seven members, elected every two years', 'flx-blocks' ),
			),
			array(
				'label' => __( 'Auditor', 'flx-blocks' ),
				'text'  => __( 'Independent auditor, report published every spring', 'flx-blocks' ),
			),
		),
	),
);
