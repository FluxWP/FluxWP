<?php
/**
 * Quotes.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
if ( ! $items ) {
	return;
}
$slide = $s->is( 'slider' );
echo $s->head() . ( $slide ? '<div class="flx-qt__view" role="region" tabindex="0" aria-label="' . esc_attr__( 'Quotes', 'flx-blocks' ) . '">' : '' )
	. '<ul class="flx-qt' . ( $slide ? '' : ' ' . esc_attr( $s->grid( count( $items ), 3 ) ) ) . '">';
foreach ( $items as $item ) {
	$who = ( $item->has( 'name' ) ? '<cite>' . $item->text( 'name' ) . '</cite>' : '' ) . ( $item->has( 'role' ) ? '<span>' . $item->text( 'role' ) . '</span>' : '' );
	$pic = $item->has( 'image' ) || ( $s->preview() && ! $slide ) ? $item->image(
		'image',
		array(
			'ratio' => '1/1',
			'size'  => 'thumbnail',
			'sizes' => '56px',
			'class' => 'flx-qt__pic',
		)
	) : '';
	echo '<li' . ( $slide ? '' : ' class="flx-box"' ) . '><figure><blockquote><p>' . $item->text( 'text' ) . '</p></blockquote>'
		. ( '' === $who . $pic ? '' : '<figcaption>' . $pic . '<div>' . $who . '</div></figcaption>' ) . '</figure></li>';
}
echo '</ul>' . ( $slide ? '</div>' : '' );
if ( $slide && count( $items ) > 1 ) {
	// Shown by view.js; without it the quotes scroll sideways.
	echo '<div class="flx-qt__nav" hidden><button type="button" data-go="-1" aria-label="' . esc_attr__( 'Previous quote', 'flx-blocks' ) . '">' . $s->svg( 'arrow-left' ) . '</button>'
		. '<button type="button" data-go="1" aria-label="' . esc_attr__( 'Next quote', 'flx-blocks' ) . '">' . $s->svg( 'arrow-right' ) . '</button>'
		. '<span aria-live="polite"><b>1</b> / ' . count( $items ) . '</span></div>';
}
