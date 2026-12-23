<?php
/**
 * Text.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
$legal = $s->is( 'legal' );
$parts = '';
$toc   = '';
$own   = 0; // Headings that bring their own number ("3. Your rights").
foreach ( $items as $item ) {
	$id     = $legal && $item->has( 'title' ) ? $s->uid( 'part-' . ( $item->index() + 1 ) ) : '';
	$parts .= '<div class="flx-text__part"' . $s->attr( 'id', $id ) . '>' . $item->heading( 'title', 'flx-text__sub' ) . '<div class="flx-prose">' . $item->prose( 'body', true ) . '</div></div>';
	if ( '' !== $id ) {
		$toc .= '<li><a href="#' . esc_attr( $id ) . '">' . $item->text( 'title' ) . '</a></li>';
		$own += preg_match( '/^\s*(?:\d+|[IVX]+)[.)]/', $item->text( 'title' ) );
	}
}
$more = $s->link( 'link', 'flx-btn' );
$more = '' === $more ? '' : '<div class="flx-btns">' . $more . '</div>';
$meta = '';
if ( $legal ) {
	if ( $s->has( 'updated' ) ) {
		$meta .= '<span>' . esc_html__( 'Last changed:', 'flx-blocks' ) . ' ' . $s->text( 'updated' ) . '</span>';
	}
	if ( $s->on( 'print' ) ) {
		$meta .= '<button type="button" class="flx-text__print" data-flx-print hidden>' . $s->svg( 'printer' ) . esc_html__( 'Print', 'flx-blocks' ) . '</button>';
	}
	$meta = '' === $meta ? '' : '<p class="flx-text__meta">' . $meta . '</p>';
}
echo $s->head( array( 'after' => $meta ) );
if ( '' !== $toc && count( $items ) > 2 ) {
	echo '<nav class="flx-text__toc" aria-label="' . esc_attr__( 'Contents', 'flx-blocks' ) . '"><p>' . esc_html__( 'Contents', 'flx-blocks' ) . '</p><ol' . ( $own > 1 ? ' class="is-own"' : '' ) . '>' . $toc . '</ol></nav>';
}
if ( '' !== $parts || '' !== $more ) {
	echo '<div class="flx-text__body">' . $parts . $more . '</div>';
}
