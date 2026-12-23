<?php
/**
 * Opening slides.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
if ( ! $items ) {
	return;
}
$over   = $s->is( 'image' );
$count  = count( $items );
$slides = '';
foreach ( $items as $i => $item ) {
	$media   = $item->image(
		'image',
		array(
			'sizes' => $over ? '100vw' : '(max-width: 959px) 100vw, 50vw',
			'size'  => $over ? 'full' : '1536x1536',
			'main'  => 0 === $i,
		)
	);
	$slides .= '<div class="flx-slides__item' . ( $over && '' !== $media ? ' flx-over' : '' ) . '" role="group" aria-roledescription="' . esc_attr__( 'slide', 'flx-blocks' ) . '" aria-label="'
		/* translators: 1: number of the slide, 2: how many there are. */
		. esc_attr( sprintf( __( '%1$d of %2$d', 'flx-blocks' ), $i + 1, $count ) ) . '">' . $media
		. '<div class="flx-slides__words"><div class="flx-slides__text">'
		. ( $item->has( 'eyebrow' ) ? '<p class="flx-s__eyebrow">' . $item->text( 'eyebrow' ) . '</p>' : '' )
		. $item->heading( 'title', 'flx-s__title flx-xl', '', 0 === $i )
		. ( $item->has( 'text' ) ? '<p class="flx-s__intro">' . $item->text( 'text' ) . '</p>' : '' )
		. $item->buttons( 'link', 'link2' ) . '</div></div></div>';
}
echo '<div class="flx-slides" data-flx-slides' . ( $s->on( 'auto' ) ? '="auto"' : '' ) . '><div class="flx-slides__track">' . $slides . '</div>';
if ( $count > 1 ) {
	echo '<div class="flx-slides__bar" hidden>'
		. ( $s->on( 'auto' ) ? '<button type="button" data-do="pause" aria-label="' . esc_attr__( 'Pause', 'flx-blocks' ) . '" data-pause="' . esc_attr__( 'Pause', 'flx-blocks' ) . '" data-play="' . esc_attr__( 'Play', 'flx-blocks' ) . '">' . $s->svg( 'pause' ) . $s->svg( 'play' ) . '</button>' : '' )
		. '<span class="flx-slides__at" aria-live="polite"><b>1</b> / ' . (int) $count . '</span>'
		. '<button type="button" data-do="-1" aria-label="' . esc_attr__( 'Previous slide', 'flx-blocks' ) . '">' . $s->svg( 'arrow-left' ) . '</button>'
		. '<button type="button" data-do="1" aria-label="' . esc_attr__( 'Next slide', 'flx-blocks' ) . '">' . $s->svg( 'arrow-right' ) . '</button></div>';
}
echo '</div>';
