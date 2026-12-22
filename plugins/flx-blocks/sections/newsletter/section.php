<?php
/**
 * Newsletter: a short sign-up form.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Newsletter', 'flx-blocks' ),
	'description' => __( 'A short sign-up form in one line with its heading. The form is made in Flux Forms (an e-mail field and the consent).', 'flx-blocks' ),
	'icon'        => 'mail',
	'category'    => 'action',
	'keywords'    => array( __( 'sign up', 'flx-blocks' ), __( 'e-mail list', 'flx-blocks' ), __( 'subscribe', 'flx-blocks' ) ),
	'looks'       => array(
		'band' => __( 'Band', 'flx-blocks' ),
		'box'  => __( 'Box', 'flx-blocks' ),
	),
	'tones'       => array( 'primary', 'dark', 'soft', 'base', 'accent' ),
	'head'        => array( 'align' => false ),
	'requires'    => class_exists( 'FLXF_Admin_Service' ) ? '' : 'Flux Forms',
	'fields'      => array(
		'form' => array(
			'type'  => 'form',
			'label' => __( 'Sign-up form', 'flx-blocks' ),
		),
		'note' => array(
			'type'  => 'rich',
			'label' => __( 'Small print', 'flx-blocks' ),
			'help'  => __( 'How often you write and how to stop, with a link to the privacy page.', 'flx-blocks' ),
			'max'   => 240,
		),
	),
	'example'     => array(
		'heading' => __( 'One letter a month', 'flx-blocks' ),
		'intro'   => __( 'What we did, what it cost and where help is needed.', 'flx-blocks' ),
		'note'    => __( 'You can stop with one click in every letter.', 'flx-blocks' ),
	),
);
