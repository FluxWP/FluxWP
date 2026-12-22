<?php
/**
 * Numbers. A list of terms: what is counted, then the figure (shown the other way round).
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
if ( ! $items ) {
	return;
}
$box = $s->is( 'cards' ) ? ' flx-box' : '';
echo $s->head() . '<dl class="' . esc_attr( $s->grid( count( $items ), 6 === count( $items ) ? 3 : 4 ) ) . ' flx-figs">';
foreach ( $items as $item ) {
	echo '<div class="flx-figs__item' . $box . '"><dt>' . $item->text( 'title' ) . '</dt><dd class="flx-figs__value">' . $item->text( 'value' ) . '</dd>'
		. ( $item->has( 'text' ) ? '<dd class="flx-figs__text">' . $item->text( 'text' ) . '</dd>' : '' ) . '</div>';
}
echo '</dl>' . ( $s->has( 'note' ) ? '<p class="flx-figs__note">' . $s->text( 'note' ) . '</p>' : '' );
