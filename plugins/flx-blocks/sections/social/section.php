<?php
/**
 * Social: accounts from the organisation profile.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Social accounts', 'flx-blocks' ),
	'description' => __( 'The accounts of the organisation profile, as icons or as cards. Nothing is loaded from the networks.', 'flx-blocks' ),
	'icon'        => 'at-sign',
	'category'    => 'action',
	'keywords'    => array( __( 'follow', 'flx-blocks' ), 'Instagram', 'YouTube' ),
	'looks'       => array(
		'icons' => __( 'Icons', 'flx-blocks' ),
		'cards' => __( 'Cards with the account name', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(),
	'example'     => array(
		'heading' => __( 'Follow our work', 'flx-blocks' ),
		'intro'   => __( 'Photos from the kitchen, news from the road.', 'flx-blocks' ),
	),
);
