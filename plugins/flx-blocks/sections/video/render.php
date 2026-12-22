<?php
/**
 * Video. The large look shows the first one; more than one becomes a grid.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$cards = array();
foreach ( $s->items() as $item ) {
	$title = $item->has( 'title' ) ? (string) $item->value( 'title' ) : '';
	/* translators: %s: title of the video. */
	$video = $item->video( 'video', 'image', '' === $title ? '' : sprintf( __( 'Play: %s', 'flx-blocks' ), $title ) );
	if ( '' !== $video ) {
		$cards[] = $video . $item->heading( 'title', 'flx-video__title' ) . ( $item->has( 'text' ) ? '<p class="flx-video__text">' . $item->text( 'text' ) . '</p>' : '' );
	}
	if ( $s->is( 'single' ) && $cards ) {
		break;
	}
}
if ( ! $cards ) {
	return;
}
echo $s->head();
if ( $s->is( 'single' ) ) {
	echo '<div class="flx-video">' . $cards[0] . '</div>';
} else {
	echo '<ul class="flx-video ' . esc_attr( $s->grid( count( $cards ), 3 ) ) . '"><li>' . implode( '</li><li>', $cards ) . '</li></ul>';
}
