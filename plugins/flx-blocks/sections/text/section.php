<?php
/**
 * Text: a heading and what it says, in reading width.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Text', 'flx-blocks' ),
	'description' => __( 'Heading and text in a comfortable reading width; also for legal pages, with a table of contents.', 'flx-blocks' ),
	'icon'        => 'file-text',
	'category'    => 'content',
	'keywords'    => array( __( 'paragraph', 'flx-blocks' ), __( 'legal', 'flx-blocks' ), __( 'privacy', 'flx-blocks' ) ),
	'looks'       => array(
		'narrow'  => __( 'One column', 'flx-blocks' ),
		'wide'    => __( 'Heading beside the text', 'flx-blocks' ),
		'columns' => __( 'Two columns', 'flx-blocks' ),
		'legal'   => __( 'Legal text with contents', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => array(
		'align' => array( 'when' => array( 'look' => array( 'narrow', 'columns' ) ) ),
	),
	'fields'      => array(
		'items'   => array(
			'type'   => 'list',
			'label'  => __( 'Parts', 'flx-blocks' ),
			'item'   => __( 'Part', 'flx-blocks' ),
			'max'    => 40,
			'fields' => array(
				'title' => array(
					'type'  => 'text',
					'label' => __( 'Subheading', 'flx-blocks' ),
					'max'   => 140,
				),
				'body'  => array(
					'type'  => 'rich',
					'label' => __( 'Text', 'flx-blocks' ),
					'help'  => __( 'An empty line starts a new paragraph. Lines starting with "- " make a list, lines like "| a | b |" a table.', 'flx-blocks' ),
					'max'   => 6000,
				),
			),
		),
		'link'    => array(
			'type'  => 'link',
			'label' => __( 'Link below the text', 'flx-blocks' ),
			'when'  => array( 'look' => array( 'narrow', 'wide', 'columns' ) ),
		),
		'updated' => array(
			'type'  => 'text',
			'label' => __( 'Last changed', 'flx-blocks' ),
			'help'  => __( 'A date, as visitors should read it.', 'flx-blocks' ),
			'max'   => 40,
			'when'  => array( 'look' => 'legal' ),
		),
		'print'   => array(
			'type'    => 'toggle',
			'label'   => __( 'Print button', 'flx-blocks' ),
			'default' => true,
			'when'    => array( 'look' => 'legal' ),
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'A neighbourhood that looks after its own', 'flx-blocks' ),
		'intro'   => __( 'The association was founded by nine neighbours who shared one kitchen. Today it runs a community centre, a scholarship fund and a mobile clinic.', 'flx-blocks' ),
		'items'   => array(
			array(
				'title' => __( 'How we started', 'flx-blocks' ),
				'body'  => __( 'In the winter of 2009 a burst pipe left forty flats without heating. Neighbours cooked together for three weeks, and nobody wanted to stop when the heating came back.<br><br>The kitchen became a weekly table, the table became an association.', 'flx-blocks' ),
			),
			array(
				'title' => __( 'How we work', 'flx-blocks' ),
				'body'  => __( 'Every request is visited by two volunteers. Decisions are taken by a board of seven that meets on the first Monday of the month, and the minutes are open to members.', 'flx-blocks' ),
			),
		),
	),
);
