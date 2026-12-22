<?php
/**
 * Newsletter.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$form = $s->form( 'form' );
if ( '' === $form && ! $s->preview() ) {
	return;
}
echo '<div class="flx-nl' . ( $s->is( 'box' ) ? ' flx-box flx-tone-base' : '' ) . '">' . $s->head() . '<div class="flx-nl__form">'
	// The fields of Flux Forms follow the site's own colours: on another tone they, or the whole box, stand on a card of the page's tone.
	. '<div class="flx-nl__body' . ( $s->is( 'box' ) || 'base' === $s->tone() ? '' : ' flx-box flx-tone-base' ) . '">'
	. ( '' === $form ? '<p>' . esc_html__( 'Choose a form.', 'flx-blocks' ) . '</p>' : $form ) . '</div>'
	. ( $s->has( 'note' ) ? '<p class="flx-nl__note">' . $s->text( 'note' ) . '</p>' : '' ) . '</div></div>';
