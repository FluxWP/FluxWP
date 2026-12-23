<?php
/**
 * A live list of posts: news, events, projects.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Latest posts', 'flx-blocks' ),
	'description' => __( 'News, projects or any other posts; new ones appear by themselves.', 'flx-blocks' ),
	'icon'        => 'newspaper',
	'category'    => 'content',
	'keywords'    => array( __( 'news', 'flx-blocks' ), __( 'blog', 'flx-blocks' ), __( 'articles', 'flx-blocks' ) ),
	'looks'       => array(
		'grid'     => __( 'Cards', 'flx-blocks' ),
		'featured' => __( 'One large', 'flx-blocks' ),
		'list'     => __( 'Rows', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'fields'      => array(
		'query'    => array(
			'type'    => 'query',
			'label'   => __( 'What to list', 'flx-blocks' ),
			'default' => array(
				'type'  => 'post',
				'count' => 3,
				'order' => 'newest',
			),
		),
		'link'     => array(
			'type'  => 'link',
			'label' => __( 'Link to all', 'flx-blocks' ),
		),
		'date'     => array(
			'type'    => 'toggle',
			'label'   => __( 'Show the date', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
		),
		'category' => array(
			'type'    => 'toggle',
			'label'   => __( 'Show the category', 'flx-blocks' ),
			'default' => false,
			'group'   => 'look',
		),
		'excerpt'  => array(
			'type'    => 'toggle',
			'label'   => __( 'Show a summary', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'News from the field', 'flx-blocks' ),
		'link'    => array(
			'url'   => '#',
			'label' => __( 'All news', 'flx-blocks' ),
		),
	),
);
