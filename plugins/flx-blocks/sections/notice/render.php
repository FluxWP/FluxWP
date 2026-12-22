<?php
/**
 * Notice. Bold words, not a heading: it is an aside in the page's outline.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

if ( ! $s->has( 'title', 'text' ) ) {
	return;
}
$warn = $s->is( 'warn' );
echo '<div class="flx-notice" role="note">' . $s->svg( $warn ? 'triangle-alert' : 'info', 'flx-notice__ic' ) . '<div class="flx-notice__body">'
	. ( $s->has( 'title' ) ? '<p class="flx-notice__title">' . ( $warn ? '<span class="screen-reader-text">' . esc_html__( 'Warning:', 'flx-blocks' ) . ' </span>' : '' ) . $s->text( 'title' ) . '</p>' : '' )
	. ( $s->has( 'text' ) ? '<p class="flx-notice__text">' . $s->text( 'text' ) . '</p>' : '' ) . '</div>' . $s->link( 'link', 'flx-btn' . ( $warn ? '' : ' flx-btn--ghost' ) ) . '</div>';
