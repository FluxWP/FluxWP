<?php
/**
 * List.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
echo $s->head();
if ( $items ) {
	$tag = $s->is( 'number' ) ? 'ol' : 'ul';
	echo '<' . $tag . ' class="flx-lines ' . esc_attr( $s->grid( count( $items ), $s->is( 'check' ) ? 2 : 3 ) ) . '">';
	foreach ( $items as $i => $item ) {
		$mark = $s->is( 'number' ) ? '<span class="flx-lines__n" aria-hidden="true">' . esc_html( number_format_i18n( $i + 1 ) ) . '</span>' : '';
		if ( $s->is( 'check' ) ) {
			$mark = $s->svg( 'check', 'flx-lines__tick' );
		} elseif ( $s->is( 'icon' ) && $item->has( 'icon' ) ) {
			$mark = '<span class="flx-disc">' . $item->icon() . '</span>';
		}
		echo '<li>' . $mark . '<div>' . $item->heading( 'title', 'flx-lines__title' ) . ( $item->has( 'text' ) ? '<p class="flx-lines__text">' . $item->text( 'text' ) . '</p>' : '' ) . '</div></li>';
	}
	echo '</' . $tag . '>';
}
