<?php
/**
 * Notice: something every visitor should know now.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Notice', 'flx-blocks' ),
	'description' => __( 'A short message that stands out: changed hours, an urgent appeal, a warning about fraud.', 'flx-blocks' ),
	'icon'        => 'info',
	'category'    => 'content',
	'keywords'    => array( __( 'announcement', 'flx-blocks' ), __( 'warning', 'flx-blocks' ), __( 'urgent', 'flx-blocks' ) ),
	'looks'       => array(
		'info' => __( 'Information', 'flx-blocks' ),
		'warn' => __( 'Warning', 'flx-blocks' ),
	),
	'tones'       => array( 'soft', 'base', 'primary', 'dark', 'accent' ),
	'fields'      => array(
		'title' => array(
			'type'     => 'text',
			'label'    => __( 'Title', 'flx-blocks' ),
			'max'      => 100,
			'required' => true,
		),
		'text'  => array(
			'type'  => 'rich',
			'label' => __( 'Text', 'flx-blocks' ),
			'max'   => 500,
		),
		'link'  => array(
			'type'  => 'link',
			'label' => __( 'Link', 'flx-blocks' ),
		),
	),
	'example'     => array(
		'title' => __( 'We never ask for card details on the phone', 'flx-blocks' ),
		'text'  => __( 'If somebody calls in our name and asks for money, hang up and tell us.', 'flx-blocks' ),
		'link'  => array(
			'url'   => '#',
			'label' => __( 'Report a call', 'flx-blocks' ),
		),
	),
);
