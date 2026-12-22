<?php
/**
 * Free content.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$inner = trim( $s->inner() );
$head  = $s->head();
if ( '' === $head && '' === $inner && ! $s->preview() ) {
	return;
}
echo $head . '<div class="flx-free is-' . esc_attr( $s->choice( 'width' ) ) . '">' . $inner . '</div>';
