<?php
/**
 * Site footer.
 *
 * @var FLXBK_Section_View $s
 * @package fluxwp
 */

defined( 'ABSPATH' ) || exit;

$keys    = $s->value( 'details' );
$contact = flx_contact_items( $s, is_array( $keys ) ? array_values( $keys ) : array() );
$social  = $s->on( 'social' ) ? flx_social_icons( 'flx-sf__social' ) : '';
$simple  = $s->is( 'simple' );
$menus   = array();
foreach ( $s->items( 'menus' ) as $item ) {
	$links = flx_menu_links( (int) $item->number( 'menu' ), (string) $item->value( 'title' ), $simple );
	if ( '' !== $links ) {
		$menus[] = array( '<h2 class="flx-sf__title">' . $item->text( 'title' ) . '</h2>', $links );
	}
}
if ( ! $menus ) {
	$links = flx_menu_links( 0, __( 'Pages', 'fluxwp' ), $simple );
	if ( '' !== $links ) {
		$menus[] = array( '<h2 class="flx-sf__title">' . esc_html__( 'Pages', 'fluxwp' ) . '</h2>', $links );
	}
}

if ( $s->is( 'wide' ) ) {
	$line = $s->has( 'heading' ) ? $s->text( 'heading' ) : $s->profile( 'tagline' );
	$go   = $s->link( 'button', 'flx-btn' );
	if ( '' !== $line . $go ) {
		echo '<div class="flx-sf__call">' . ( '' === $line ? '' : '<p class="flx-sf__line">' . $line . '</p>' ) . $go . '</div>';
	}
}

$about = $s->has( 'about' ) ? $s->text( 'about' ) : $s->profile( 'about' );
echo '<div class="flx-sf__top">';
echo '<div class="flx-sf__brand">' . flx_site_logo( $s->tone() ) . ( $simple || '' === $about ? '' : '<p>' . $about . '</p>' ) . ( $simple ? '' : $social ) . '</div>';
foreach ( $menus as $m ) {
	echo '<div class="flx-sf__menu">' . ( $simple ? '' : $m[0] ) . $m[1] . '</div>';
}
if ( $contact ) {
	echo '<div class="flx-sf__contact">' . ( $simple ? '' : '<h2 class="flx-sf__title">' . esc_html__( 'Contact', 'fluxwp' ) . '</h2>' ) . implode( '', $contact ) . '</div>';
}
echo $simple ? $social : '';
echo '</div><div class="flx-sf__end"><p>© ' . esc_html( wp_date( 'Y' ) ) . ' ' . $s->profile( 'name' ) . ( $s->has( 'note' ) ? ' · ' . $s->text( 'note' ) : '' ) . '</p>'
	. flx_legal_links() . do_blocks( '<!-- wp:flx/credit {"fontSize":"x-small"} /-->' ) . '</div>';
