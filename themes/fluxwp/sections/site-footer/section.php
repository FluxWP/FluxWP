<?php
/**
 * Site footer.
 *
 * @package fluxwp
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Site footer', 'fluxwp' ),
	'description' => __( 'Logo, menus, contact details, social accounts and legal links. For the Footer template part.', 'fluxwp' ),
	'icon'        => 'layers',
	'category'    => 'action',
	'keywords'    => array( __( 'footer', 'fluxwp' ), __( 'menu', 'fluxwp' ), __( 'contact', 'fluxwp' ) ),
	'looks'       => array(
		'columns' => __( 'Columns', 'fluxwp' ),
		'simple'  => __( 'Simple, in the middle', 'fluxwp' ),
		'wide'    => __( 'Wide, with a call to action', 'fluxwp' ),
	),
	'tones'       => array( 'dark', 'primary', 'soft', 'base', 'accent' ),
	'fields'      => array(
		'heading' => array(
			'type'  => 'text',
			'label' => __( 'Heading', 'fluxwp' ),
			'help'  => __( 'Large sentence at the top. Empty: the tagline of the organisation.', 'fluxwp' ),
			'max'   => 120,
			'when'  => array( 'look' => array( 'wide' ) ),
		),
		'button'  => array(
			'type'  => 'link',
			'label' => __( 'Button', 'fluxwp' ),
			'when'  => array( 'look' => array( 'wide' ) ),
		),
		'about'   => array(
			'type'  => 'textarea',
			'label' => __( 'About', 'fluxwp' ),
			'help'  => __( 'Empty: the description in the organisation profile.', 'fluxwp' ),
			'max'   => 320,
			'when'  => array( 'look' => array( 'columns', 'wide' ) ),
		),
		'menus'   => array(
			'type'   => 'list',
			'label'  => __( 'Menus', 'fluxwp' ),
			'item'   => __( 'Menu', 'fluxwp' ),
			'max'    => 3,
			'fields' => array(
				'title' => array(
					'type'     => 'text',
					'label'    => __( 'Title', 'fluxwp' ),
					'max'      => 40,
					'required' => true,
				),
				'menu'  => array(
					'type'    => 'number',
					'label'   => __( 'Menu', 'fluxwp' ),
					'help'    => __( 'Number of a menu; 0 = the main menu of the site.', 'fluxwp' ),
					'default' => 0,
					'min'     => 0,
				),
			),
		),
		'details' => array(
			'type'    => 'profile',
			'label'   => __( 'Contact details', 'fluxwp' ),
			'help'    => __( 'From the organisation profile.', 'fluxwp' ),
			'choices' => array(
				'address'  => __( 'Address', 'fluxwp' ),
				'phone'    => __( 'Phone', 'fluxwp' ),
				'whatsapp' => __( 'WhatsApp', 'fluxwp' ),
				'email'    => __( 'Email', 'fluxwp' ),
			),
			'default' => array( 'address', 'phone', 'email' ),
		),
		'social'  => array(
			'type'    => 'toggle',
			'label'   => __( 'Social accounts', 'fluxwp' ),
			'default' => true,
		),
		'note'    => array(
			'type'  => 'text',
			'label' => __( 'Small print', 'fluxwp' ),
			'help'  => __( 'After the copyright line, such as a registration number.', 'fluxwp' ),
			'max'   => 200,
		),
	),
	'example'     => array(
		'heading' => __( 'Good work starts with a conversation.', 'fluxwp' ),
		'button'  => array(
			'url'   => '#',
			'label' => __( 'Get in touch', 'fluxwp' ),
		),
		'menus'   => array(
			array( 'title' => __( 'Pages', 'fluxwp' ) ),
		),
	),
);
