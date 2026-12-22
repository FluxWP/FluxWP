<?php
/**
 * Logos. The moving row prints the list a second time, hidden from screen readers and the keyboard.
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
echo '<div class="flx-logos__run"' . $s->attr( 'style', '--_t:' . 5 * $n . 's' ) . '><div class="flx-logos__view"><ul class="' . esc_attr( $class ) . '">' . $list . '</ul>'
	. '<ul class="' . esc_attr( $class ) . '" aria-hidden="true" inert>' . $list . '</ul></div>'
	. '<label class="flx-logos__stop" for="' . esc_attr( $id ) . '"><input type="checkbox" id="' . esc_attr( $id ) . '"> ' . esc_html__( 'Stop the movement', 'flx-blocks' ) . '</label></div>';
