<?php
/**
 * Bar above the header.
 *
 * @var FLXBK_Section_View $s
 * @package fluxwp
 */

defined( 'ABSPATH' ) || exit;

if ( $s->is( 'note' ) ) {
	$body = $s->has( 'text' ) ? '<p class="flx-tb__note">' . $s->text( 'text' ) . ' ' . $s->link( 'link', 'flx-tb__link' ) . '</p>' : '';
} else {
	$keys = $s->value( 'details' );
	$body = implode( '', flx_contact_items( $s, is_array( $keys ) ? array_values( $keys ) : array() ) );
	$body = '' === $body ? '' : '<div class="flx-tb__contact">' . $body . '</div>';
	$body .= $s->on( 'social' ) ? flx_social_icons( 'flx-tb__social' ) : '';
}
echo '' === $body ? '' : '<div class="flx-s__in flx-tb">' . $body . '</div>';
