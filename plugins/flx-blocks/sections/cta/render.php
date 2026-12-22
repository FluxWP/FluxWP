<?php
/**
 * Call to action.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$buttons = $s->buttons( 'link', 'link2' );
$media   = $s->is( 'image' ) ? $s->image(
	'image',
	array(
		'sizes' => '100vw',
		'size'  => 'full',
	)
) : '';
$class   = $s->is( 'image' ) ? 'flx-act' . ( '' !== $media ? ' flx-over' : '' ) : 'flx-act flx-s__in';
echo '<div class="' . esc_attr( $class ) . '">' . $media . '<div class="flx-act__in">' . $s->head() . $buttons . '</div></div>';
