<?php
/**
 * Steps.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
$more  = $s->buttons( 'link' );
$head  = $s->head();
$duo   = $s->is( 'timeline' ) && '' !== $head && $items;
echo ( $duo ? '<div class="flx-duo">' : '' ) . $head;
if ( $items ) {
	$count = count( $items );
	echo '<ol class="flx-way' . ( $s->is( 'row' ) ? ' flx-way--' . (int) min( 4, 5 === $count ? 3 : $count ) : '' ) . '">';
	foreach ( $items as $i => $item ) {
		$label = $item->has( 'label' );
		echo '<li><span class="flx-way__n' . ( $label ? ' is-word' : '' ) . '"' . ( $label ? '' : ' aria-hidden="true"' ) . '>' . ( $label ? $item->text( 'label' ) : esc_html( number_format_i18n( $i + 1 ) ) ) . '</span><div class="flx-way__body">'
			. $item->heading( 'title', 'flx-way__title' ) . ( $item->has( 'text' ) ? '<p class="flx-way__text">' . $item->text( 'text' ) . '</p>' : '' ) . '</div></li>';
	}
	echo '</ol>';
}
echo ( $duo ? '</div>' : '' ) . $more;
