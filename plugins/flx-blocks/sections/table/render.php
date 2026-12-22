<?php
/**
 * Table. Only columns with a title are drawn; without titles, as many as the rows use.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$titles = array();
foreach ( $s->items( 'columns' ) as $i => $column ) {
	$titles[ $column->index() + 1 ] = $column->has( 'title' ) ? $column->text( 'title' ) : '';
}
$items = $s->items();
$count = count( $titles );
if ( 0 === $count ) {
	foreach ( $items as $item ) {
		for ( $c = 6; $c > $count; $c-- ) {
			$count = $item->has( 'c' . $c ) ? $c : $count;
		}
	}
}
if ( ! $items || $count < 1 ) {
	return;
}
$best = $s->is( 'compare' ) ? (int) $s->number( 'best' ) : 0;
$cell = static function ( FLXBK_Section_View $item, int $c ) use ( $s ): string {
	$v = $item->value( 'c' . $c );
	if ( '+' === $v || '-' === $v ) {
		return $s->svg( '+' === $v ? 'check' : 'minus', '+' === $v ? 'is-yes' : 'is-no' ) . '<span class="screen-reader-text">' . ( '+' === $v ? esc_html__( 'Yes', 'flx-blocks' ) : esc_html__( 'No', 'flx-blocks' ) ) . '</span>';
	}
	return $item->text( 'c' . $c );
};
$name  = $s->has( 'heading' ) ? wp_strip_all_tags( $s->text( 'heading' ) ) : __( 'Table', 'flx-blocks' );
echo $s->head() . '<div class="flx-table__view" role="region" tabindex="0" aria-label="' . esc_attr( $name ) . '"><table class="flx-table"' . $s->attr( 'style', '--_n:' . $count ) . '>';
if ( array_filter( $titles ) ) {
	echo '<thead><tr>';
	foreach ( $titles as $c => $title ) {
		echo '' === $title ? '<td></td>' : '<th scope="col"' . ( $c === $best ? ' class="is-best"' : '' ) . '>' . $title . '</th>';
	}
	echo '</tr></thead>';
}
echo '<tbody>';
foreach ( $items as $item ) {
	echo '<tr>';
	for ( $c = 1; $c <= $count; $c++ ) {
		echo 1 === $c ? '<th scope="row">' . $cell( $item, 1 ) . '</th>' : '<td' . ( $c === $best ? ' class="is-best"' : '' ) . '>' . $cell( $item, $c ) . '</td>';
	}
	echo '</tr>';
}
echo '</tbody></table></div>' . ( $s->has( 'note' ) ? '<p class="flx-table__note">' . $s->text( 'note' ) . '</p>' : '' );
