<?php
/**
 * Cards.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$items = $s->items();
$over  = $s->is( 'overlay' );
$rows  = $s->is( 'list' );
$cols  = $s->grid( count( $items ), $rows ? ( 3 === count( $items ) ? 3 : 2 ) : 4 );
$wide  = array(
	'flx-c1' => '(max-width: 1240px) 90vw, 1240px',
	'flx-c2' => '(max-width: 599px) 90vw, (max-width: 1240px) 45vw, 600px',
	'flx-c3' => '(max-width: 599px) 90vw, (max-width: 781px) 45vw, (max-width: 1240px) 30vw, 400px',
	'flx-c4' => '(max-width: 599px) 90vw, (max-width: 1023px) 45vw, (max-width: 1240px) 23vw, 290px',
)[ substr( $cols, 9 ) ];

echo $s->head();
if ( $items ) {
	echo '<ul class="' . esc_attr( $cols ) . '">';
	foreach ( $items as $item ) {
		$href  = $item->link_attrs();
		$media = '';
		if ( $s->is( 'image' ) || $over ) {
			$media = $item->image(
				'image',
				array(
					'sizes' => $wide,
					'ratio' => $over ? '' : (string) $s->value( 'ratio' ),
				)
			);
		} elseif ( $rows && $item->has( 'image' ) ) {
			$media = $item->image(
				'image',
				array(
					'sizes' => '112px',
					'size'  => 'medium',
					'ratio' => '1/1',
				)
			);
		} elseif ( $rows || $s->is( 'icon' ) ) {
			$media = $item->icon( 'icon', 'flx-card__ic' );
		}
		$title = $item->text( 'title' );
		$more  = $item->value( 'link' );
		$more  = '' !== $href && is_array( $more ) && isset( $more['label'] ) && ! $rows ? '<span class="flx-more flx-cards__more">' . esc_html( $more['label'] ) . $s->svg( 'arrow-right' ) . '</span>' : '';
		echo '<li class="flx-cards__item' . ( $over ? ' flx-over' : ( $s->is( 'plain' ) ? '' : ' flx-box' ) ) . ( '' !== $href ? ' has-link' : '' ) . '"' . ( $over ? $s->attr( 'style', 'aspect-ratio:' . $s->value( 'ratio' ) ) : '' ) . '>'
			. $media . '<div class="flx-cards__body">'
			. ( $item->has( 'label' ) ? '<p class="flx-cards__label">' . $item->text( 'label' ) . '</p>' : '' )
			. $item->heading( 'title', 'flx-cards__title', '' !== $href ? '<a class="flx-cover"' . $href . '>' . $title . '</a>' : $title )
			. ( $item->has( 'text' ) ? '<p class="flx-cards__text">' . $item->text( 'text' ) . '</p>' : '' )
			. $more . '</div></li>';
	}
	echo '</ul>';
}
$all = $s->link( 'link', 'flx-btn flx-btn--ghost' );
if ( '' !== $all ) {
	echo '<div class="flx-btns' . ( 'center' === $s->value( 'align' ) ? ' flx-cards__all' : '' ) . '">' . $all . '</div>';
}
