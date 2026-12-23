<?php
/**
 * Logos. The moving row scrolls by hand until view.js moves it.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$list = '';
$n    = 0;
foreach ( $s->items() as $item ) {
	$name = $item->text( 'title' );
	$pic  = '';
	if ( $item->has( 'image' ) || ( $s->preview() && '' === $name ) ) {
		$value = $item->value( 'image' );
		$pic   = wp_get_attachment_image(
			is_array( $value ) ? (int) ( $value['id'] ?? 0 ) : 0,
			'medium',
			false,
			array(
				'alt'     => wp_strip_all_tags( (string) $item->value( 'title' ) ),
				'loading' => 'lazy',
				'sizes'   => '180px',
				'class'   => 'flx-logos__img',
			)
		);
	}
	$in = '' !== $pic ? $pic : ( '' === $name ? '' : '<span>' . $name . '</span>' );
	if ( '' === $in ) {
		continue;
	}
	++$n;
	$href  = $item->link_attrs();
	$list .= '<li>' . ( '' === $href ? $in : '<a' . $href . '>' . $in . '</a>' ) . '</li>';
}
if ( ! $n ) {
	return;
}
$class = 'flx-logos' . ( $s->on( 'plate' ) ? ' has-plate' : '' );
echo $s->head();
if ( $s->is( 'grid' ) || $n < 4 || $s->preview() ) {
	echo '<ul class="' . esc_attr( $class ) . '">' . $list . '</ul>';
	return;
}
$id = $s->uid( 'stop' );
echo '<div class="flx-logos__run"><div class="flx-logos__view" role="region" tabindex="0" aria-label="' . esc_attr__( 'Logos', 'flx-blocks' ) . '"><ul class="' . esc_attr( $class ) . '">' . $list . '</ul></div>'
	. '<label class="flx-logos__stop" for="' . esc_attr( $id ) . '" hidden><input type="checkbox" id="' . esc_attr( $id ) . '"> ' . esc_html__( 'Stop the movement', 'flx-blocks' ) . '</label></div>';
