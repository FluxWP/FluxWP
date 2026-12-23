<?php
/**
 * Questions and answers.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
$rows  = '';
foreach ( $items as $i => $item ) {
	$rows .= '<details class="flx-qa__item"' . ( 0 === $i && $s->on( 'open' ) ? ' open' : '' ) . '><summary>' . $item->heading( 'question', 'flx-qa__q' ) . $s->svg( 'plus' ) . '</summary><div class="flx-prose">' . $item->prose( 'answer' ) . '</div></details>';
}
$head  = $s->head( array( 'after' => $s->is( 'plain' ) ? $s->buttons( 'link' ) : '' ) );
$plain = $s->is( 'plain' ) && '' !== $head && '' !== $rows;
echo ( $plain ? '<div class="flx-duo">' : '' ) . $head . ( '' !== $rows ? '<div class="flx-qa">' . $rows . '</div>' : '' ) . ( $plain ? '</div>' : '' ) . ( $s->is( 'plain' ) ? '' : $s->buttons( 'link' ) );
