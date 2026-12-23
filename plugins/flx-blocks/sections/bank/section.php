<?php
/**
 * Bank accounts for transfers, with copy buttons.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Bank accounts', 'flx-blocks' ),
	'description' => __( 'Accounts for bank transfers; read from the site\'s payment settings, so there is one place to change them.', 'flx-blocks' ),
	'icon'        => 'landmark',
	'category'    => 'action',
	'keywords'    => array( __( 'IBAN', 'flx-blocks' ), __( 'transfer', 'flx-blocks' ), __( 'account', 'flx-blocks' ) ),
	'looks'       => array(
		'card'  => __( 'Cards', 'flx-blocks' ),
		'table' => __( 'Rows', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'note' => array(
			'type'  => 'rich',
			'label' => __( 'Note', 'flx-blocks' ),
			'max'   => 400,
			'help'  => __( 'What to write in the description of the transfer.', 'flx-blocks' ),
		),
	),
	'example'     => array(
		'heading' => __( 'Give by bank transfer', 'flx-blocks' ),
		'note'    => __( 'Write <strong>your name and the purpose</strong> in the description. Send us your e-mail address if you want a receipt.', 'flx-blocks' ),
	),
);
