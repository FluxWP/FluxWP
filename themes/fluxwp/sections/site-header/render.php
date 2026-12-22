<?php
/**
 * Site header. The same blocks and classes as parts/header.html, so the menu panel, the search and sign-in windows
 * and the cart work in the same way.
 *
 * @var FLXBK_Section_View $s
 * @package fluxwp
 */

defined( 'ABSPATH' ) || exit;

$find = $s->on( 'search' ) ? do_blocks( '<!-- wp:search {"label":"Ara","showLabel":false,"buttonText":"Ara","buttonPosition":"button-only","buttonUseIcon":true,"isSearchFieldHidden":true} /-->' ) : '';
$lang = $s->on( 'lang' ) ? do_blocks( '<!-- wp:fluxwp/dil-secici /-->' ) : '';
$mine = $s->on( 'account' ) ? do_blocks( '<!-- wp:fluxwp/hesap-sepet /-->' ) : '';
$logo = flx_site_logo( $s->tone() );
$menu = flx_site_menu( (int) $s->number( 'menu' ) );
$go   = $s->link( 'button', 'flx-btn flx-hd__go' );

echo '<div class="flx-header flx-hd' . ( $s->on( 'sticky' ) ? '' : ' is-static' ) . '"><div class="flx-s__in flx-hd__row alignwide">';
if ( $s->is( 'center' ) ) {
	echo '<div class="flx-hd__side">' . $lang . $find . '</div>' . $logo . $menu . '<div class="flx-hd__end wp-block-group">' . $mine . $go . '</div>';
} else {
	echo $logo . $menu . '<div class="flx-hd__end wp-block-group">' . $lang . $find . $mine . $go . '</div>';
}
echo '</div></div>';
