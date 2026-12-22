<?php
/**
 * Bar above the header: contact details, or an announcement.
 *
 * @package fluxwp
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Bar above the header', 'fluxwp' ),
	'description' => __( 'Contact details and social accounts, or a short announcement. Scrolls away; the header stays.', 'fluxwp' ),
	'icon'        => 'megaphone',
	'category'    => 'intro',
	'keywords'    => array( __( 'header', 'fluxwp' ), __( 'announcement', 'fluxwp' ), __( 'contact', 'fluxwp' ) ),
	'looks'       => array(
		'info' => __( 'Contact details', 'fluxwp' ),
		'note' => __( 'Announcement', 'fluxwp' ),
	),
	'tones'       => array( 'primary', 'dark', 'soft', 'accent', 'base' ),
	'wrap'        => false,
	'fields'      => array(
		'text'    => array(
			'type'  => 'text',
			'label' => __( 'Text', 'fluxwp' ),
			'max'   => 110,
			'when'  => array( 'look' => array( 'note' ) ),
		),
		'link'    => array(
			'type'  => 'link',
			'label' => __( 'Link', 'fluxwp' ),
			'when'  => array( 'look' => array( 'note' ) ),
		),
		'fields'  => array(
			'type'    => 'profile',
			'label'   => __( 'Contact details', 'fluxwp' ),
			'help'    => __( 'From the organisation profile.', 'fluxwp' ),
			'choices' => array(
				'phone'    => __( 'Phone', 'fluxwp' ),
				'whatsapp' => __( 'WhatsApp', 'fluxwp' ),
				'email'    => __( 'Email', 'fluxwp' ),
				'address'  => __( 'Address', 'fluxwp' ),
			),
			'default' => array( 'phone', 'email' ),
			'when'    => array( 'look' => array( 'info' ) ),
		),
		'social'  => array(
			'type'    => 'toggle',
			'label'   => __( 'Social accounts', 'fluxwp' ),
			'default' => true,
			'when'    => array( 'look' => array( 'info' ) ),
		),
	),
	'example'     => array(
		'text' => __( 'Our office is closed on 1 January.', 'fluxwp' ),
		'link' => array(
			'url'   => '#',
			'label' => __( 'Opening hours', 'fluxwp' ),
		),
	),
);
