<?php
/**
 * People.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
echo $s->head();
if ( ! $items ) {
	return;
}
$cards = $s->is( 'cards' );
echo '<ul class="flx-team ' . esc_attr( $cards ? $s->grid( count( $items ) ) : 'flx-grid flx-c2' ) . '">';
foreach ( $items as $item ) {
	$image = $item->image(
		'image',
		array(
			'sizes' => $cards ? '(max-width: 599px) 45vw, (max-width: 1240px) 23vw, 290px' : '80px',
			'size'  => $cards ? 'medium_large' : 'thumbnail',
			'ratio' => $cards ? '4/5' : '1/1',
			'class' => 'flx-team__pic',
		)
	);
	if ( ! $item->has( 'image' ) ) {
		$words = preg_split( '/\s+/u', trim( (string) $item->value( 'name' ) ) );
		$words = $words ? $words : array( '' );
		$first = mb_substr( $words[0], 0, 1 ) . ( count( $words ) > 1 ? mb_substr( (string) end( $words ), 0, 1 ) : '' );
		$image = '<div class="flx-media flx-team__pic flx-team__none"' . ( $s->preview() ? $s->attr( 'data-flx-f', 'items.' . $item->index() . '.image' ) : '' ) . ' aria-hidden="true">' . esc_html( $first ) . '</div>';
	}
	$link = $item->link( 'link', 'flx-more' );
	echo '<li>' . $image . '<div>' . $item->heading( 'name', 'flx-team__name' )
		. ( $item->has( 'role' ) ? '<p class="flx-team__role">' . $item->text( 'role' ) . '</p>' : '' )
		. ( $item->has( 'text' ) ? '<p class="flx-team__text">' . $item->text( 'text' ) . '</p>' : '' ) . $link . '</div></li>';
}
echo '</ul>';
