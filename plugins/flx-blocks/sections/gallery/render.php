<?php
/**
 * Gallery. Every picture links to its large file; view.js shows it on the page instead.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$figures = array();
$grid    = $s->is( 'grid' );
$strip   = $s->is( 'strip' );
$rows    = $s->items();
$cols    = $grid ? $s->grid( count( $rows ), 4 ) : '';
$ratio   = $s->is( 'mosaic' ) ? '' : (string) $s->value( 'ratio' );
$sizes   = array(
	'flx-c1' => '(max-width: 1240px) 90vw, 1240px',
	'flx-c2' => '(max-width: 599px) 90vw, 600px',
	'flx-c3' => '(max-width: 599px) 90vw, (max-width: 781px) 45vw, 400px',
	'flx-c4' => '(max-width: 599px) 90vw, (max-width: 1023px) 45vw, 290px',
)[ substr( $cols, 9 ) ] ?? ( $strip ? '(max-width: 599px) 80vw, 420px' : '(max-width: 599px) 45vw, (max-width: 1240px) 45vw, 600px' );
foreach ( $rows as $item ) {
	$image = $item->image(
		'image',
		array(
			'ratio' => $ratio,
			'sizes' => $sizes,
		)
	);
	if ( '' === $image ) {
		continue;
	}
	$value = $item->value( 'image' );
	$full  = $s->on( 'large' ) && ! $s->preview() && is_array( $value ) ? wp_get_attachment_image_src( (int) ( $value['id'] ?? 0 ), '2048x2048' ) : false;
	if ( $full ) {
		/* translators: %d: number of the picture. */
		$name  = $item->has( 'title' ) ? '' : ' aria-label="' . esc_attr( sprintf( __( 'Show picture %d large', 'flx-blocks' ), $item->index() + 1 ) ) . '"';
		$image = '<a class="flx-gal__link" data-flx-large href="' . esc_url( $full[0] ) . '"' . $s->attr( 'data-w', (int) $full[1] ) . $s->attr( 'data-h', (int) $full[2] ) . $name . '>' . $image
			. ( '' === $name ? '<span class="screen-reader-text">' . $item->text( 'title' ) . '</span>' : '' ) . '</a>';
	}
	$figures[] = '<li><figure>' . $image . ( $item->has( 'title' ) ? '<figcaption' . ( $full ? ' aria-hidden="true"' : '' ) . '>' . $item->text( 'title' ) . '</figcaption>' : '' ) . '</figure></li>';
}
if ( ! $figures ) {
	return;
}
$name = $s->has( 'heading' ) ? $s->text( 'heading' ) : esc_html__( 'Pictures', 'flx-blocks' );
echo $s->head()
	. ( $strip ? '<div class="flx-gal__scroll" role="region" tabindex="0" aria-label="' . esc_attr( wp_strip_all_tags( $name ) ) . '">' : '' )
	. '<ul class="flx-gal ' . esc_attr( $grid ? $cols : 'flx-gal--' . $s->look() ) . '">' . implode( '', $figures ) . '</ul>'
	. ( $strip ? '</div>' : '' );
if ( $s->on( 'large' ) && ! $s->preview() ) {
	echo '<dialog class="flx-gal__show" aria-label="' . esc_attr__( 'Large picture', 'flx-blocks' ) . '"><img alt=""><p></p>'
		. '<button type="button" data-go="-1" aria-label="' . esc_attr__( 'Previous picture', 'flx-blocks' ) . '">' . $s->svg( 'chevron-left' ) . '</button>'
		. '<button type="button" data-go="1" aria-label="' . esc_attr__( 'Next picture', 'flx-blocks' ) . '">' . $s->svg( 'chevron-right' ) . '</button>'
		. '<button type="button" data-go="0" aria-label="' . esc_attr__( 'Close', 'flx-blocks' ) . '">' . $s->svg( 'x' ) . '</button></dialog>';
}
