<?php
/**
 * Products. The card is one link; buying happens on the product page.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

if ( ! function_exists( 'wc_get_product' ) ) {
	return;
}
$query         = $s->value( 'query' );
$query         = is_array( $query ) ? $query : array();
$query['type'] = 'product'; // Whatever is stored: this section knows products only.
$cards         = array();
foreach ( FLXBK_Section_Sources::posts( $query ) as $row ) {
	$product = wc_get_product( $row );
	if ( ! $product instanceof WC_Product || ! $product->is_visible() ) {
		continue;
	}
	$picture = $product->get_image_id();
	$picture = $picture ? wp_get_attachment_image(
		(int) $picture,
		'woocommerce_single',
		false,
		array(
			'class'   => 'flx-media__img',
			'sizes'   => '(max-width: 599px) 80vw, (max-width: 1023px) 45vw, 300px',
			'loading' => 'lazy',
			'alt'     => '', // The name stands right below.
		)
	) : $s->svg( 'image' );
	$badge   = $product->is_in_stock() ? ( $product->is_on_sale() ? __( 'Sale', 'flx-blocks' ) : '' ) : __( 'Sold out', 'flx-blocks' );
	$cards[] = array( $product, $picture, $badge );
}
if ( ! $cards ) {
	return;
}
$line  = $s->is( 'row' );
$level = 'h' . ( $s->has( 'heading' ) ? min( 6, $s->level( true ) + 1 ) : 2 );
echo $s->head() . ( $line ? '<div class="flx-products__view" role="region" tabindex="0" aria-label="' . esc_attr__( 'Products', 'flx-blocks' ) . '">' : '' )
	. '<ul class="flx-products' . ( $line ? '' : ' ' . esc_attr( $s->grid( max( 3, count( $cards ) ), 4 ) ) ) . '">';
foreach ( $cards as list( $product, $picture, $badge ) ) {
	echo '<li><div class="flx-media" style="aspect-ratio:1/1">' . $picture . ( '' === $badge ? '' : '<span class="flx-products__badge">' . esc_html( $badge ) . '</span>' ) . '</div>'
		. '<' . $level . ' class="flx-products__name"><a class="flx-cover" href="' . esc_url( $product->get_permalink() ) . '">' . esc_html( $product->get_name() ) . '</a></' . $level . '>'
		. '<div class="flx-products__price">' . wp_kses_post( $product->get_price_html() ) . '</div></li>';
}
echo '</ul>' . ( $line ? '</div>' : '' );
$all = $s->link( 'link', 'flx-btn flx-btn--ghost' );
echo '' === $all ? '' : '<div class="flx-btns' . ( 'center' === $s->value( 'align' ) ? ' flx-products__all' : '' ) . '">' . $all . '</div>';
