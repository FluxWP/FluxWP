<?php
/**
 * Questions and answers that open on a click, without scripts.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Questions and answers', 'flx-blocks' ),
	'description' => __( 'Frequent questions; the answers open on a click and search engines read them.', 'flx-blocks' ),
	'icon'        => 'circle-question-mark',
	'category'    => 'trust',
	'keywords'    => array( __( 'faq', 'flx-blocks' ), __( 'help', 'flx-blocks' ), __( 'accordion', 'flx-blocks' ) ),
	'looks'       => array(
		'plain' => __( 'Beside the heading', 'flx-blocks' ),
		'boxed' => __( 'Boxes', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'items' => array(
			'type'   => 'list',
			'label'  => __( 'Questions', 'flx-blocks' ),
			'item'   => __( 'Question', 'flx-blocks' ),
			'min'    => 1,
			'max'    => 40,
			'fields' => array(
				'question' => array(
					'type'     => 'text',
					'label'    => __( 'Question', 'flx-blocks' ),
					'max'      => 160,
					'required' => true,
				),
				'answer'   => array(
					'type'     => 'rich',
					'label'    => __( 'Answer', 'flx-blocks' ),
					'max'      => 1500,
					'required' => true,
					'help'     => __( 'Leave an empty line to start a new paragraph.', 'flx-blocks' ),
				),
			),
		),
		'link'  => array(
			'type'  => 'link',
			'label' => __( 'Button', 'flx-blocks' ),
		),
		'open'  => array(
			'type'    => 'toggle',
			'label'   => __( 'First answer open', 'flx-blocks' ),
			'default' => false,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'Before you give', 'flx-blocks' ),
		'items'   => array(
			array(
				'question' => __( 'Do I get a receipt?', 'flx-blocks' ),
				'answer'   => __( 'Yes. It is sent by e-mail within minutes. If you give in cash or by bank transfer, write your e-mail address in the description.', 'flx-blocks' ),
			),
			array(
				'question' => __( 'Can I stop a monthly gift?', 'flx-blocks' ),
				'answer'   => __( 'At any time, with one click in your account or with a short message to us. You do not have to give a reason.', 'flx-blocks' ),
			),
			array(
				'question' => __( 'How much is spent on administration?', 'flx-blocks' ),
				'answer'   => __( 'Eight percent last year: rent, bookkeeping and the bank. The kitchen, the clinic and the scholarships took the rest.', 'flx-blocks' ),
			),
			array(
				'question' => __( 'Can my company give?', 'flx-blocks' ),
				'answer'   => __( 'Yes. We send the documents your accountant needs. Write to us before a large transfer.', 'flx-blocks' ),
			),
		),
	),
);
