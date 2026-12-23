<?php
/**
 * Page title.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$crumbs = $s->on( 'crumbs' ) ? $s->crumbs() : '';
$button = $s->buttons( 'link' );
$media  = $s->is( 'image' ) ? $s->image(
	'image',
	array(
		'sizes' => '100vw',
		'size'  => 'full',
	)
) : '';
$body   = '<div class="flx-s__in">' . $crumbs . $s->head(
	array(
		'heading' => 'flx-xl',
		'after'   => $button,
	)
) . '</div>';
echo $s->is( 'image' ) ? '<div class="flx-head__stage' . ( '' !== $media ? ' flx-over' : '' ) . '">' . $media . $body . '</div>' : $body;
