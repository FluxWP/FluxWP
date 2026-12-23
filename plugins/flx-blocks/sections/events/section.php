<?php
/**
 * Events: a planting day, a meeting, a course. Live from Flux Certificates.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

return array(
	'title'       => __( 'Events', 'flx-blocks' ),
	'description' => __( 'Events with their date, place and goal; an event that is over moves to the past ones by itself.', 'flx-blocks' ),
	'icon'        => 'calendar',
	'category'    => 'content',
	'keywords'    => array( __( 'calendar', 'flx-blocks' ), __( 'date', 'flx-blocks' ), __( 'meeting', 'flx-blocks' ) ),
	'looks'       => array(
		'cards'    => __( 'Cards', 'flx-blocks' ),
		'featured' => __( 'One large', 'flx-blocks' ),
	),
	'tones'       => array( 'base', 'soft', 'primary', 'dark', 'accent' ),
	'head'        => true,
	'requires'    => function_exists( 'flxs_get_events' ) || ( function_exists( 'has_filter' ) && has_filter( 'flx_section_events' ) ) ? '' : 'Flux Certificates',
	'fields'      => array(
		'when'    => array(
			'type'    => 'choice',
			'label'   => __( 'Which events', 'flx-blocks' ),
			'choices' => array(
				'all'      => __( 'Upcoming, then past', 'flx-blocks' ),
				'upcoming' => __( 'Only upcoming', 'flx-blocks' ),
				'past'     => __( 'Only past', 'flx-blocks' ),
			),
			'default' => 'all',
		),
		'count'   => array(
			'type'    => 'number',
			'label'   => __( 'Number of events', 'flx-blocks' ),
			'min'     => 1,
			'max'     => 12,
			'default' => 3,
		),
		'action'  => array(
			'type'  => 'link',
			'label' => __( 'Button of an upcoming event', 'flx-blocks' ),
			'help'  => __( 'Such as "Donate" or "Join". A past event has no button.', 'flx-blocks' ),
		),
		'link'    => array(
			'type'  => 'link',
			'label' => __( 'Link to all', 'flx-blocks' ),
		),
		'summary' => array(
			'type'    => 'toggle',
			'label'   => __( 'Show a summary', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
		),
		'goal'    => array(
			'type'    => 'toggle',
			'label'   => __( 'Show the goal and how far it is', 'flx-blocks' ),
			'default' => true,
			'group'   => 'look',
		),
	),
	'example'     => array(
		'heading' => __( 'Join us', 'flx-blocks' ),
		'action'  => array(
			'url'   => '#',
			'label' => __( 'Donate', 'flx-blocks' ),
		),
		'link'    => array(
			'url'   => '#',
			'label' => __( 'All events', 'flx-blocks' ),
		),
	),
);
