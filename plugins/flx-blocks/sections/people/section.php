<?php
/**
 * People: board, team, volunteers.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'People', 'flx-blocks' ),
	'description' => __( 'The board, the team or the teachers, with a picture and a role.', 'flx-blocks' ),
	'icon'        => 'users',
	'category'    => 'trust',
	'keywords'    => array( __( 'team', 'flx-blocks' ), __( 'board', 'flx-blocks' ), __( 'staff', 'flx-blocks' ) ),
	'looks'       => array(
		'cards' => __( 'Portraits', 'flx-blocks' ),
		'list'  => __( 'Rows', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items'   => array(
			'type'   => 'list',
			'label'  => __( 'People', 'flx-blocks' ),
			'item'   => __( 'Person', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 48,
			'fields' => array(
				'image' => array(
					'type'  => 'image',
					'label' => __( 'Portrait', 'flx-blocks' ),
				),
				'name'  => array(
					'type'      => 'text',
					'label'     => __( 'Name', 'flx-blocks' ),
					'max'       => 80,
					'required'  => true,
					'translate' => false,
				),
				'role'  => array(
					'type'  => 'text',
					'label' => __( 'Role', 'flx-blocks' ),
					'max'   => 80,
				),
				'text'  => array(
					'type'  => 'textarea',
					'label' => __( 'About the person', 'flx-blocks' ),
					'max'   => 300,
				),
				'link'  => array(
					'type'  => 'link',
					'label' => __( 'Link', 'flx-blocks' ),
					'help'  => __( 'An e-mail address or a profile.', 'flx-blocks' ),
				),
			),
		),
		'columns' => array(
			'type'    => 'choice',
			'label'   => __( 'Columns', 'flx-blocks' ),
			'choices' => array(
				'auto' => __( 'Automatic', 'flx-blocks' ),
				'2'    => '2',
				'3'    => '3',
				'4'    => '4',
			),
			'default' => 'auto',
			'group'   => 'look',
			'when'    => array( 'look' => 'cards' ),
		),
	),
	'example'     => array(
		'heading' => __( 'The board', 'flx-blocks' ),
		'intro'   => __( 'Seven volunteers, elected by the members every two years. Nobody on the board is paid.', 'flx-blocks' ),
		'items'   => array(
			array(
				'name' => 'Elif Aydın',
				'role' => __( 'Chair', 'flx-blocks' ),
				'text' => __( 'Retired head teacher; started the scholarship fund.', 'flx-blocks' ),
			),
			array(
				'name' => 'Murat Şen',
				'role' => __( 'Treasurer', 'flx-blocks' ),
				'text' => __( 'Accountant; publishes the figures every three months.', 'flx-blocks' ),
			),
			array(
				'name' => 'Leyla Koç',
				'role' => __( 'Kitchen', 'flx-blocks' ),
				'text' => __( 'Has lit the stoves on Mondays since the first winter.', 'flx-blocks' ),
			),
			array(
				'name' => 'Daniel Weber',
				'role' => __( 'Clinic', 'flx-blocks' ),
				'text' => __( 'Family doctor; plans the route of the mobile clinic.', 'flx-blocks' ),
			),
		),
	),
);
