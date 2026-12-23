<?php
/**
 * Prices.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->on( 'live' ) ? $s->prices() : $s->items();
if ( ! $items ) {
	return;
}
$lines = static function ( FLXBK_Section_View $item ): array {
	$v = $item->value( 'features' );
	return array_values( array_unique( array_filter( array_map( 'trim', explode( "\n", is_string( $v ) ? $v : '' ) ), static fn( string $l ): bool => '' !== $l ) ) );
};
$by    = array_filter( $items, static fn( FLXBK_Section_View $i ): bool => $i->has( 'price' ) && $i->has( 'price_year' ) );
$sum   = static fn( FLXBK_Section_View $item, string $of, string $class ): string => $item->has( 'price' . $of ) ? '<p class="flx-price__sum' . $class . '"><b>' . $item->text( 'price' . $of ) . '</b>' . ( $item->has( 'period' . $of ) ? ' <span>' . $item->text( 'period' . $of ) . '</span>' : '' ) . '</p>' : '';
// A package with one of the two prices shows it whatever is chosen.
$price = static fn( FLXBK_Section_View $item ): string => $item->has( 'price' ) && $item->has( 'price_year' ) ? $sum( $item, '', ' is-month' ) . $sum( $item, '_year', ' is-year' ) : $sum( $item, '', '' ) . $sum( $item, '_year', '' );
$label = static fn( FLXBK_Section_View $item ): string => ( $item->has( 'label' ) ? '<p class="flx-price__label">' . $item->text( 'label' ) . '</p>' : '' );
echo $s->head();
if ( $by ) { // Two radio buttons and a line of CSS: works without scripts.
	$name = $s->uid( 'by' );
	echo '<fieldset class="flx-price__by"><legend class="screen-reader-text">' . esc_html__( 'Payment', 'flx-blocks' ) . '</legend><label><input type="radio" name="' . esc_attr( $name ) . '" value="month" checked>' . esc_html__( 'Monthly', 'flx-blocks' ) . '</label>'
		. '<label><input type="radio" name="' . esc_attr( $name ) . '" value="year">' . esc_html__( 'Yearly', 'flx-blocks' ) . ( $s->has( 'save' ) ? ' <small>' . $s->text( 'save' ) . '</small>' : '' ) . '</label></fieldset>';
}
if ( $s->is( 'cards' ) ) {
	echo '<ul class="' . esc_attr( $s->grid( count( $items ), 4 ) ) . ' flx-price">';
	foreach ( $items as $item ) {
		$has = '';
		foreach ( $lines( $item ) as $line ) {
			$has .= '<li>' . $s->svg( 'check' ) . '<span>' . esc_html( $line ) . '</span></li>';
		}
		echo '<li class="flx-box' . ( $item->on( 'best' ) ? ' is-best' : '' ) . '">' . $label( $item ) . $item->heading( 'title', 'flx-price__name' )
			. ( $item->has( 'text' ) ? '<p class="flx-price__text">' . $item->text( 'text' ) . '</p>' : '' ) . $price( $item )
			. ( '' === $has ? '' : '<ul class="flx-price__has">' . $has . '</ul>' )
			. $item->link( 'link', $item->on( 'best' ) ? 'flx-btn' : 'flx-btn flx-btn--ghost' ) . '</li>';
	}
	echo '</ul>';
} else {
	$all  = array_values( array_unique( array_merge( ...array_map( $lines, $items ) ) ) );
	$name = $s->has( 'heading' ) ? wp_strip_all_tags( $s->text( 'heading' ) ) : __( 'Prices', 'flx-blocks' );
	echo '<div class="flx-price__view" role="region" tabindex="0" aria-label="' . esc_attr( $name ) . '"><table class="flx-price__table"><thead><tr><td></td>';
	foreach ( $items as $item ) {
		echo '<th scope="col"' . ( $item->on( 'best' ) ? ' class="is-best"' : '' ) . '>' . $label( $item ) . '<span class="flx-price__name">' . $item->text( 'title' ) . '</span>' . $price( $item ) . '</th>';
	}
	echo '</tr></thead><tbody>';
	foreach ( $all as $line ) {
		echo '<tr><th scope="row">' . esc_html( $line ) . '</th>';
		foreach ( $items as $item ) {
			$in = in_array( $line, $lines( $item ), true );
			echo '<td' . ( $item->on( 'best' ) ? ' class="is-best"' : '' ) . '>' . $s->svg( $in ? 'check' : 'minus', $in ? '' : 'is-no' ) . '<span class="screen-reader-text">' . ( $in ? esc_html__( 'Yes', 'flx-blocks' ) : esc_html__( 'No', 'flx-blocks' ) ) . '</span></td>';
		}
		echo '</tr>';
	}
	echo '</tbody><tfoot><tr><td></td>';
	foreach ( $items as $item ) {
		echo '<td' . ( $item->on( 'best' ) ? ' class="is-best"' : '' ) . '>' . $item->link( 'link', $item->on( 'best' ) ? 'flx-btn' : 'flx-btn flx-btn--ghost', array( 'describe' => (string) $item->value( 'title' ) ) ) . '</td>';
	}
	echo '</tr></tfoot></table></div>';
}
echo $s->has( 'note' ) ? '<p class="flx-price__note">' . $s->text( 'note' ) . '</p>' : '';
