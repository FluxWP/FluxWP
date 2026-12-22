<?php
/**
 * Site header: logo, main menu, search, account, cart and a button.
 *
 * @package fluxwp
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Site header', 'fluxwp' ),
	'description' => __( 'Logo, main menu, search, account and a button. For the Header template part.', 'fluxwp' ),
	'icon'        => 'layers',
	'category'    => 'intro',
	'keywords'    => array( __( 'header', 'fluxwp' ), __( 'menu', 'fluxwp' ), __( 'logo', 'fluxwp' ) ),
	'looks'       => array(
		'classic' => __( 'Logo, menu and buttons in one row', 'fluxwp' ),
		'center'  => __( 'Logo in the middle, menu below', 'fluxwp' ),
		'clear'   => __( 'Transparent on the first section', 'fluxwp' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'wrap'        => false,
	'fields'      => array(
		'button'  => array(
			'type'  => 'link',
			'label' => __( 'Button', 'fluxwp' ),
			'help'  => __( 'The one thing visitors should do, such as donate. Hidden on small phones when there is no room.', 'fluxwp' ),
		),
		'menu'    => array(
			'type'    => 'number',
			'label'   => __( 'Menu', 'fluxwp' ),
			'help'    => __( 'Number of a menu; 0 = the main menu of the site.', 'fluxwp' ),
			'default' => 0,
			'min'     => 0,
		),
		'sticky'  => array(
			'type'    => 'toggle',
			'label'   => __( 'Stays at the top while scrolling', 'fluxwp' ),
			'default' => true,
			'group'   => 'look',
		),
		'search'  => array(
			'type'    => 'toggle',
			'label'   => __( 'Search', 'fluxwp' ),
			'default' => true,
			'group'   => 'look',
		),
		'account' => array(
			'type'    => 'toggle',
			'label'   => __( 'Account and cart', 'fluxwp' ),
			'default' => true,
			'group'   => 'look',
		),
		'lang'    => array(
			'type'    => 'toggle',
			'label'   => __( 'Languages', 'fluxwp' ),
			'default' => true,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'button' => array(
			'url'   => '#',
			'label' => __( 'Get in touch', 'fluxwp' ),
		),
	),
);
