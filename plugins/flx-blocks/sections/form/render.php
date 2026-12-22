<?php
/**
 * Form. Nothing without a form: a heading alone would promise something.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$form = $s->form( 'form' );
if ( '' === $form && ! $s->preview() ) {
	return;
}
$know = '';
foreach ( $s->is( 'boxed' ) ? $s->items( 'steps' ) : array() as $item ) {
	$know .= $item->has( 'title' ) ? '<li>' . $s->svg( 'check' ) . '<span>' . $item->text( 'title' ) . '</span></li>' : '';
}
echo $s->head( array( 'after' => '' === $know ? '' : '<ul class="flx-form__know">' . $know . '</ul>' ) )
	// The fields of Flux Forms follow the site's own colours: on another tone they stand on a card of the page's tone.
	. '<div class="flx-form__body' . ( $s->is( 'boxed' ) || 'base' !== $s->tone() ? ' flx-box flx-tone-base' : '' ) . '">'
	. ( '' === $form ? '<p>' . esc_html__( 'Choose a form.', 'flx-blocks' ) . '</p>' : $form ) . '</div>';
