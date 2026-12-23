<?php
/**
 * Organisation details.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$rows = array();
foreach ( $s->facts() as $fact ) {
	$rows[] = array( esc_html( $fact['label'] ), $fact['html'], $s->on( 'copy' ) ? $s->copy( $fact['value'], $fact['label'] ) : '' );
}
foreach ( $s->items() as $item ) {
	$rows[] = array( $item->text( 'label' ), $item->text( 'text' ), '' );
}
if ( ! $rows ) {
	return;
}
$out = '';
foreach ( $rows as $row ) {
	$out .= '<div class="flx-facts__row"><dt>' . $row[0] . '</dt><dd>' . $row[1] . '</dd>' . ( '' !== $row[2] ? '<dd class="flx-facts__do">' . $row[2] . '</dd>' : '' ) . '</div>';
}
$head  = $s->head();
$table = $s->is( 'table' );
echo ( $table && '' !== $head ? '<div class="flx-duo">' : '' ) . $head . '<dl class="flx-facts' . ( $table ? '' : ' ' . esc_attr( $s->grid( count( $rows ), 3 ) ) ) . '">' . $out . '</dl>' . ( $table && '' !== $head ? '</div>' : '' );
