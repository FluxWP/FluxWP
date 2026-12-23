<?php
/**
 * Bank accounts.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$accounts = $s->accounts();
if ( ! $accounts ) {
	return;
}
$cards = $s->is( 'card' );
$one   = 1 === count( $accounts );
$rows  = '';
foreach ( $accounts as $a ) {
	$rows .= '<li class="flx-iban' . ( $cards ? ' flx-box' : '' ) . '"><p class="flx-iban__bank">' . esc_html( '' !== $a['bank'] ? $a['bank'] : __( 'Bank account', 'flx-blocks' ) )
		. ( '' !== $a['currency'] ? ' <span class="flx-iban__cur">' . esc_html( $a['currency'] ) . '</span>' : '' ) . '</p>'
		. '<p class="flx-iban__no"><span class="screen-reader-text">IBAN: </span><bdi dir="ltr">' . esc_html( $a['iban_display'] ) . '</bdi></p>'
		. ( '' !== $a['holder'] ? '<p class="flx-iban__who"><span>' . esc_html__( 'Account holder', 'flx-blocks' ) . '</span> ' . esc_html( $a['holder'] ) . '</p>' : '' )
		. ( '' !== $a['bic'] ? '<p class="flx-iban__who"><span>SWIFT / BIC</span> <bdi dir="ltr">' . esc_html( $a['bic'] ) . '</bdi></p>' : '' )
		. '<div class="flx-iban__do">' . $s->copy( $a['iban'], 'IBAN' ) . '</div></li>';
}
$note = $s->has( 'note' ) ? '<p class="flx-s__note flx-iban__note">' . $s->svg( 'info' ) . '<span>' . $s->text( 'note' ) . '</span></p>' : '';
$head = $s->head();
$duo  = '' !== $head && $cards && $one;
echo ( $duo ? '<div class="flx-duo">' : '' ) . $head . '<div><ul class="' . esc_attr( $cards ? 'flx-grid flx-c' . ( $one ? 1 : 2 ) : 'flx-ibans' ) . '">' . $rows . '</ul>' . $note . '</div>' . ( $duo ? '</div>' : '' );
