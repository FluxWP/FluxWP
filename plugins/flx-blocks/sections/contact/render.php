<?php
/**
 * Contact.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$icons = array(
	'address'  => 'map-pin',
	'phone'    => 'phone',
	'whatsapp' => 'message-circle',
	'email'    => 'mail',
);
$map   = $s->detail( 'map_url' );
$rows  = '';
$n     = 0;
$cards = $s->is( 'cards' );
$tag   = 'h' . $s->sublevel();
$line  = static fn( string $icon, string $title, string $text, string $more ): string => '<li class="flx-reach__item' . ( $cards ? ' flx-box' : '' ) . '"><span class="flx-disc">' . $icon . '</span><div>' . $title . '<div class="flx-reach__text">' . $text . '</div>' . $more . '</div></li>';
foreach ( $s->facts() as $fact ) {
	$more  = 'address' === $fact['name'] && '' !== $map ? '<a class="flx-more" href="' . esc_url( $map ) . '" target="_blank" rel="noopener">' . esc_html__( 'Get directions', 'flx-blocks' ) . $s->svg( 'arrow-up-right', 'flx-ic--flip' ) . '</a>' : '';
	$rows .= $line( $s->svg( $icons[ $fact['name'] ] ?? 'info' ), '<' . $tag . ' class="flx-reach__title">' . esc_html( $fact['label'] ) . '</' . $tag . '>', $fact['html'], $more );
	++$n;
}
foreach ( $s->items() as $item ) {
	$rows .= $line( $item->has( 'icon' ) ? $item->icon() : $s->svg( 'info' ), $item->heading( 'title', 'flx-reach__title' ), $item->text( 'text' ), $item->link( 'link', 'flx-more' ) );
	++$n;
}
$list = '' === $rows ? '' : '<ul class="flx-reach' . ( $cards ? ' ' . esc_attr( $s->grid( $n, 3 ) ) : '' ) . '">' . $rows . '</ul>';
$side = '';
if ( $s->is( 'split' ) ) {
	$form = $s->form();
	$side = '' === $form ? '' : '<div class="flx-reach__form ' . $s->paper() . '">' . $s->subheading( 'formTitle', 'flx-reach__formtitle' ) . $form . '</div>';
} elseif ( $s->is( 'map' ) ) {
	$side = $s->map( 'place' );
}
if ( '' === $list && '' === $side ) {
	return;
}
if ( '' !== $side ) {
	echo '<div class="flx-reach__two"><div>' . $s->head() . $list . '</div>' . $side . '</div>';
	return;
}
$head = $s->head();
echo $cards || '' === $head ? $head . $list : '<div class="flx-duo">' . $head . $list . '</div>';
